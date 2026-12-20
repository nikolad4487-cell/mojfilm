-- Nadogradnja postojećeg foruma; sačuvane su sve postojeće teme i komentari.
begin;
alter table public.topics
  add column if not exists category text not null default 'opcenito',
  add column if not exists pinned boolean not null default false,
  add column if not exists locked boolean not null default false,
  add column if not exists views bigint not null default 0;
do $$ begin
  if not exists (select 1 from pg_constraint where conname='topics_forum_category' and conrelid='public.topics'::regclass) then
    alter table public.topics add constraint topics_forum_category check (category in ('novosti','pomoc','zahtjevi','filmovi','serije','crtici','preporuke','upoznavanje','opcenito'));
  end if;
  if not exists (select 1 from pg_constraint where conname='topics_forum_views' and conrelid='public.topics'::regclass) then
    alter table public.topics add constraint topics_forum_views check (views >= 0);
  end if;
end $$;
create index if not exists topics_forum_category_date on public.topics(category,pinned desc,created_at desc);
create or replace view public.forum_topic_index with (security_invoker=true) as
select t.*,
       (select count(*) from public.comments c where c.topic_id=t.id) as reply_count,
       greatest(t.created_at, coalesce(last_reply.created_at,t.created_at)) as last_activity,
       coalesce(last_reply.author,t.author) as last_author
from public.topics t
left join lateral (
  select c.created_at,c.author from public.comments c
  where c.topic_id=t.id order by c.created_at desc,c.id desc limit 1
) last_reply on true;
revoke all on public.forum_topic_index from public,anon,authenticated;
grant select on public.forum_topic_index to service_role;
create or replace function public.forum_overview()
returns table(category text,topics bigint,replies bigint,last_id uuid,last_subject text,last_author text,last_activity timestamptz)
language sql stable security invoker set search_path=public,pg_temp as $$
  with totals as (
    select t.category,count(*) as topics,sum(t.reply_count)::bigint as replies from public.forum_topic_index t group by t.category
  ), latest as (
    select distinct on (t.category) t.category,t.id,t.subject,t.last_author,t.last_activity
    from public.forum_topic_index t order by t.category,t.last_activity desc,t.id desc
  )
  select totals.category,totals.topics,totals.replies,latest.id,latest.subject,latest.last_author,latest.last_activity
  from totals join latest using(category)
$$;
create or replace function public.forum_count_view(topic uuid) returns void
language sql security invoker set search_path=public,pg_temp as $$
  update public.topics set views=views+1 where id=topic
$$;
-- Zaključavanje vrijedi i za stare verzije klijenta koje pišu u comments.
create or replace function public.forum_check_reply() returns trigger
language plpgsql security invoker set search_path=public,pg_temp as $$
declare closed boolean;
begin
  if new.topic_id is not null then
    select t.locked into closed from public.topics t where t.id=new.topic_id for update;
    if closed then raise exception 'Tema je zaključana.' using errcode='23514'; end if;
  end if;
  return new;
end $$;
drop trigger if exists forum_check_reply on public.comments;
create trigger forum_check_reply before insert on public.comments for each row execute function public.forum_check_reply();
revoke all on function public.forum_overview(),public.forum_count_view(uuid),public.forum_check_reply() from public,anon,authenticated;
grant execute on function public.forum_overview(),public.forum_count_view(uuid) to service_role;
alter table public.topics enable row level security;
alter table public.comments enable row level security;
revoke all on public.topics,public.comments from public,anon,authenticated;
grant all on public.topics,public.comments to service_role;
notify pgrst,'reload schema';
commit;
