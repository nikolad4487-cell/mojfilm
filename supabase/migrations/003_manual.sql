begin;
create or replace function add_drive_video(draft jsonb, fresh boolean, actor uuid)
returns void language plpgsql set search_path=public,pg_temp as $$
declare
 k text:=draft->>'key';
 v jsonb:=draft->'videos'->-1;
 n integer:=(v->>'number')::int;
 sn integer:=(v->>'season')::int;
 s bigint; e bigint; old_row jsonb;
begin
 if not exists(select 1 from roles where user_id=actor and role='admin') then raise exception 'Zabranjeno'; end if;
 if (v->>'provider') is distinct from 'drive' or (v->>'status') is distinct from 'Neprovjeren'
 or (v->>'url') is distinct from ('https://drive.google.com/file/d/'||(v->>'id')||'/preview')
 then raise exception 'Neispravan izvor'; end if;
 perform pg_advisory_xact_lock(hashtext(v->>'id'));
 if exists(select from video_sources where provider='drive' and external_id=v->>'id') then raise exception 'Duplikat' using errcode='23505'; end if;
 if fresh then
   if jsonb_array_length(draft->'videos')<>1 or exists(select from titles where id=k) then raise exception 'Duplikat' using errcode='23505'; end if;
   perform import_wxr(jsonb_build_array(draft),'{"izvor":"Ručni unos"}',actor);
 else
   select payload into strict old_row from migration_records where id=k for update;
   if exists(select from jsonb_array_elements(old_row->'videos') x where not (x->>'download')::boolean and
   (n=0 or (x->>'number')::int=0 or ((x->>'season')::int=sn and (x->>'number')::int=n))) then raise exception 'Duplikat' using errcode='23505'; end if;
   if n>0 then
    insert into seasons(variant,num) values(k,sn) on conflict(variant,num) do update set variant=excluded.variant returning id into s;
    insert into episodes(season,num,name) values(s,n,v->>'name') returning id into e;
   end if;
   insert into video_sources(variant,episode,provider,external_id,url,status) values(k,e,'drive',v->>'id',v->>'url','Neprovjeren');
   update migration_records set payload=jsonb_set(jsonb_set(old_row,'{videos}',(old_row->'videos')||jsonb_build_array(v)),'{updated}',draft->'updated') where id=k;
 end if;
 insert into audit_logs(admin_id,action) values(actor,'Dodan Drive izvor '||k);
end $$;
revoke all on function add_drive_video(jsonb,boolean,uuid) from public,anon,authenticated;
grant execute on function add_drive_video(jsonb,boolean,uuid) to service_role;
commit;
