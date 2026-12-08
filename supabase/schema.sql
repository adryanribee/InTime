begin;
create table public.organizations (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references auth.users, name text not null check(length(trim(name)) between 1 and 100));
create table public.employees (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations, name text not null check(length(trim(name)) between 1 and 120), registration text not null check(length(trim(registration)) between 1 and 50), descriptor real[] not null check(array_ndims(descriptor)=1 and cardinality(descriptor)=128 and array_position(descriptor,null) is null), unique(org_id,registration), unique(org_id,id));
create table public.terminals (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations, name text not null check(length(trim(name)) between 1 and 100), token_hash bytea unique, unique(org_id,id));
create table public.punches (
 id uuid primary key default gen_random_uuid(), org_id uuid not null, employee_id uuid not null, terminal_id uuid not null, request_id uuid not null, recorded_at timestamptz not null default clock_timestamp(), unique(terminal_id,request_id),
 foreign key(org_id,employee_id) references public.employees(org_id,id),foreign key(org_id,terminal_id) references public.terminals(org_id,id));
create index punches_employee_time on public.punches(employee_id,recorded_at desc);
alter table public.organizations enable row level security;
alter table public.employees enable row level security;
alter table public.terminals enable row level security;
alter table public.punches enable row level security;
revoke all on public.organizations,public.employees,public.terminals,public.punches from public,anon,authenticated;
grant select,insert(name) on public.organizations to authenticated;
grant select(id,org_id,name,registration),insert(org_id,name,registration,descriptor) on public.employees to authenticated;
grant select(id,org_id,name), update(token_hash) on public.terminals to authenticated;
grant select on public.punches to authenticated;
create policy owner_org on public.organizations for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy owner_employee on public.employees for all to authenticated using (org_id in(select id from public.organizations)) with check(org_id in(select id from public.organizations));
create policy owner_terminal on public.terminals for all to authenticated using(org_id in(select id from public.organizations)) with check(org_id in(select id from public.organizations));
create policy owner_punch on public.punches for select to authenticated using(org_id in(select id from public.organizations));
create function public.issue_terminal(org uuid,label text) returns text language plpgsql security definer set search_path='' as $$
declare secret text := replace(gen_random_uuid()::text,'-','');
begin
 if not exists(select from public.organizations where id=org and owner_id=auth.uid()) then raise exception 'Organização inválida'; end if;
 insert into public.terminals(org_id,name,token_hash) values(org,trim(label),sha256(convert_to(secret,'UTF8')));
 return secret;
end $$;
create function public.register_punch(secret text, embedding real[], attempt uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.terminals; p public.punches; who uuid; person text; scores real[]; matches uuid[];
begin
 select * into t from public.terminals where token_hash=sha256(convert_to(secret,'UTF8')) for update;
 if not found then raise exception 'Terminal inválido ou revogado'; end if;
 select * into p from public.punches where terminal_id=t.id and request_id=attempt;
 if not found then
 if attempt is null or cardinality(embedding) is distinct from 128 or array_ndims(embedding)<>1 or exists(select from unnest(embedding) x where x is null or not(x between -2 and 2)) then raise exception 'Leitura inválida'; end if;
 select array_agg(id order by d),array_agg(d order by d) into matches,scores from
 (select e.id,sqrt((select sum((v-w)^2) from unnest(e.descriptor,embedding) as z(v,w))) as d from public.employees e where e.org_id=t.org_id order by d limit 2) ranked;
 if scores[1] is null or scores[1]>0.48 or scores[2]-scores[1]<0.06 then raise exception 'Rosto sem correspondência segura'; end if;
 who:=matches[1];
 perform 1 from public.employees where id=who for update;
 if exists(select from public.punches where employee_id=who and recorded_at>clock_timestamp()-interval '60 seconds') then raise exception 'Já existe uma marcação recente'; end if;
 insert into public.punches(org_id,employee_id,terminal_id,request_id) values(t.org_id,who,t.id,attempt) returning * into p;
 end if;
 select name into person from public.employees where id=p.employee_id;
 return jsonb_build_object('name',person,'recorded_at',p.recorded_at);
end $$;
revoke all on function public.issue_terminal(uuid,text),public.register_punch(text,real[],uuid) from public,anon,authenticated;
grant execute on function public.issue_terminal(uuid,text) to authenticated;
grant execute on function public.register_punch(text,real[],uuid) to anon,authenticated;
commit;
