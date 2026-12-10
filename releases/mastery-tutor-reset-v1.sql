-- MASTERY: reset toàn bộ dữ liệu Mastery và cài phiên bản gia sư.
-- Chạy một lần với quyền chủ dự án. Việc xóa và cập nhật nằm trong cùng giao dịch.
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

-- Only project owner can rotate the pairing secret. Never embed it in a shared URL.
create or replace function nh_private.rotate_owner_key() returns text
language plpgsql set search_path = pg_catalog,nh_private as $$
declare k text:=encode(extensions.gen_random_bytes(32),'hex');
begin
 update classroom set owner_hash=sha256(convert_to(k,'UTF8')) where singleton;
 return k;
end $$;

create or replace function nh_private.summary(a nh_private.attempts) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('id',a.id,'profile',a.profile_id,'topic',a.topic_id,'title',a.title,
   'answered',cardinality(a.answers),'total',jsonb_array_length(a.questions),'done',a.complete,
   'score',case when a.complete then round(a.correct*10.0/jsonb_array_length(a.questions),1) end,'updated',a.updated_at)
$$;

create or replace function public.nh_owner(p_key text,p_op text,p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=pg_catalog,nh_private as $$
declare c classroom; catalog_in jsonb; entry jsonb; linked text[]; username_in text; role_in text; password_in text;
begin
 select * into c from classroom where singleton;
 if p_key is null or c.owner_hash is null or sha256(convert_to(p_key,'UTF8'))<>c.owner_hash then
  raise sqlstate 'PT403' using message='Khóa quản lý chưa đúng.'; end if;
 if p_op='publish' then
  catalog_in:=p_data->'catalog';
  if jsonb_typeof(catalog_in->'topics') is distinct from 'array' or jsonb_typeof(catalog_in->'profiles') is distinct from 'array'
  then raise exception 'Danh mục không hợp lệ.'; end if;
  for entry in select value from jsonb_array_elements(catalog_in->'topics') loop
   if coalesce(entry->>'id','') !~ '^[a-zA-Z0-9_-]{1,90}$' or coalesce(length(entry->>'title'),0)=0
    or jsonb_typeof(entry->'questions') is distinct from 'array' or jsonb_array_length(entry->'questions')<1
    then raise exception 'Chuyên đề không hợp lệ.'; end if;
   if exists(select 1 from jsonb_array_elements(entry->'questions') q where
      jsonb_typeof(q->'text') is distinct from 'string' or jsonb_typeof(q->'options') is distinct from 'array'
      or jsonb_array_length(q->'options')<>4 or coalesce(q->>'answer','') !~ '^[0-3]$')
    then raise exception 'Câu hỏi không hợp lệ.'; end if;
  end loop;
  for entry in select value from jsonb_array_elements(catalog_in->'profiles') loop
   if coalesce(entry->>'id','') !~ '^[a-zA-Z0-9_-]{1,90}$' or entry->>'id'='self' or coalesce(length(entry->>'name'),0)=0
    or jsonb_typeof(entry->'assigned') is distinct from 'array' then raise exception 'Hồ sơ không hợp lệ.'; end if;
  end loop;
  update classroom set catalog=catalog_in,revision=revision+1 where singleton and revision=(p_data->>'revision')::bigint;
  if not found then raise exception 'Danh mục đã đổi. Kết nối lại trước khi xuất bản.'; end if;
 elsif p_op='link' then
  perform pg_advisory_xact_lock(4432001);
  select role into strict role_in from accounts where role<>'tutor' and id=(p_data->>'id')::uuid for update;
  if jsonb_typeof(p_data->'profiles') is distinct from 'array' then raise exception 'Thiếu danh sách hồ sơ.'; end if;
  select array(select distinct jsonb_array_elements_text(p_data->'profiles')) into linked;
  if (role_in='student' and cardinality(linked)>1) or exists(
   select 1 from unnest(linked) l where not exists(select 1 from jsonb_array_elements(c.catalog->'profiles') p where p->>'id'=l)
  ) then raise exception 'Hồ sơ liên kết không hợp lệ.'; end if;
  if role_in='student' and exists(select 1 from accounts where role='student' and id<>(p_data->>'id')::uuid and profiles && linked)
   then raise exception 'Hồ sơ đã liên kết với một tài khoản học sinh khác.'; end if;
  update accounts set profiles=linked where id=(p_data->>'id')::uuid;
  delete from sessions where account_id=(p_data->>'id')::uuid;
 elsif p_op='create' then
  username_in:=lower(btrim(p_data->>'username')); role_in:=p_data->>'role'; password_in:=p_data->>'password';
  select array(select distinct jsonb_array_elements_text(p_data->'profiles')) into linked;
  if coalesce(username_in,'') !~ '^[a-z0-9_.-]{3,48}$' or role_in is null or role_in not in ('student','parent')
    or password_in is null or length(password_in)<8 or octet_length(password_in)>72 or cardinality(linked)=0
    or (role_in='student' and cardinality(linked)<>1)
    or exists(select 1 from unnest(linked) l where not exists(select 1 from jsonb_array_elements(c.catalog->'profiles') p where p->>'id'=l))
  then raise exception 'Kiểm tra tên đăng nhập, mật khẩu và hồ sơ liên kết.'; end if;
  insert into accounts(username,passhash,role,profiles) values(username_in,extensions.crypt(password_in,extensions.gen_salt('bf',10)),role_in,linked);
 elsif p_op is distinct from 'status' then raise exception 'Thao tác không hợp lệ.'; end if;
 select * into c from classroom where singleton;
 return jsonb_build_object('revision',c.revision,'accounts',(select coalesce(jsonb_agg(jsonb_build_object(
  'id',a.id,'username',a.username,'role',a.role,'profiles',a.profiles) order by a.username),'[]') from accounts a where a.role<>'tutor'),'profiles',(select coalesce(jsonb_agg(jsonb_build_object('id',p->>'id','name',p->>'name')),'[]') from jsonb_array_elements(c.catalog->'profiles') p),
 'progress',(select coalesce(jsonb_agg(nh_private.summary(a) order by a.updated_at desc),'[]') from (select * from attempts where profile_id not like 'account:%' order by updated_at desc limit 100) a));
exception when unique_violation then raise exception 'Tên đăng nhập đã được sử dụng.';
end $$;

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
  if p_op='create_class' then
   if jsonb_typeof(p_data->'name') is distinct from 'string' or length(btrim(p_data->>'name')) not between 1 and 100
    then raise exception 'Nhập tên lớp từ 1 đến 100 ký tự.'; end if;
   insert into tutor_classes(tutor_id,name) values(a.id,btrim(p_data->>'name'))
    on conflict(tutor_id,name) do nothing;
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
  elsif p_op in ('upload_exam','assign_exam') then
   select id into target_class from tutor_classes where id=(p_data->>'class_id')::uuid and tutor_id=a.id for update;
   if not found then raise sqlstate 'PT403' using message='Bạn chỉ có thể giao bài trong lớp của mình.'; end if;
   exam_key:=(p_data->>'exam_id')::uuid;
   if p_op='upload_exam' then
    if coalesce(length(btrim(p_data->>'title')),0)=0 or coalesce(length(btrim(p_data->>'subject')),0)=0
     or jsonb_typeof(p_data->'questions') is distinct from 'array' or jsonb_array_length(p_data->'questions')=0
     then raise exception 'Nhập tên đề, môn học và nội dung câu hỏi.'; end if;
    for q in select value from jsonb_array_elements(p_data->'questions') loop
     if jsonb_typeof(q->'text') is distinct from 'string' or btrim(q->>'text')=''
      or jsonb_typeof(q->'options') is distinct from 'array' or jsonb_array_length(q->'options')<>4
      or exists(select 1 from jsonb_array_elements(q->'options') opt where jsonb_typeof(opt)<>'string' or btrim(opt#>>'{}')='')
      or jsonb_typeof(q->'answer') is distinct from 'number' or (q->>'answer') !~ '^[0-3]$'
      then raise exception 'Mỗi câu cần bốn lựa chọn và một đáp án đúng.'; end if;
    end loop;
    insert into class_exams(id,class_id,title,subject,questions)
    values(exam_key,target_class,btrim(p_data->>'title'),btrim(p_data->>'subject'),p_data->'questions')
    on conflict(id) do nothing;
    if not exists(select 1 from class_exams where id=exam_key and class_id=target_class and questions=p_data->'questions'
     and title=btrim(p_data->>'title') and subject=btrim(p_data->>'subject')) then raise exception 'Đề trùng mã. Hãy mở lại biểu mẫu.'; end if;
   else
    if not exists(select 1 from class_exams where id=exam_key and class_id=target_class)
     then raise exception 'Đề không thuộc lớp này.'; end if;
    if not exists(select 1 from class_students where class_id=target_class and
      (p_data->>'recipient'='all' or student_id::text=p_data->>'recipient'))
     then raise exception 'Chọn học sinh đang có trong lớp.'; end if;
    insert into exam_recipients select target_class,exam_key,student_id from class_students where class_id=target_class
     and (p_data->>'recipient'='all' or student_id::text=p_data->>'recipient') on conflict do nothing;
   end if;
  elsif p_op in ('rename_class','delete_class','remove_student','unlink_parent','withdraw','delete_exam','read_exam') then
   select id into target_class from tutor_classes where id=(p_data->>'class_id')::uuid and tutor_id=a.id for update;
   if not found then raise sqlstate 'PT403' using message='Bạn chỉ có thể quản lý lớp của mình.'; end if;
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
     if exists(select 1 from exam_recipients where class_id=target_class and exam_id=exam_key)
      then raise exception 'Hãy thu hồi các bài đã giao trước khi xóa đề.'; end if;
     delete from attempts where topic_id='exam:'||exam_key and exists(select 1 from class_exams where class_id=target_class and id=exam_key);
     delete from class_exams where class_id=target_class and id=exam_key;
    when 'read_exam' then
     select to_jsonb(e) into result from class_exams e where class_id=target_class and id=exam_key;
     if not found then raise exception 'Đề không thuộc lớp này.'; end if;
     return result;
   end case;
  elsif p_op is distinct from 'dashboard' then
   raise sqlstate 'PT403' using message='Thao tác không dành cho tài khoản gia sư.';
  end if;
  return jsonb_build_object('role',a.role,'username',a.username,'classes',(
   select coalesce(jsonb_agg(jsonb_build_object('id',tc.id,'name',tc.name,'exams',(
    select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'title',e.title,'subject',e.subject,'count',jsonb_array_length(e.questions),
     'results',(select coalesce(jsonb_agg(jsonb_build_object('student',u.username,'student_id',u.id,'progress',
       (select nh_private.summary(r) from attempts r where r.topic_id='exam:'||e.id and r.profile_id='account:'||u.id order by started_at desc limit 1),
       'scores',(select coalesce(jsonb_agg(round(r.correct*10.0/jsonb_array_length(r.questions),1) order by started_at desc),'[]') from attempts r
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
    jsonb_agg(jsonb_build_object('id','exam:'||e.id,'title',e.title,'subject',e.subject||' · '||tc.name,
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
   select jsonb_build_object('id','exam:'||e.id,'title',e.title,'questions',e.questions) into t
    from exam_recipients er join class_exams e on e.id=er.exam_id
    where er.student_id=a.id and 'exam:'||e.id=p_data->>'topic';
  else
   select value into t from jsonb_array_elements(c->'topics') where value->>'id'=p_data->>'topic' and (prof->'assigned') ? (value->>'id');
  end if;
  if t is null then raise sqlstate 'PT403' using message='Bài này chưa được giao.'; end if;
  -- Serialise concurrent starts for one profile/topic. Retried starts resume the open attempt.
  perform pg_advisory_xact_lock(hashtext(learner),hashtext(t->>'id'));
  select * into run from attempts where profile_id=learner and topic_id=t->>'id' and not complete;
  if not found then
   insert into attempts(profile_id,topic_id,title,questions) values(learner,t->>'id',t->>'title',t->'questions') returning * into run;
  end if;
 elsif p_op='answer' then
  select * into run from attempts where id=(p_data->>'id')::uuid and profile_id in (a.profiles[1],'account:'||a.id) for update;
  if not found then raise sqlstate 'PT403' using message='Lượt làm bài không khả dụng.'; end if;
  if run.topic_id like 'exam:%' then
   if not exists(select 1 from exam_recipients er where er.student_id=a.id and 'exam:'||er.exam_id=run.topic_id)
    then raise sqlstate 'PT403' using message='Bài này chưa được giao.'; end if;
  elsif not coalesce((prof->'assigned') ? run.topic_id,false) or not exists
   (select 1 from jsonb_array_elements(c->'topics') v where v->>'id'=run.topic_id)
   then raise sqlstate 'PT403' using message='Lượt làm bài không khả dụng.'; end if;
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
 q:=run.questions->cardinality(run.answers);
 return nh_private.summary(run)||jsonb_build_object('question',case when not run.complete then jsonb_build_object('text',q->>'text','options',q->'options') end,'feedback',fb);
end $$;

revoke all on all functions in schema nh_private from public, anon, authenticated;
revoke all on function public.nh_owner(text,text,jsonb),public.nh_login(text,text,text),public.nh_portal(text,text,jsonb) from public, authenticated, anon;
grant execute on function public.nh_owner(text,text,jsonb),public.nh_login(text,text,text),public.nh_portal(text,text,jsonb) to anon;
create table if not exists nh_private.applied_resets (
 release text primary key, applied_at timestamptz not null default now()
);
revoke all on nh_private.applied_resets from public,anon,authenticated;
alter table nh_private.applied_resets enable row level security;
do $reset$
begin
 insert into nh_private.applied_resets(release) values('tutor-reset-v1') on conflict do nothing;
 if found then
  truncate nh_private.attempts,nh_private.sessions,nh_private.exam_recipients,
   nh_private.class_exams,nh_private.class_parents,nh_private.class_students,
   nh_private.tutor_classes,nh_private.accounts,nh_private.classroom restrict;
  insert into nh_private.classroom(singleton) values(true);
 end if;
end $reset$;
notify pgrst, 'reload schema';
commit;
