-- Mastery | Run once in the Supabase SQL Editor as project owner.
begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists nh_private;
revoke all on schema nh_private from public, anon, authenticated;
set local search_path = pg_catalog, nh_private;

create table if not exists nh_private.classroom (
 singleton boolean primary key default true check(singleton),
 owner_hash bytea, revision bigint not null default 0,
 catalog jsonb not null default '{"profiles":[],"topics":[]}'
);
insert into nh_private.classroom(singleton) values(true) on conflict do nothing;
create table if not exists nh_private.accounts (
 id uuid primary key default gen_random_uuid(), username text not null unique,
 passhash text not null, role text not null check(role in ('student','parent')),
 profiles text[] not null check(cardinality(profiles)>0 and (role='parent' or cardinality(profiles)=1)),
 failures integer not null default 0, last_failure timestamptz
);
-- Existing installations required a profile at signup. Empty assignments now mean pending.
alter table nh_private.accounts drop constraint if exists accounts_check;
alter table nh_private.accounts add constraint accounts_check check(role='parent' or cardinality(profiles)<=1);

alter table nh_private.accounts drop constraint if exists accounts_role_check;
alter table nh_private.accounts add constraint accounts_role_check check(role in ('student','parent','tutor'));

create table if not exists nh_private.tutor_classes (
 id uuid primary key default gen_random_uuid(),
 tutor_id uuid not null references nh_private.accounts(id),
 name text not null check(length(name) between 1 and 100),
 created_at timestamptz not null default now(),
 unique(tutor_id,name)
);
alter table nh_private.tutor_classes enable row level security;

create table if not exists nh_private.class_students (
 class_id uuid references nh_private.tutor_classes on delete cascade,
 student_id uuid references nh_private.accounts on delete cascade,
 primary key(class_id,student_id)
);
create table if not exists nh_private.class_parents (
 class_id uuid, student_id uuid, parent_id uuid references nh_private.accounts on delete cascade,
 primary key(class_id,student_id,parent_id),
 foreign key(class_id,student_id) references nh_private.class_students on delete cascade
);
alter table nh_private.class_students enable row level security;
alter table nh_private.class_parents enable row level security;
create index if not exists nh_members_by_student on nh_private.class_students(student_id);
create index if not exists nh_links_by_parent on nh_private.class_parents(parent_id);

create table if not exists nh_private.class_exams (
 id uuid primary key, class_id uuid not null references nh_private.tutor_classes on delete cascade,
 title text not null, subject text not null, questions jsonb not null,
 created_at timestamptz not null default now(), unique(class_id,id)
);
create table if not exists nh_private.exam_recipients (
 class_id uuid not null, exam_id uuid not null, student_id uuid not null,
 primary key(exam_id,student_id),
 foreign key(class_id,exam_id) references nh_private.class_exams(class_id,id) on delete cascade,
 foreign key(class_id,student_id) references nh_private.class_students on delete cascade
);
alter table nh_private.class_exams enable row level security;
alter table nh_private.exam_recipients enable row level security;

create table if not exists nh_private.sessions (
 token_hash bytea primary key, account_id uuid not null references nh_private.accounts on delete cascade,
 expires_at timestamptz not null
);
create index if not exists nh_sessions_expiry on nh_private.sessions(expires_at);
create table if not exists nh_private.attempts (
 id uuid primary key default gen_random_uuid(), profile_id text not null, topic_id text not null,
 title text not null, questions jsonb not null, answers integer[] not null default '{}',
 correct integer not null default 0, complete boolean not null default false,
 started_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index if not exists nh_one_open on nh_private.attempts(profile_id,topic_id) where not complete;
create index if not exists nh_latest on nh_private.attempts(profile_id,topic_id,started_at desc);
revoke all on all tables in schema nh_private from public, anon, authenticated;
alter table nh_private.classroom enable row level security;
alter table nh_private.accounts enable row level security;
alter table nh_private.sessions enable row level security;
alter table nh_private.attempts enable row level security;

-- Retire key-based administration when upgrading an existing project.
drop function if exists public.nh_owner(text,text,jsonb);
drop function if exists nh_private.rotate_owner_key();

-- An unassigned lesson belongs to its tutor until it is moved into a class.
alter table nh_private.class_exams alter column class_id drop not null;
alter table nh_private.class_exams add column if not exists library_owner uuid references nh_private.accounts(id) on delete cascade;
alter table nh_private.class_exams drop constraint if exists lesson_location;
alter table nh_private.class_exams add constraint lesson_location check ((class_id is null) <> (library_owner is null));
alter table nh_private.class_exams add column if not exists theory text not null default '';
alter table nh_private.class_exams add column if not exists slides text not null default '';
alter table nh_private.class_exams add column if not exists benchmark jsonb;
alter table nh_private.attempts add column if not exists benchmark jsonb;
create table if not exists nh_private.benchmark_submissions (
 attempt_id uuid primary key references nh_private.attempts on delete cascade,
 report jsonb not null
);
alter table nh_private.benchmark_submissions enable row level security;
revoke all on nh_private.benchmark_submissions from public, anon, authenticated;

alter table nh_private.class_exams add column if not exists guest_link uuid;
create unique index if not exists nh_exam_guest_link on nh_private.class_exams(guest_link) where guest_link is not null;
alter table nh_private.attempts add column if not exists guest_name text;

create or replace function nh_private.benchmark_report(run nh_private.attempts, payload jsonb, student text)
returns jsonb language sql set search_path=pg_catalog as $$
 with rows as (
  select q, ord, q->>'cluster_id' cid, q->>'skill_tag' skill, (q->>'tier')::int tier,
    payload->'responses'->(q->>'q_id') response,
    greatest(0,least(coalesce((payload->'times'->>(q->>'cluster_id'))::int,0),(run.benchmark->>'duration_seconds')::int)) seconds
  from jsonb_array_elements(run.questions) with ordinality as questions(q,ord)
 ), answers as (
  select *, (response->>'choice')::int choice, (q->>'answer')::int key,
   coalesce((response->>'unsure')::boolean,false) unsure from rows
 ), details as (
  select *, coalesce(choice=key,false) hit from answers
 ), skills as (
  select skill, count(*) n,count(*) filter(where hit) hits,count(*) filter(where unsure) unsure,
    (select sum(t.seconds) from (select distinct d.cid,d.seconds from details d where d.skill=a.skill)t) seconds
  from details a group by skill
 ), tiers as (
  select tier,count(*) n,count(*) filter(where hit) hits,count(*) filter(where unsure) unsure from details group by tier
 )
 select jsonb_build_object('student_name',student,'exam_id',run.benchmark->>'exam_id','submitted_at',now(),
 'overview',jsonb_build_object('score_10',round(count(*) filter(where hit)*10.0/count(*),2),
   'correct',concat(count(*) filter(where hit),'/',count(*)),
   'total_time_sec',greatest(0,least((payload->>'elapsed')::int,(run.benchmark->>'duration_seconds')::int)),
   'tab_switches',greatest(0,(payload->>'switches')::int)),
 'by_skill',(select jsonb_agg(jsonb_build_object('skill_tag',skill,'correct',concat(hits,'/',n),
   'time_spent_sec',seconds,'unsure_count',unsure) order by skill) from skills),
 'by_tier',(select jsonb_agg(jsonb_build_object('tier',tier,'correct',concat(hits,'/',n),'unsure',unsure) order by tier) from tiers),
 'question_logs',jsonb_agg(jsonb_build_object('q_id',q->>'q_id','tier',tier,'skill_tag',skill,
   'selected',substr('ABCD',choice+1,1),'correct_answer',substr('ABCD',key+1,1),'is_correct',hit,
   'is_unsure',unsure,'answer_changes',greatest(0,(response->>'changes')::int),'cluster_time_sec',seconds) order by ord))
 from details
$$;

create or replace function nh_private.summary(a nh_private.attempts) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('id',a.id,'profile',a.profile_id,'topic',a.topic_id,'title',a.title,
   'answered',cardinality(a.answers),'total',jsonb_array_length(a.questions),'done',a.complete,
   'score',case when a.complete then round(a.correct*10.0/jsonb_array_length(a.questions),case when a.benchmark is null then 1 else 2 end) end,'updated',a.updated_at,'benchmark',a.benchmark is not null,'correct',case when a.complete then a.correct end)
$$;

create or replace function nh_private.benchmark_runner(run nh_private.attempts) returns jsonb
language sql stable set search_path=pg_catalog,nh_private as $$
 select nh_private.summary(run)||jsonb_build_object('started',run.started_at,'duration',run.benchmark->'duration_seconds',
   'items',(select jsonb_agg(jsonb_build_object('q_id',x->>'q_id','cluster_id',x->>'cluster_id','passage',x->>'passage',
   'text',x->>'text','options',x->'options') order by n) from jsonb_array_elements(run.questions) with ordinality as t(x,n)))
$$;

create or replace function nh_private.finish_benchmark(run nh_private.attempts,p_data jsonb,student text) returns jsonb
language plpgsql set search_path=pg_catalog,nh_private as $$
declare result jsonb;
begin
   if not run.complete then
    result:=nh_private.benchmark_report(run,p_data,student);
    insert into benchmark_submissions values(run.id,result);
    update attempts set complete=true,correct=split_part(result->'overview'->>'correct','/',1)::int,
      updated_at=now() where id=run.id returning * into run;
   end if;
   return nh_private.summary(run);
end $$;

create or replace function public.nh_guest(p_op text,p_link uuid,p_secret uuid,p_data jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,nh_private as $$
declare exam class_exams; run attempts; learner text; student text;
begin
 if p_secret is null then raise exception 'Phiên khách không hợp lệ.'; end if;
 learner:='guest:'||encode(sha256(convert_to(p_secret::text,'UTF8')),'hex');
 if p_op='submit' then
  select * into run from attempts where id=(p_data->>'id')::uuid and profile_id=learner and guest_name is not null for update;
  if not found then raise exception 'Lượt làm không khả dụng.'; end if;
  return nh_private.finish_benchmark(run,p_data,run.guest_name);
 end if;
 if p_op is distinct from 'start' then raise exception 'Thao tác không hợp lệ.'; end if;
 select * into exam from class_exams where guest_link=p_link and benchmark is not null for share;
 if not found then raise exception 'Link đã đóng hoặc không hợp lệ.'; end if;
 student:=btrim(p_data->>'name');
 if coalesce(length(student),0) not between 1 and 100 then raise exception 'Nhập họ tên từ 1 đến 100 ký tự.'; end if;
 perform pg_advisory_xact_lock(hashtext(learner),hashtext(exam.id::text));
 select * into run from attempts where profile_id=learner and topic_id='exam:'||exam.id;
 if not found then
  insert into attempts(profile_id,topic_id,title,questions,benchmark,guest_name)
   values(learner,'exam:'||exam.id,exam.title,exam.questions,exam.benchmark,student) returning * into run;
 end if;
 if run.complete then return nh_private.summary(run); end if;
 return nh_private.benchmark_runner(run);
end $$;
revoke all on function public.nh_guest(text,uuid,uuid,jsonb) from public,authenticated,anon;
grant execute on function public.nh_guest(text,uuid,uuid,jsonb) to anon;

create or replace function public.nh_register(p_username text,p_password text,p_role text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,nh_private as $$
declare u text:=lower(btrim(p_username));
begin
 if coalesce(u,'') !~ '^[a-z0-9_.-]{3,48}$' or p_role is null or p_role not in ('student','parent','tutor')
    or p_password is null or length(p_password)<8 or octet_length(p_password)>72
 then raise exception 'Dùng tên đăng nhập 3–48 ký tự và mật khẩu ít nhất 8 ký tự, tối đa 72 byte.'; end if;
 insert into accounts(username,passhash,role,profiles)
 values(u,extensions.crypt(p_password,extensions.gen_salt('bf',10)),p_role,'{}');
 return jsonb_build_object('created',true);
exception when unique_violation then raise exception 'Tên đăng nhập đã được sử dụng.';
end $$;
revoke all on function public.nh_register(text,text,text) from public,authenticated,anon;
grant execute on function public.nh_register(text,text,text) to anon;

create or replace function public.nh_login(p_username text,p_password text,p_role text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,nh_private as $$
declare a accounts; k text; denied jsonb:='{"error":"Tên đăng nhập, mật khẩu hoặc vai trò chưa đúng."}';
begin
 if p_password is null or octet_length(p_password)>72 or p_role is null or p_role not in ('student','parent','tutor') then return denied; end if;
 select * into a from accounts where username=lower(btrim(p_username)) for update;
 if not found then return denied; end if;
 if a.failures>=5 and a.last_failure>now()-interval '10 minutes' then return denied; end if;
 if a.role<>p_role or extensions.crypt(p_password,a.passhash)<>a.passhash then
  update accounts set failures=case when last_failure>now()-interval '10 minutes' then failures+1 else 1 end,last_failure=now() where id=a.id;
  return denied;
 end if;
 update accounts set failures=0,last_failure=null where id=a.id;
 delete from sessions where expires_at<=now();
 k:=encode(extensions.gen_random_bytes(32),'hex');
 insert into sessions values(sha256(convert_to(k,'UTF8')),a.id,now()+interval '30 days');
 return jsonb_build_object('token',k,'role',a.role,'username',a.username);
end $$;

create or replace function public.nh_portal(p_token text,p_op text,p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=pg_catalog,nh_private as $$
declare a accounts; c jsonb; prof jsonb; t jsonb; run attempts; idx integer; choice integer;
 learner text; exam_key uuid;
 target_class uuid; target_account uuid; target_student uuid;
 q jsonb; fb jsonb; result jsonb; digest_key bytea:=sha256(convert_to(p_token,'UTF8'));
begin
 select u.* into a from sessions s join accounts u on s.account_id=u.id where s.token_hash=digest_key and s.expires_at>now();
 if not found then raise sqlstate 'PT401' using message='Phiên đã hết hạn. Vui lòng đăng nhập lại.'; end if;
 if p_op='logout' then delete from sessions where token_hash=digest_key; return '{}'; end if;
 -- Renew at most once per day while the family uses the classroom.
 update sessions set expires_at=now()+interval '30 days'
 where token_hash=digest_key and expires_at<now()+interval '29 days' and expires_at>now();
 if a.role='tutor' then
  if p_op in ('share_benchmark','close_guest_link') then
   update class_exams e set guest_link=case when p_op='share_benchmark' then coalesce(e.guest_link,gen_random_uuid()) end
    from tutor_classes tc where e.class_id=tc.id and tc.tutor_id=a.id and e.id=(p_data->>'exam_id')::uuid and e.benchmark is not null
    returning e.guest_link into exam_key;
   if not found then raise exception 'Đề Benchmark không thuộc lớp của bạn.'; end if;
   return jsonb_build_object('link',exam_key);
  elsif p_op='benchmark_report' then
   select b.report into result from benchmark_submissions b join attempts r on r.id=b.attempt_id
    join class_exams e on r.topic_id='exam:'||e.id join tutor_classes tc on tc.id=e.class_id
    where b.attempt_id=(p_data->>'id')::uuid and tc.tutor_id=a.id;
   if not found then raise exception 'Báo cáo không khả dụng.'; end if;
   return result;
  elsif p_op in ('upload_exam','update_theory') and coalesce(p_data->>'slides','')<>''
   and (p_data->>'slides') !~ '^https://www[.]canva[.]com/design/[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)?/view$'
   then raise exception 'Link xem Canva không hợp lệ.';
  elsif p_op='place_lesson' then
   select id into target_class from tutor_classes where id=(p_data->>'class_id')::uuid and tutor_id=a.id for update;
   if not found then raise sqlstate 'PT403' using message='Hãy chọn lớp của bạn.'; end if;
   update class_exams set class_id=target_class,library_owner=null
    where id=(p_data->>'exam_id')::uuid and library_owner=a.id;
   if not found then raise exception 'Chuyên đề không còn trong kho riêng.'; end if;
  elsif p_op='create_class' then
   if jsonb_typeof(p_data->'name') is distinct from 'string' or length(btrim(p_data->>'name')) not between 1 and 100
    then raise exception 'Nhập tên lớp từ 1 đến 100 ký tự.'; end if;
   insert into tutor_classes(tutor_id,name) values(a.id,btrim(p_data->>'name'))
    on conflict(tutor_id,name) do nothing;
  elsif p_op='account_choices' then
   if not exists(select 1 from tutor_classes where id=(p_data->>'class_id')::uuid and tutor_id=a.id)
    then raise sqlstate 'PT403' using message='Bạn chỉ có thể quản lý lớp của mình.'; end if;
   return (select jsonb_build_object(
    'students',coalesce(jsonb_agg(username order by username) filter(where role='student'),'[]'),
    'parents',coalesce(jsonb_agg(username order by username) filter(where role='parent'),'[]'))
    from accounts where role in ('student','parent'));
  elsif p_op in ('add_student','link_parent') then
   select id into target_class from tutor_classes where id=(p_data->>'class_id')::uuid and tutor_id=a.id for update;
   if not found then raise sqlstate 'PT403' using message='Bạn chỉ có thể chỉnh sửa lớp của mình.'; end if;
   select id into target_account from accounts where username=lower(btrim(p_data->>'username'))
    and role=case when p_op='add_student' then 'student' else 'parent' end;
   if not found then raise exception 'Chưa tìm thấy tài khoản đúng vai trò. Hãy kiểm tra tên đăng nhập.'; end if;
   if p_op='add_student' then
    insert into class_students values(target_class,target_account) on conflict do nothing;
   else
    select student_id into target_student from class_students
     where class_id=target_class and student_id=(p_data->>'student_id')::uuid;
    if not found then raise exception 'Hãy chọn một học sinh trong lớp này.'; end if;
    insert into class_parents values(target_class,target_student,target_account) on conflict do nothing;
   end if;
  elsif p_op in ('upload_exam','upload_benchmark','assign_exam') then
   select id into target_class from tutor_classes where id=(p_data->>'class_id')::uuid and tutor_id=a.id for update;
   if not found and not (p_op='upload_exam' and p_data->>'class_id' is null) then raise sqlstate 'PT403' using message='Bạn chỉ có thể giao bài trong lớp của mình.'; end if;
   exam_key:=(p_data->>'exam_id')::uuid;
   if p_op in ('upload_exam','upload_benchmark') then
    if (p_op='upload_benchmark') <> (p_data ? 'benchmark') then raise exception 'Kiểm tra loại đề.'; end if;
    if coalesce(btrim(p_data->>'title'),'')='' then raise exception 'Nhập tên đề.'; end if;
    if jsonb_typeof(p_data->'questions') is distinct from 'array' then raise exception 'Danh sách câu hỏi không hợp lệ.'; end if;
    if p_op='upload_benchmark' and (coalesce(btrim(p_data->>'subject'),'')='' or jsonb_array_length(p_data->'questions')=0)
     then raise exception 'Benchmark cần môn học và câu hỏi.'; end if;
    if jsonb_array_length(p_data->'questions')=0 and coalesce(p_data->>'theory','') !~ '[^[:space:]]' and coalesce(p_data->>'slides','')=''
     then raise exception 'Thêm lý thuyết, slide Canva hoặc câu hỏi.'; end if;
    for q in select value from jsonb_array_elements(p_data->'questions') loop
     if jsonb_typeof(q->'text') is distinct from 'string' or btrim(q->>'text')=''
      or jsonb_typeof(q->'options') is distinct from 'array' or jsonb_array_length(q->'options')<>4
      or exists(select 1 from jsonb_array_elements(q->'options') opt where jsonb_typeof(opt)<>'string' or btrim(opt#>>'{}')='')
      or jsonb_typeof(q->'answer') is distinct from 'number' or (q->>'answer') !~ '^[0-3]$'
      then raise exception 'Mỗi câu cần bốn lựa chọn và một đáp án đúng.'; end if;
    end loop;
    if p_data ? 'benchmark' then
     if coalesce(p_data->'benchmark'->>'exam_id','')='' or coalesce(p_data->'benchmark'->>'duration_seconds','') !~ '^[1-9][0-9]{0,5}$'
      or exists(select 1 from jsonb_array_elements(p_data->'questions') x
       where coalesce(x->>'tier','') not in ('1','2','3') or coalesce(x->>'skill_tag','')='' or coalesce(x->>'cluster_id','')='' or coalesce(x->>'q_id','')='')
      or exists(select 1 from jsonb_array_elements(p_data->'questions') x group by x->>'q_id' having count(*)>1)
      then raise exception 'Định dạng Benchmark không hợp lệ.'; end if;
    end if;
    insert into class_exams(id,class_id,library_owner,title,subject,questions,benchmark,theory,slides)
    values(exam_key,target_class,case when target_class is null then a.id end,btrim(p_data->>'title'),coalesce(btrim(p_data->>'subject'),''),p_data->'questions',p_data->'benchmark',coalesce(p_data->>'theory',''),coalesce(p_data->>'slides',''))
    on conflict(id) do nothing;
    if not exists(select 1 from class_exams where id=exam_key and (class_id=target_class or (target_class is null and library_owner=a.id)) and questions=p_data->'questions'
     and theory=coalesce(p_data->>'theory','') and slides=coalesce(p_data->>'slides','') and benchmark is not distinct from (p_data->'benchmark') and title=btrim(p_data->>'title') and subject=coalesce(btrim(p_data->>'subject'),'')) then raise exception 'Đề trùng mã. Hãy mở lại biểu mẫu.'; end if;
   else
    if not exists(select 1 from class_exams where id=exam_key and (class_id=target_class or (target_class is null and library_owner=a.id)))
     then raise exception 'Đề không thuộc lớp này.'; end if;
    if not exists(select 1 from class_students where class_id=target_class and
      (p_data->>'recipient'='all' or student_id::text=p_data->>'recipient'))
     then raise exception 'Chọn học sinh đang có trong lớp.'; end if;
    insert into exam_recipients select target_class,exam_key,student_id from class_students where class_id=target_class
     and (p_data->>'recipient'='all' or student_id::text=p_data->>'recipient') on conflict do nothing;
   end if;
  elsif p_op in ('rename_class','delete_class','remove_student','unlink_parent','withdraw','delete_exam','read_exam','update_theory') then
   select id into target_class from tutor_classes where id=(p_data->>'class_id')::uuid and tutor_id=a.id for update;
   if not found and not (p_op in ('update_theory','read_exam','delete_exam') and p_data->>'class_id' is null)
    then raise sqlstate 'PT403' using message='Bạn chỉ có thể quản lý lớp của mình.'; end if;
   target_student:=(p_data->>'student_id')::uuid;
   exam_key:=(p_data->>'exam_id')::uuid;
   case p_op
    when 'rename_class' then
     if coalesce(length(btrim(p_data->>'name')),0) not between 1 and 100 then raise exception 'Tên lớp cần 1–100 ký tự.'; end if;
     update tutor_classes set name=btrim(p_data->>'name') where id=target_class;
    when 'delete_class' then
     if exists(select 1 from class_students where class_id=target_class) or exists(select 1 from class_exams where class_id=target_class)
      then raise exception 'Chỉ có thể xóa lớp trống.'; end if;
     delete from tutor_classes where id=target_class;
    when 'remove_student' then
     delete from class_students where class_id=target_class and student_id=target_student;
    when 'unlink_parent' then
     delete from class_parents where class_id=target_class and student_id=target_student
      and parent_id=(select id from accounts where username=p_data->>'username' and role='parent');
    when 'withdraw' then
     delete from exam_recipients where class_id=target_class and exam_id=exam_key and student_id=target_student;
    when 'delete_exam' then
     perform 1 from class_exams where id=exam_key and (class_id=target_class or (target_class is null and library_owner=a.id)) for update;
     if not found then raise exception 'Không tìm thấy đề của bạn.'; end if;
     if (select count(*) from exam_recipients where exam_id=exam_key) <> coalesce((p_data->>'confirmed_recipients')::integer,0)
      then raise exception 'Số học sinh nhận đề đã thay đổi. Hãy tải lại trang trước khi xóa.'; end if;
     -- Recipient links and Benchmark reports cascade in this transaction.
     delete from attempts where topic_id='exam:'||exam_key;
     delete from class_exams where id=exam_key;
    when 'update_theory' then
     if coalesce(p_data->>'theory','') !~ '[^[:space:]]' and coalesce(p_data->>'slides','')=''
      and exists(select 1 from class_exams where id=exam_key and (class_id=target_class or (target_class is null and library_owner=a.id)) and jsonb_array_length(questions)=0)
      then raise exception 'Giữ lại lý thuyết hoặc slide Canva cho bài không có câu hỏi.'; end if;
     update class_exams set theory=coalesce(p_data->>'theory',''),slides=coalesce(p_data->>'slides','')
      where id=exam_key and (class_id=target_class or (target_class is null and library_owner=a.id)) and benchmark is null;
     if not found then raise exception 'Không tìm thấy chuyên đề trong lớp.'; end if;
    when 'read_exam' then
     select to_jsonb(e) into result from class_exams e where (class_id=target_class or (target_class is null and library_owner=a.id)) and id=exam_key;
     if not found then raise exception 'Đề không thuộc lớp này.'; end if;
     return result;
   end case;
  elsif p_op is distinct from 'dashboard' then
   raise sqlstate 'PT403' using message='Thao tác không dành cho tài khoản gia sư.';
  end if;
  return jsonb_build_object('role',a.role,'username',a.username,'supports_theory',true,
   'library',(select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'title',e.title,'subject',e.subject,
    'theory',e.theory,'slides',e.slides,'count',jsonb_array_length(e.questions)) order by e.created_at desc),'[]')
    from class_exams e where e.library_owner=a.id),
   'classes',(
   select coalesce(jsonb_agg(jsonb_build_object('id',tc.id,'name',tc.name,'exams',(
    select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'title',e.title,'subject',e.subject,'count',jsonb_array_length(e.questions),
     'theory',e.theory,'slides',e.slides,'benchmark',e.benchmark is not null,'guest_open',e.guest_link is not null,
     'guests',(select coalesce(jsonb_agg(jsonb_build_object('name',r.guest_name,'progress',nh_private.summary(r)) order by r.updated_at desc),'[]')
       from attempts r where r.topic_id='exam:'||e.id and r.guest_name is not null and r.complete),
     'results',(select coalesce(jsonb_agg(jsonb_build_object('student',u.username,'student_id',u.id,'progress',
       (select nh_private.summary(r) from attempts r where r.topic_id='exam:'||e.id and r.profile_id='account:'||u.id order by started_at desc limit 1),
       'reports',(select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'at',r.updated_at) order by r.updated_at desc),'[]')
        from attempts r where r.topic_id='exam:'||e.id and r.profile_id='account:'||u.id and r.complete and r.benchmark is not null),
       'scores',(select coalesce(jsonb_agg(round(r.correct*10.0/jsonb_array_length(r.questions),case when r.benchmark is null then 1 else 2 end) order by started_at desc),'[]') from attempts r
        where r.topic_id='exam:'||e.id and r.profile_id='account:'||u.id and complete)) order by u.username),'[]')
      from exam_recipients er join accounts u on u.id=er.student_id where er.exam_id=e.id),
     'recipients',(select count(*) from exam_recipients er where er.exam_id=e.id)) order by e.created_at desc),'[]')
    from class_exams e where e.class_id=tc.id),'students',(
    select coalesce(jsonb_agg(jsonb_build_object('id',st.id,'username',st.username,'parents',(
     select coalesce(jsonb_agg(pa.username order by pa.username),'[]') from class_parents cp
     join accounts pa on pa.id=cp.parent_id where cp.class_id=tc.id and cp.student_id=st.id
    )) order by st.username),'[]') from class_students cs join accounts st on st.id=cs.student_id where cs.class_id=tc.id
   )) order by tc.created_at desc,tc.id),'[]')
   from tutor_classes tc where tc.tutor_id=a.id));
 end if;
 if p_op in ('create_class','add_student','link_parent') then raise sqlstate 'PT403' using message='Chỉ gia sư có thể tạo lớp.'; end if;
 select catalog into c from classroom where singleton;
 if p_op='dashboard' then
  select coalesce(jsonb_agg(jsonb_build_object('name',p->>'name','id',p->>'id','topics',(
    select coalesce(jsonb_agg(jsonb_build_object('id',v->>'id','title',v->>'title','subject',v->>'subject',
     'total',jsonb_array_length(v->'questions'),'progress',(select nh_private.summary(r) from attempts r
      where r.topic_id=v->>'id' and r.profile_id=p->>'id' order by r.started_at desc limit 1))),'[]')
     from jsonb_array_elements(c->'topics') v where (p->'assigned') ? (v->>'id')))),'[]') into result
    from jsonb_array_elements(c->'profiles') p where p->>'id'=any(a.profiles);
  select result || coalesce(jsonb_agg(item order by item->>'name'),'[]') into result from (
   select jsonb_build_object('id','account:'||st.id,'name',st.username||' · '||tc.name,'topics',
    jsonb_agg(jsonb_build_object('id','exam:'||e.id,'title',e.title,'subject',concat_ws(' · ',nullif(e.subject,''),tc.name),
     'theory',e.theory,'slides',e.slides,'benchmark',e.benchmark is not null,'duration',e.benchmark->'duration_seconds',
     'total',jsonb_array_length(e.questions),'progress',(select nh_private.summary(r) from attempts r
      where r.profile_id='account:'||st.id and r.topic_id='exam:'||e.id
      order by (a.role='parent' and r.complete) desc,r.started_at desc limit 1)) order by e.created_at desc)) item
   from exam_recipients er join class_exams e on e.id=er.exam_id join accounts st on st.id=er.student_id
   join tutor_classes tc on tc.id=er.class_id
   where er.student_id=a.id or exists(select 1 from class_parents cp where cp.class_id=er.class_id
    and cp.student_id=er.student_id and cp.parent_id=a.id)
   group by tc.id,st.id
  ) visible;
  return jsonb_build_object('role',a.role,'username',a.username,'profiles',result,'memberships',(
   select coalesce(jsonb_agg(jsonb_build_object('class',tc.name,'student',st.username,'tutor',tu.username)
    order by tc.name,st.username),'[]')
   from class_students cs join tutor_classes tc on tc.id=cs.class_id
   join accounts st on st.id=cs.student_id join accounts tu on tu.id=tc.tutor_id
   where cs.student_id=a.id or exists(select 1 from class_parents cp
    where cp.class_id=cs.class_id and cp.student_id=cs.student_id and cp.parent_id=a.id)
  ));
 end if;
 if a.role<>'student' then raise sqlstate 'PT403' using message='Hồ sơ phụ huynh chỉ có quyền xem.'; end if;
 select value into prof from jsonb_array_elements(c->'profiles') where value->>'id'=a.profiles[1];
 if p_op='start' then
  learner:=a.profiles[1];
  if p_data->>'topic' like 'exam:%' then
   learner:='account:'||a.id;
   select jsonb_build_object('id','exam:'||e.id,'title',e.title,'questions',e.questions,'benchmark',e.benchmark) into t
    from exam_recipients er join class_exams e on e.id=er.exam_id
    where er.student_id=a.id and 'exam:'||e.id=p_data->>'topic' for share of e;
  else
   select value into t from jsonb_array_elements(c->'topics') where value->>'id'=p_data->>'topic' and (prof->'assigned') ? (value->>'id');
  end if;
  if t is null then raise sqlstate 'PT403' using message='Bài này chưa được giao.'; end if;
  if jsonb_array_length(t->'questions')=0 then raise exception 'Chuyên đề này chỉ có lý thuyết.'; end if;
  -- Serialise concurrent starts for one profile/topic. Retried starts resume the open attempt.
  perform pg_advisory_xact_lock(hashtext(learner),hashtext(t->>'id'));
  select * into run from attempts where profile_id=learner and topic_id=t->>'id' and not complete;
  if not found then
   insert into attempts(profile_id,topic_id,title,questions,benchmark) values(learner,t->>'id',t->>'title',t->'questions',nullif(t->'benchmark','null'::jsonb)) returning * into run;
  end if;
 elsif p_op in ('answer','benchmark_submit') then
  select * into run from attempts where id=(p_data->>'id')::uuid and profile_id in (a.profiles[1],'account:'||a.id) for update;
  if not found then raise sqlstate 'PT403' using message='Lượt làm bài không khả dụng.'; end if;
  if run.topic_id like 'exam:%' then
   if not exists(select 1 from exam_recipients er where er.student_id=a.id and 'exam:'||er.exam_id=run.topic_id)
    then raise sqlstate 'PT403' using message='Bài này chưa được giao.'; end if;
  elsif not coalesce((prof->'assigned') ? run.topic_id,false) or not exists
   (select 1 from jsonb_array_elements(c->'topics') v where v->>'id'=run.topic_id)
   then raise sqlstate 'PT403' using message='Lượt làm bài không khả dụng.'; end if;
  if run.benchmark is not null then
   if p_op<>'benchmark_submit' then raise exception 'Hãy nộp bài Benchmark.'; end if;
   return nh_private.finish_benchmark(run,p_data,a.username);
  elsif p_op='benchmark_submit' then raise exception 'Đây là bài luyện tập.'; end if;
  idx:=(p_data->>'index')::integer; choice:=(p_data->>'choice')::integer;
  if choice is null or choice not between 0 and 3 or idx is null or idx<0 or idx>=jsonb_array_length(run.questions) or idx>cardinality(run.answers)
   then raise exception 'Câu trả lời không hợp lệ.'; end if;
  q:=run.questions->idx;
  if idx=cardinality(run.answers) then
   update attempts set answers=array_append(answers,choice),correct=correct+((q->>'answer')::int=choice)::int,
     complete=idx+1=jsonb_array_length(questions),updated_at=now() where id=run.id returning * into run;
  end if;
  fb:=jsonb_build_object('index',idx,'choice',run.answers[idx+1],'answer',(q->>'answer')::int,'explanation',q->>'explanation','options',q->'options');
 else raise exception 'Thao tác không hợp lệ.'; end if;
 if run.benchmark is not null then
  return nh_private.benchmark_runner(run);
 end if;
 q:=run.questions->cardinality(run.answers);
 return nh_private.summary(run)||jsonb_build_object('question',case when not run.complete then jsonb_build_object('text',q->>'text','options',q->'options') end,'feedback',fb);
end $$;

revoke all on all functions in schema nh_private from public, anon, authenticated;
revoke all on function public.nh_login(text,text,text),public.nh_portal(text,text,jsonb) from public, authenticated, anon;
grant execute on function public.nh_login(text,text,text),public.nh_portal(text,text,jsonb) to anon;
notify pgrst, 'reload schema';
commit;
