begin;
create table profiles(user_id uuid primary key references auth.users on delete cascade, display_name text);
create table roles(user_id uuid primary key references auth.users on delete cascade,role text not null default 'user' check(role in ('user','admin')));
create table categories(slug text primary key,name text not null,parent text references categories);
create table languages(slug text primary key,name text not null);
create table genres(id bigint generated always as identity primary key,name text unique not null);
insert into categories(slug,name) values ('filmovi','Filmovi'),('serije','Serije'),('crtici','Crtići'),('ostalo','Ostalo');
insert into languages values ('hrvatski','Hrvatski'),('engleski','Engleski'),('japanski','Japanski'),('njemacki','Njemački'),('srpski','Srpski'),('ostalo','Ostali jezici');
create table titles(id text primary key,title text not null,original_title text,category text references categories,description text,release_year int,age text,banner text,poster text,rights boolean not null default false,published boolean not null default false,catalog jsonb,created_at timestamptz default now(),updated_at timestamptz default now(),check(not published or (rights and catalog is not null and jsonb_array_length(catalog->'episodes')>0)));
create index titles_order on titles(updated_at desc) where published;
create table title_genres(title_id text references titles on delete cascade,genre_id bigint references genres,primary key(title_id,genre_id));
create table title_variants(id text primary key,title_id text not null references titles on delete cascade,language text references languages,translation text,path text unique not null,unique(title_id,language,translation));
create table seasons(id bigint generated always as identity primary key,variant text references title_variants on delete cascade,num int not null check(num>0),unique(variant,num));
create table episodes(id bigint generated always as identity primary key,season bigint references seasons on delete cascade,num int not null check(num>0),name text,description text,duration int,thumbnail text,unique(season,num));
create table video_sources(id bigint generated always as identity primary key,variant text references title_variants on delete cascade,episode bigint references episodes on delete cascade,provider text not null,external_id text not null,url text not null,status text default 'Neprovjeren',trashed_at timestamptz,unique nulls not distinct(variant,episode,provider,external_id));
create index source_status on video_sources(status);
create table media_assets(url text primary key,title_id text references titles on delete cascade,storage_path text);
create table google_drive_accounts(id uuid primary key default gen_random_uuid(),vault_secret uuid not null unique);
create table google_drive_folders(id text primary key,account uuid references google_drive_accounts on delete cascade,category text references categories,auto_sync boolean default false,approved boolean default false);
create table youtube_channels(id text primary key,approved boolean default false);
create table youtube_playlists(id text primary key,channel text references youtube_channels,variant text references title_variants,season bigint references seasons);
create table sync_jobs(id uuid primary key default gen_random_uuid(),state text,created_at timestamptz default now());
create table sync_logs(id bigint generated always as identity primary key,job uuid references sync_jobs,message text,created_at timestamptz default now());
create table migration_jobs(id uuid primary key default gen_random_uuid(),summary jsonb,created_at timestamptz default now());
create table migration_records(id text primary key references titles on delete cascade,job uuid references migration_jobs,payload jsonb not null);
create table video_health_checks(id bigint generated always as identity primary key,source bigint references video_sources on delete cascade,status text,checked_at timestamptz default now());
create index checks_source on video_health_checks(source,checked_at desc);
create table favorites(user_id uuid references auth.users on delete cascade,title_id text references titles on delete cascade,primary key(user_id,title_id));
create table watch_history(user_id uuid references auth.users on delete cascade,source bigint references video_sources on delete cascade,seconds int default 0 check(seconds>=0),watched boolean default false,primary key(user_id,source));
create table redirects(path text primary key,destination text not null);
create table settings(key text primary key,value jsonb);
create table audit_logs(id bigint generated always as identity primary key,admin_id uuid references auth.users on delete set null,action text,created_at timestamptz default now());
do $$
declare t text;
begin
foreach t in array string_to_array('profiles roles categories languages genres titles title_genres title_variants seasons episodes video_sources media_assets google_drive_accounts google_drive_folders youtube_channels youtube_playlists sync_jobs sync_logs migration_jobs migration_records video_health_checks favorites watch_history redirects settings audit_logs',' ') loop
 execute format('alter table %I enable row level security',t);
 execute format('revoke all on %I from anon, authenticated',t);
 execute format('grant all on %I to service_role',t);
end loop;
foreach t in array array['favorites','watch_history','profiles'] loop
 execute format('grant select,insert,update,delete on %I to authenticated',t);
 execute format('create policy own on %I for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id)',t);
end loop;
end $$;
grant select on titles to anon,authenticated;
create policy visible on titles for select using(published and rights);
create function import_wxr(entries jsonb,stats jsonb,actor uuid) returns void language plpgsql set search_path=public,pg_temp as $$
declare job_id uuid; p jsonb; v jsonb; k text; s bigint; e bigint; src bigint;
begin
if not exists(select 1 from roles where user_id=actor and role='admin') then raise exception 'Zabranjeno'; end if;
insert into migration_jobs(summary) values(stats) returning id into job_id;
for p in select * from jsonb_array_elements(entries) loop
 k:=p->>'key';
 insert into titles(id,title,description,category,poster) values(k,p->>'title',p->>'description',p->>'kind',p->'images'->>0) on conflict do nothing;
 if not found then continue; end if;
 insert into migration_records values(k,job_id,p);
 insert into languages values(p->>'language',p->>'language') on conflict do nothing;
 insert into title_variants values(k,k,p->>'language',p->>'translation',p->>'path');
 insert into media_assets(url,title_id) select value,k from jsonb_array_elements_text(p->'images') on conflict do nothing;
 for v in select * from jsonb_array_elements(p->'videos') loop
 e:=null;
 if (v->>'number')::int>0 then
 insert into seasons(variant,num) values(k,(v->>'season')::int) on conflict(variant,num) do update set variant=excluded.variant returning id into s;
 insert into episodes(season,num,name) values(s,(v->>'number')::int,v->>'name') on conflict(season,num) do update set season=excluded.season returning id into e;
 end if;
 insert into video_sources(variant,episode,provider,external_id,url,status,trashed_at) values(k,e,v->>'provider',v->>'id',v->>'url',v->>'status',case when v->>'status' in ('Obrisani video','Nedostupan','Istekla poveznica') then now() end) on conflict do nothing returning id into src;
 if found then insert into video_health_checks(source,status) values(src,v->>'status'); end if;
 end loop;
end loop;
insert into audit_logs(admin_id,action) values(actor,'Uvoz '||job_id);
end $$;
create function publish_catalog(k text,entry jsonb,actor uuid) returns void language plpgsql set search_path=public,pg_temp as $$
begin
if not exists(select 1 from roles where user_id=actor and role='admin') then raise exception 'Zabranjeno'; end if;
if exists(select 1 from jsonb_array_elements(entry->'episodes') x where not exists(select 1 from video_sources where variant=k and url=x->>'url' and trashed_at is null and provider in ('drive','youtube'))) then raise exception 'Nepoznat izvor'; end if;
update titles set catalog=entry,published=true,rights=true,updated_at=now() where id=k;
update video_sources set status='Dostupan' where variant=k and url in(select x->>'url' from jsonb_array_elements(entry->'episodes') x);
insert into audit_logs(admin_id,action) values(actor,'Objava '||k);
end $$;
revoke all on function import_wxr(jsonb,jsonb,uuid),publish_catalog(text,jsonb,uuid) from public,anon,authenticated;
grant execute on function import_wxr(jsonb,jsonb,uuid),publish_catalog(text,jsonb,uuid) to service_role;
commit;

-- Ponovna provjera samo poznatih izvora. Privremene greške ne šalju video u koš.
create function apply_check(k text,link text,result text) returns void language plpgsql set search_path=public,pg_temp as $$
declare bad boolean:=result in ('Obrisani video','Nedostupan','Istekla poveznica');
declare remaining jsonb;
begin
insert into video_health_checks(source,status) select id,result from video_sources where variant=k and url=link;
update video_sources set status=result,trashed_at=case when bad then now() else trashed_at end where variant=k and url=link;
update migration_records set payload=jsonb_set(payload,'{videos}',(
 select jsonb_agg(case when x->>'url'=link then jsonb_set(x,'{status}',to_jsonb(result)) else x end order by ord)
 from jsonb_array_elements(payload->'videos') with ordinality as data(x,ord)
)) where id=k;
if bad or result in ('Ograničen pristup','Privatan video') then
 perform 1 from titles where id=k for update;
 select coalesce(jsonb_agg(x order by ord),'[]'::jsonb) into remaining from titles t cross join lateral jsonb_array_elements(t.catalog->'episodes') with ordinality as d(x,ord) where t.id=k and x->>'url'<>link;
 update titles set catalog=jsonb_set(catalog,'{episodes}',remaining),published=published and jsonb_array_length(remaining)>0 where id=k;
end if;
end $$;
revoke all on function apply_check(text,text,text) from public,anon,authenticated;
grant execute on function apply_check(text,text,text) to service_role;
