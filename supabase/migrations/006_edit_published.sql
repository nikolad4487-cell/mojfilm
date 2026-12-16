begin;
create or replace function public.edit_published(k text, original jsonb, previous jsonb, draft jsonb, catalog_new jsonb, actor uuid)
returns void language plpgsql set search_path=public,pg_temp as $$
declare
  stored jsonb; live jsonb; v jsonb; s bigint; e bigint; src bigint;
begin
  if not exists(select 1 from roles where user_id=actor and role='admin') then raise exception 'Zabranjeno'; end if;
  select payload into strict stored from migration_records where id=k for update;
  select catalog into strict live from titles where id=k and published and rights for update;
  if stored is distinct from original or live is distinct from previous then
    raise exception 'Naslov je promijenjen' using errcode='40001';
  end if;
  if draft->>'key' is distinct from k or catalog_new->>'path' is distinct from live->>'path'
     or nullif(trim(draft->>'title'),'') is null
     or exists(select from jsonb_array_elements(live->'episodes') old_ep where not exists(
       select from jsonb_array_elements(catalog_new->'episodes') x where x->>'url'=old_ep->>'url'))
  then raise exception 'Nedopuštena promjena'; end if;
  -- Pretvorba samostalnog videa zadržava ID izvora i dozvole preuzimanja.
  for v in select value from jsonb_array_elements(draft->'videos') where not coalesce((value->>'download')::boolean,false) and (value->>'number')::int>0 loop
    select id,episode into src,e from video_sources where variant=k and url=v->>'url' and trashed_at is null
      and (episode is null or episode in (select ep.id from episodes ep join seasons se on se.id=ep.season
        where se.variant=k and se.num=(v->>'season')::int and ep.num=(v->>'number')::int));
    if src is null then continue; end if;
    if e is null then
      if (v->>'season')::int<>1 or (v->>'number')::int<>1 or not exists(
        select from jsonb_array_elements(live->'episodes') x where x->>'url'=v->>'url' and x->>'number'='0')
      then raise exception 'Neispravna pretvorba'; end if;
      insert into seasons(variant,num) values(k,1) on conflict(variant,num) do update set variant=excluded.variant returning id into s;
      insert into episodes(season,num,name) values(s,1,v->>'name') returning id into e;
      update video_sources set episode=e where id=src;
    end if;
    update episodes set name=v->>'name',description=v->>'description',duration=(v->>'duration')::int where id=e;
  end loop;
  for v in select value from jsonb_array_elements(catalog_new->'episodes') loop
    if not exists(select from jsonb_array_elements(live->'episodes') x where x->>'url'=v->>'url') then
      update video_sources vs set status='Dostupan' from episodes ep join seasons se on ep.season=se.id
      where vs.variant=k and vs.url=v->>'url' and vs.episode=ep.id and se.variant=k
        and se.num=(v->>'season')::int and ep.num=(v->>'number')::int
        and vs.trashed_at is null and vs.provider in ('drive','youtube')
        and vs.status in ('Neprovjeren','Potrebna ručna provjera','Dostupan');
      if not found then raise exception 'Nedostupan izvor'; end if;
    end if;
  end loop;
  update migration_records set payload=draft where id=k;
  update titles set title=draft->>'title',description=draft->>'description',release_year=nullif(draft->>'year','')::int,
    age=draft->>'age',catalog=catalog_new,updated_at=now() where id=k;
  insert into audit_logs(admin_id,action) values(actor,'Uređena objava '||k);
end $$;
revoke all on function public.edit_published(text,jsonb,jsonb,jsonb,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.edit_published(text,jsonb,jsonb,jsonb,jsonb,uuid) to service_role;
commit;
