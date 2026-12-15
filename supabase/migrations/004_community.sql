begin;
create table if not exists public.reactions(
 title_id text references public.titles on delete cascade,
 user_id uuid references auth.users on delete cascade,
 vote smallint not null check(vote in (-1,1)),
 primary key(title_id,user_id)
);
create table if not exists public.topics(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users on delete cascade,
 author text not null,
 subject text not null check(length(trim(subject)) between 1 and 150),
 body text not null check(length(trim(body)) between 1 and 3000),
 created_at timestamptz not null default now()
);
create table if not exists public.comments(
 id uuid primary key default gen_random_uuid(),
 title_id text references public.titles on delete cascade,
 topic_id uuid references public.topics on delete cascade,
 check(num_nonnulls(title_id,topic_id)=1),
 user_id uuid not null references auth.users on delete cascade,
 author text not null,
 body text not null check(length(trim(body)) between 1 and 3000),
 created_at timestamptz not null default now()
);
create index if not exists comments_title on public.comments(title_id,created_at desc);
create index if not exists comments_topic on public.comments(topic_id,created_at desc);
create index if not exists topics_date on public.topics(created_at desc);
create table if not exists public.offline_permissions(
 source_id bigint primary key references public.video_sources on delete cascade,
 approved_by uuid references auth.users on delete set null,
 created_at timestamptz not null default now()
);
-- Samo poslužiteljski API smije pristupati ovim tablicama.
do $$
declare t text;
begin
 foreach t in array array['reactions','topics','comments','offline_permissions'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant all on public.%I to service_role',t);
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
