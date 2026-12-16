-- Optional cross-member reports. No table, account or student policy is modified.
begin;
create or replace function public.platform_learning_stats()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare payload jsonb;
begin
 if auth.uid() is null or public.is_platform_admin() is not true then
  raise exception 'Yönetici yetkisi gerekli' using errcode='42501';
 end if;
 with records as (
  select l.user_id,l.lesson_id,l.position->'value' as value
  from public.lesson_progress l
  where l.lesson_id ~ '^(history|word|time):' and
   not exists (select 1 from public.platform_admins a where a.user_id=l.user_id)
 ), attempts as (
  select user_id,lesson_id,value->'types' as skills from records
  where lesson_id like 'history:%' and value->>'finished'='true'
   and jsonb_typeof(value->'types')='object'
 ), scores as (
  select user_id,lesson_id,skill.key as name,
   case when skill.value->>'n' ~ '^[0-9]{1,2}$' then (skill.value->>'n')::int end as n,
   case when skill.value->>'right' ~ '^[0-9]{1,2}$' then (skill.value->>'right')::int end as correct
  from attempts cross join lateral jsonb_each(skills) skill
  where skill.key in ('Kelime','Dil bilgisi','Edat','Bağlaç','Okuma','Cümlede anlam','Çeviri')
 ), valid as (
  select * from scores where n between 1 and 20 and correct between 0 and n
 ), totals as (
  select user_id,count(distinct lesson_id) as exams,round(100.0*sum(correct)/sum(n)) as score
  from valid group by user_id
 ), members as (
  select r.user_id,count(*) filter (where r.lesson_id like 'word:%') as words,
   coalesce(t.exams,0) as exams,t.score
  from records r left join totals t using(user_id)
  group by r.user_id,t.exams,t.score
 ), by_skill as (
  select name,round(100.0*sum(correct)/sum(n)) as score
  from valid group by name having sum(n)>=5
 ), durations as (
  select m.key as name,
   case when m.value ~ '^[0-9]{1,5}([.][0-9]{1,18})?$' then least(86400,m.value::numeric) else 0 end as seconds
  from records r cross join lateral jsonb_each_text(case when jsonb_typeof(r.value->'modules')='object'
   then r.value->'modules' else '{}'::jsonb end) m
  where r.lesson_id like 'time:%' and m.key in ('Dinleme','Sınav','Kelime','Okuma','Pratik','Gramer','Deneme')
 ), modules as (
  select name,floor(sum(seconds)) as seconds from durations group by name
 )
 select jsonb_build_object(
  'members',coalesce((select jsonb_object_agg(m.user_id,to_jsonb(m)-'user_id') from members m),'{}'::jsonb),
  'skills',coalesce((select jsonb_agg(to_jsonb(s) order by score,name) from by_skill s),'[]'::jsonb),
  'modules',coalesce((select jsonb_agg(to_jsonb(m) order by seconds desc,name) from modules m),'[]'::jsonb)
 ) into payload;
 return payload;
end;
$$;
revoke all on function public.platform_learning_stats() from public,anon;
grant execute on function public.platform_learning_stats() to authenticated;
commit;
