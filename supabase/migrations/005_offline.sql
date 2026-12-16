-- Potrebna je 004_community.sql. Instalacija sama ne odobrava preuzimanja.
begin;
insert into public.settings(key,value) values ('drive_offline_auto','null'::jsonb)
on conflict do nothing;

create or replace function public.manage_downloads(operation text,actor uuid,confirmed boolean)
returns integer language plpgsql set search_path=public,pg_temp as $$
declare changed integer:=0;
begin
 if not exists(select from roles where user_id=actor and role='admin') then
   raise exception 'Zabranjeno';
 end if;
 if operation is null or operation not in ('all','existing','enable','stop','clear') or confirmed is not true then
   raise exception 'Potrebna je potvrda';
 end if;
 perform 1 from settings where key='drive_offline_auto' for update;
 if operation <> 'existing' then
   update settings set value=case when operation in ('all','enable') then to_jsonb(actor) else 'null'::jsonb end
   where key='drive_offline_auto';
 end if;
 if operation in ('all','existing') then
   insert into offline_permissions(source_id,approved_by)
   select id,actor from video_sources
   where provider='drive' and trashed_at is null
     and url='https://drive.google.com/file/d/'||external_id||'/preview'
     and status in ('Dostupan','Neprovjeren','Potrebna ručna provjera')
   on conflict(source_id) do nothing;
   get diagnostics changed=row_count;
 elsif operation='clear' then
   delete from offline_permissions p using video_sources v where v.id=p.source_id and v.provider='drive';
   get diagnostics changed=row_count;
 end if;
 insert into audit_logs(admin_id,action) values(actor,'Preuzimanja Drive · '||operation||' · '||changed);
 return changed;
end $$;

create or replace function public.approve_new_drive_source()
returns trigger language plpgsql set search_path=public,pg_temp as $$
declare approver uuid;
begin
 select (value #>> '{}')::uuid into approver from settings where key='drive_offline_auto' for share;
 if exists(select from roles where user_id=approver and role='admin') then
   insert into offline_permissions(source_id,approved_by) values(new.id,approver) on conflict do nothing;
 end if;
 return new;
end $$;
drop trigger if exists new_drive_download on public.video_sources;
create trigger new_drive_download after insert on public.video_sources
for each row when (new.provider='drive' and new.trashed_at is null
 and new.url='https://drive.google.com/file/d/'||new.external_id||'/preview'
 and new.status in ('Dostupan','Neprovjeren','Potrebna ručna provjera'))
execute function public.approve_new_drive_source();
revoke all on function public.manage_downloads(text,uuid,boolean),public.approve_new_drive_source() from public,anon,authenticated;
grant execute on function public.manage_downloads(text,uuid,boolean),public.approve_new_drive_source() to service_role;
notify pgrst,'reload schema';
commit;
