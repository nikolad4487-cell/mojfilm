begin;
-- Nova funkcija koristi postojeću provjeru administratora, verzije i epizoda.
-- Sve promjene adrese i preusmjeravanja izvode se u istoj transakciji.
create or replace function public.edit_cartoon_variant(k text, original jsonb, previous jsonb, draft jsonb, catalog_new jsonb, actor uuid)
returns void language plpgsql set search_path=public,pg_temp as $$
declare
  old_path text := previous->>'path';
  new_path text := catalog_new->>'path';
  new_slug text := draft->>'slug';
begin
  if not exists(select 1 from roles where user_id=actor and role='admin') then raise exception 'Zabranjeno'; end if;
  if original->>'kind' is distinct from 'crtici' or old_path is null or new_path is null
     or old_path !~ '^/crtici/[A-Za-z0-9_-]+/[A-Za-z0-9_-]+/$'
     or new_slug is null or length(new_slug)>300 or (new_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' and new_slug<>split_part(old_path,'/',4))
     or draft->>'language' is null or draft->>'translation' is null
     or (draft->>'language' is distinct from original->>'language' and draft->>'language' not in ('hrvatski','engleski','japanski','njemacki','srpski','ostalo'))
     or (draft->>'translation' is distinct from original->>'translation' and draft->>'translation' not in ('Sinkronizirano','S prijevodom','Bez prijevoda'))
     or catalog_new->>'language' is distinct from draft->>'language'
     or catalog_new->>'translation' is distinct from draft->>'translation'
     or new_path is distinct from '/crtici/'||(case when draft->>'language' is distinct from original->>'language' then draft->>'language' else split_part(old_path,'/',3) end)||'/'||new_slug||'/'
     or draft->>'path' is distinct from new_path
     or original->>'path' is distinct from old_path
  then raise exception 'Neispravna poveznica'; end if;

  -- Uobičajeno uređivanje i provjera izvorne verzije izvode se prije promjene adrese.
  perform public.edit_published(k,original,previous,
    jsonb_set(draft,'{path}',to_jsonb(old_path)),
    jsonb_set(catalog_new,'{path}',to_jsonb(old_path)),actor);
  update title_variants set language=draft->>'language',translation=draft->>'translation'
    where id=k and title_id=k and path=old_path;
  if not found then raise exception 'Objava se promijenila' using errcode='40001'; end if;
  insert into audit_logs(admin_id,action) values(actor,'Promjena jezika ili prijevoda crtića '||k);
  if new_path=old_path then return; end if;

  -- Postojeći URL i aliasi drugog naslova ne smiju se preuzeti.
  if exists(select from redirects where path=new_path and destination<>old_path)
  then raise exception 'Poveznica je rezervirana' using errcode='23505'; end if;
  update title_variants set path=new_path where id=k and title_id=k and path=old_path;
  if not found then raise exception 'Objava se promijenila' using errcode='40001'; end if;

  update migration_records set payload=draft where id=k;
  update titles set catalog=catalog_new,updated_at=now() where id=k;
  -- Povratak na raniju vlastitu adresu i ponovna preimenovanja bez lanaca.
  delete from redirects where path=new_path and destination=old_path;
  update redirects set destination=new_path where destination=old_path;
  insert into redirects(path,destination) values(old_path,new_path)
    on conflict(path) do update set destination=excluded.destination;
  insert into audit_logs(admin_id,action) values(actor,'Promijenjena poveznica '||old_path||' → '||new_path);
end $$;
revoke all on function public.edit_cartoon_variant(text,jsonb,jsonb,jsonb,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.edit_cartoon_variant(text,jsonb,jsonb,jsonb,jsonb,uuid) to service_role;
commit;
