-- Dodaje funkciju. Samo pokretanje migracije ne briše podatke.
begin;
create or replace function public.delete_catalog_item(
  k text, actor uuid, scope text, expected_title text, target jsonb
) returns text[] language plpgsql set search_path=public,pg_temp as $$
declare
  p jsonb;
  v jsonb;
  eid bigint;
  sid bigint;
  remaining jsonb;
  paths text[] := '{}';
  thumb text;
begin
  if not exists(select 1 from roles where user_id=actor and role='admin') then
    raise exception 'Zabranjeno';
  end if;
  select payload into strict p from migration_records where id=k for update;
  perform 1 from titles where id=k and title=expected_title for update;
  if not found or p->>'title' is distinct from expected_title then
    raise exception 'Osvježite popis';
  end if;
  if scope='title' and target is null then
    select coalesce(array_agg(storage_path),'{}') into paths
      from media_assets where title_id=k and storage_path is not null;
    delete from titles where id=k;
  elsif scope in ('source','blocked') and target is not null then
    select x into strict v from jsonb_array_elements(p->'videos') x
      where (x-'status')=(target-'status');
    if scope='blocked' then
      if v->>'provider' is distinct from 'drive' or v->>'status' is distinct from 'Ograničen pristup'
        or (v->>'download')::boolean is distinct from false
        or v->>'url' is distinct from ('https://drive.google.com/file/d/'||(v->>'id')||'/preview')
        or exists(select 1 from titles t cross join lateral jsonb_array_elements(t.catalog->'episodes') as ep
                  where t.published and ep->>'url'=v->>'url') then
        raise exception 'Izvor nije potvrđeno skriven';
      end if;
    end if;
    delete from video_sources vs where vs.variant=k and vs.url=v->>'url'
      and (scope='source' or (vs.status='Ograničen pristup' and exists(
        select 1 from video_health_checks h where h.source=vs.id and h.status='Ograničen pristup')))
      and vs.provider=v->>'provider' and vs.external_id=v->>'id'
      and (vs.episode is null and (v->>'number')::int=0 or exists(
        select 1 from episodes e join seasons s on e.season=s.id
          where e.id=vs.episode and s.variant=k and s.num=(v->>'season')::int
          and e.num=(v->>'number')::int))
      returning vs.episode into strict eid;
    if eid is not null and not exists(select 1 from video_sources where episode=eid) then
      delete from episodes where id=eid returning season into sid;
      delete from seasons where id=sid and not exists(select 1 from episodes where season=sid);
      thumb:=k||'/'||(v->>'season')||'-'||(v->>'number')||'.webp';
      delete from media_assets where title_id=k and storage_path=thumb;
      if found then paths:=array[thumb]; end if;
    end if;
    update migration_records set payload=jsonb_set(p,'{videos}',(
      select coalesce(jsonb_agg(x order by n),'[]'::jsonb)
      from jsonb_array_elements(p->'videos') with ordinality as data(x,n) where x<>v
    )) where id=k;
    if scope='source' then
    select coalesce(jsonb_agg(x order by n),'[]'::jsonb) into remaining
      from titles t cross join lateral jsonb_array_elements(t.catalog->'episodes')
        with ordinality as data(x,n)
      where t.id=k and not (x->>'url'=v->>'url' and x->>'season'=v->>'season' and x->>'number'=v->>'number');
    update titles set catalog=jsonb_set(catalog,'{episodes}',remaining),
      published=published and jsonb_array_length(remaining)>0 where id=k;
    end if;
  else
    raise exception 'Nepoznat odabir';
  end if;
  insert into audit_logs(admin_id,action) values(actor,'Trajno brisanje '||scope||' '||k);
  return paths;
end $$;
revoke all on function public.delete_catalog_item(text,uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.delete_catalog_item(text,uuid,text,text,jsonb) to service_role;
commit;
