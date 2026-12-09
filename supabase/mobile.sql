begin;
alter table public.employees add column cpf text check(cpf ~ '^[0-9]{11}$');
create unique index employees_org_cpf on public.employees(org_id,cpf) where cpf is not null;
grant select(cpf),insert(cpf),update(cpf) on public.employees to authenticated;
alter table public.terminals add column mobile boolean not null default false;
create unique index terminals_mobile_org on public.terminals(org_id) where mobile;
create table public.mobile_attempts (
 key_hash text primary key, since timestamptz not null default now(), hits integer not null default 1
);
alter table public.mobile_attempts enable row level security;
revoke all on public.mobile_attempts from public,anon,authenticated;

create function public.mobile_reference(org_name text, cpf_number text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare target public.employees; hits_now integer;
begin
 delete from public.mobile_attempts where since < now()-interval '10 minutes';
 insert into public.mobile_attempts(key_hash) values(encode(sha256(convert_to(lower(trim(org_name))||':'||cpf_number,'UTF8')),'hex'))
 on conflict (key_hash) do update set hits=public.mobile_attempts.hits+1 returning hits into hits_now;
 if hits_now>12 then return jsonb_build_object('limited',true); end if;
 begin
 select e.* into strict target from public.employees e join public.organizations o on o.id=e.org_id
 where lower(trim(o.name))=lower(trim(org_name)) and e.cpf=cpf_number and e.reference_photo is not null;
 exception when no_data_found or too_many_rows then return null;
 end;
 return jsonb_build_object('id',target.id,'org',target.org_id,'name',target.name,'reference',target.reference_photo);
end $$;

create function public.mobile_confirm(employee uuid, org uuid, proof text, cpf_number text, attempt uuid) returns timestamptz
language plpgsql security definer set search_path='' as $$
declare who public.employees; terminal uuid; stamp timestamptz;
begin
 select * into who from public.employees where id=employee and org_id=org and cpf=cpf_number for update;
 if not found or who.reference_photo is null or encode(sha256(convert_to(who.reference_photo,'UTF8')),'hex') is distinct from proof then
 raise exception 'Cadastro alterado. Entre novamente.'; end if;
 insert into public.terminals(org_id,name,mobile) values(org,'Aplicativo mobile',true)
 on conflict(org_id) where mobile do nothing;
 select id into terminal from public.terminals where org_id=org and mobile;
 select recorded_at into stamp from public.punches where terminal_id=terminal and request_id=attempt and employee_id=employee;
 if found then return stamp; end if;
 if exists(select from public.punches where employee_id=employee and recorded_at>clock_timestamp()-interval '60 seconds') then
 raise exception 'Já existe uma marcação recente.'; end if;
 insert into public.punches(org_id,employee_id,terminal_id,request_id) values(org,employee,terminal,attempt) returning recorded_at into stamp;
 return stamp;
end $$;
revoke all on function public.mobile_reference(text,text),public.mobile_confirm(uuid,uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.mobile_reference(text,text),public.mobile_confirm(uuid,uuid,text,text,uuid) to service_role;
commit;
