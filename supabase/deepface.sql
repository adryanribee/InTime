begin;
alter table public.employees add column reference_photo text
 check (length(reference_photo) between 4 and 800000);
grant insert(reference_photo),update(reference_photo,descriptor) on public.employees to authenticated;

-- Only the verification service can obtain the reference or confirm a punch.
drop function public.register_punch(text,real[],uuid);
create function public.punch_candidate(secret text, embedding real[], attempt uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.terminals; receipt jsonb; candidates uuid[]; distances real[]; ref text;
begin
 select * into t from public.terminals where token_hash=sha256(convert_to(secret,'UTF8'));
 if not found then raise exception 'Terminal inválido ou revogado'; end if;
 select jsonb_build_object('verified',true,'name',e.name,'recorded_at',p.recorded_at) into receipt
 from public.punches p join public.employees e on e.id=p.employee_id
 where p.terminal_id=t.id and p.request_id=attempt;
 if found then return jsonb_build_object('receipt',receipt); end if;
 select array_agg(id order by d),array_agg(d order by d) into candidates,distances from
 (select e.id,sqrt((select sum((v-w)^2) from unnest(e.descriptor,embedding) as z(v,w))) as d
 from public.employees e where e.org_id=t.org_id order by d limit 2) ranked;
 if distances[1] is null or distances[1]>0.48 or distances[2]-distances[1]<0.06 then
 return jsonb_build_object('verified',false); end if;
 select reference_photo into ref from public.employees where id=candidates[1];
 if ref is null then raise exception 'Atualize a foto do colaborador no painel'; end if;
 return jsonb_build_object('employee',candidates[1],'reference',ref);
end $$;

create function public.confirm_punch(secret text, employee uuid, photo_hash text, attempt uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.terminals; p public.punches; e public.employees;
begin
 select * into t from public.terminals where token_hash=sha256(convert_to(secret,'UTF8')) for update;
 if not found then raise exception 'Terminal inválido ou revogado'; end if;
 select * into p from public.punches where terminal_id=t.id and request_id=attempt;
 if not found then
 select * into e from public.employees where id=employee and org_id=t.org_id for update;
 if not found or e.reference_photo is null or encode(sha256(convert_to(e.reference_photo,'UTF8')),'hex') is distinct from photo_hash then
 raise exception 'Cadastro alterado. Repita a leitura'; end if;
 if exists(select from public.punches where employee_id=e.id and recorded_at>clock_timestamp()-interval '60 seconds') then raise exception 'Já existe uma marcação recente'; end if;
 insert into public.punches(org_id,employee_id,terminal_id,request_id) values(t.org_id,e.id,t.id,attempt) returning * into p;
 end if;
 return jsonb_build_object('verified',true,'name',(select name from public.employees where id=p.employee_id),'recorded_at',p.recorded_at);
end $$;
revoke all on function public.punch_candidate(text,real[],uuid),public.confirm_punch(text,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.punch_candidate(text,real[],uuid),public.confirm_punch(text,uuid,text,uuid) to service_role;
commit;
