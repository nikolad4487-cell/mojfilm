begin;
-- Svaka stavka sadrži snimku izvora prije dohvata. Preskoči naknadno izmijenjene izvore.
create or replace function public.save_drive_minutes(items jsonb, actor uuid, overwrite boolean)
returns text[] language plpgsql set search_path=public,pg_temp as $$
declare
  item jsonb; k text; v jsonb; pos int; mins int; ep bigint; live jsonb;
  saved text[] := '{}';
begin
  if not exists(select from roles where user_id=actor and role='admin') then raise exception 'Zabranjeno'; end if;
  if jsonb_array_length(items)>10 then raise exception 'Previše stavki'; end if;
  for item in select value from jsonb_array_elements(items) order by value->>'key' loop
    k:=item->>'key'; pos:=(item->>'index')::int; mins:=(item->>'minutes')::int;
    if pos<0 or mins is null or mins not between 1 and 9999 then raise exception 'Neispravne minute'; end if;
    select payload->'videos'->pos into v from migration_records where id=k for update;
    if v is null or v is distinct from item->'video' or v->>'provider'<>'drive'
      or coalesce((v->>'download')::boolean,false)
      or (overwrite is not true and v->>'duration' is not null) then continue; end if;
    select catalog into live from titles where id=k for update;
    if not found or (overwrite is not true and exists(
      select from jsonb_array_elements(live->'episodes') x where x->>'url'=v->>'url' and x->>'duration' is not null
    )) then continue; end if;
    select vs.episode into ep from video_sources vs
      left join episodes e on e.id=vs.episode left join seasons s on s.id=e.season
      where vs.variant=k and vs.url=v->>'url' and vs.provider='drive' and vs.trashed_at is null
      and vs.status in ('Dostupan','Neprovjeren','Potrebna ručna provjera')
      and ((vs.episode is null and v->>'number'='0') or
        (s.variant=k and s.num=(v->>'season')::int and e.num=(v->>'number')::int))
      and (overwrite is true or e.duration is null) for update of vs;
    if not found then continue; end if;
    update migration_records set payload=jsonb_set(payload,array['videos',pos::text,'duration'],to_jsonb(mins)) where id=k;
    if ep is not null then update episodes set duration=mins where id=ep; end if;
    if exists(select from jsonb_array_elements(live->'episodes') x where x->>'url'=v->>'url') then
      update titles set catalog=jsonb_set(live,'{episodes}',(
        select jsonb_agg(case when x->>'url'=v->>'url' then jsonb_set(x,'{duration}',to_jsonb(mins)) else x end order by ord)
        from jsonb_array_elements(live->'episodes') with ordinality as a(x,ord)
      )) where id=k;
    end if;
    saved:=array_append(saved,k||':'||pos);
  end loop;
  if cardinality(saved)>0 then
    insert into audit_logs(admin_id,action) values(actor,'Trajanja s Google diska '||array_to_string(saved,', '));
  end if;
  return saved;
end $$;
revoke all on function public.save_drive_minutes(jsonb,uuid,boolean) from public,anon,authenticated;
grant execute on function public.save_drive_minutes(jsonb,uuid,boolean) to service_role;
commit;
