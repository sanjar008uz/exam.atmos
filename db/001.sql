create table users(
 id uuid primary key default gen_random_uuid(), provider text not null, sub text not null,
 name text not null,email text,avatar text,role text not null default 'student' check(role in ('student','admin')),
 created_at timestamptz default now(), updated_at timestamptz default now(),unique(provider,sub));
create table sessions(token text primary key, student uuid references users on delete cascade,
 created_at timestamptz default now(), expires timestamptz not null);
create index on sessions(expires);

create table exam_types(id uuid primary key default gen_random_uuid(), name text unique not null, active boolean default true);
create table universities(like exam_types including all);
create table faculties(id uuid primary key default gen_random_uuid(), university uuid not null references universities,
 name text not null,active boolean default true,unique(university,name));
create table subjects(id uuid primary key default gen_random_uuid(), faculty uuid not null references faculties,
 kind uuid not null references exam_types,name text not null,active boolean default true,unique(faculty,kind,name));
create index on subjects(kind);
create table sources(id uuid primary key default gen_random_uuid(), name text not null, citation text not null,
 category text not null,active boolean default true,created_at timestamptz default now());
create table questions(id uuid primary key default gen_random_uuid(), subject uuid not null references subjects,
 status text not null default 'draft' check(status in ('draft','approved','archived')), revision int not null default 1,created_at timestamptz default now());
create index on questions(subject,status);
create table question_versions(
 id uuid primary key default gen_random_uuid(),question uuid not null references questions, revision int not null,
 topic text not null,body text not null, explanation text not null, difficulty text,source uuid not null references sources,
 locator text,shuffle boolean not null, options text[] not null,correct int not null,
 created_at timestamptz default now(),reviewed_at timestamptz,reviewer uuid references users,
 unique(question,revision),check(cardinality(options) between 2 and 8 and correct between 1 and cardinality(options)));
create view pool as select v.*,q.subject from questions q join question_versions v on v.question=q.id and v.revision=q.revision
 join sources s on s.id=v.source where s.active and q.status='approved' and v.reviewer is not null;
create view catalog as select s.id,s.name,f.name faculty,u.name university,e.name kind,
 (select count(*)::int from pool p where p.subject=s.id) available
 from subjects s join faculties f on f.id=s.faculty join universities u on u.id=f.university join exam_types e on e.id=s.kind
 where s.active and f.active and u.active and e.active;
create table attempts(
 id uuid primary key,student uuid not null references users,subject uuid not null references subjects,
 total int not null check(total>0), minutes int not null check(minutes>0),points int not null check(points>0),
 started timestamptz default clock_timestamp() not null,finished timestamptz,score int,
 expires timestamptz not null);
create index on attempts(student,started desc);
create index on attempts(expires) where finished is null;
create table items(
 id uuid primary key default gen_random_uuid(),attempt uuid not null references attempts,version uuid not null references question_versions,
 position int not null, ordering int[] not null,selected int,flag boolean default false,answered timestamptz,
 seq int not null default 0,unique(attempt,position),unique(attempt,version),
 check(selected between 1 and cardinality(ordering)));
