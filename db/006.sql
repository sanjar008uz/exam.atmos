-- Shared definitions and exam offerings. Preserve all offering, attempt, question
-- and version IDs; existing question-bank IDs are retained for unique names.
create table faculty_definitions (
 id uuid primary key default gen_random_uuid(), name text not null, active boolean not null default true
);
create unique index faculty_definition_name on faculty_definitions(lower(btrim(name)));
create table subject_definitions (
 id uuid primary key default gen_random_uuid(), name text not null, active boolean not null default true
);
create unique index subject_definition_name on subject_definitions(lower(btrim(name)));

insert into faculty_definitions(id,name)
 select distinct on(lower(btrim(name))) id,btrim(name) from faculties order by lower(btrim(name)),id;
insert into subject_definitions(id,name)
 select distinct on(lower(btrim(name))) id,btrim(name) from subjects order by lower(btrim(name)),id;
alter table faculties add column definition uuid references faculty_definitions;
alter table subjects add column definition uuid references subject_definitions;
update faculties f set definition=d.id from faculty_definitions d where lower(btrim(f.name))=lower(btrim(d.name));
update subjects s set definition=d.id from subject_definitions d where lower(btrim(s.name))=lower(btrim(d.name));
alter table faculties alter column definition set not null;
alter table subjects alter column definition set not null;
create unique index faculty_university_definition on faculties(university,definition);
create unique index subject_faculty_kind_definition on subjects(faculty,kind,definition);

-- Move only the bank reference; questions, versions and historical exam items remain unchanged.
alter table questions drop constraint questions_subject_fkey;
update questions q set subject=s.definition from subjects s where s.id=q.subject and q.subject<>s.definition;
alter table questions add constraint questions_subject_fkey foreign key(subject) references subject_definitions(id);

-- Support explicit optional legacy catalog seed and preserve old inserts during rollout.
create function ensure_faculty_definition() returns trigger language plpgsql as $fn$
begin
 if new.definition is null then
  insert into faculty_definitions(id,name) values(new.id,btrim(new.name))
   on conflict(lower(btrim(name))) do nothing;
  select id into new.definition from faculty_definitions where lower(btrim(name))=lower(btrim(new.name));
 end if;
 return new;
end $fn$;
create trigger faculty_definition_insert before insert on faculties for each row execute function ensure_faculty_definition();
create function ensure_subject_definition() returns trigger language plpgsql as $fn$
begin
 if new.definition is null then
  insert into subject_definitions(id,name) values(new.id,btrim(new.name))
   on conflict(lower(btrim(name))) do nothing;
  select id into new.definition from subject_definitions where lower(btrim(name))=lower(btrim(new.name));
 end if;
 return new;
end $fn$;
create trigger subject_definition_insert before insert on subjects for each row execute function ensure_subject_definition();

create or replace view catalog as select s.id,s.name,f.name faculty,u.name university,e.name kind,
 (select count(*)::int from pool p where p.subject=s.definition) available,
 s.definition bank
 from subjects s join faculties f on f.id=s.faculty join universities u on u.id=f.university
 join exam_types e on e.id=s.kind join faculty_definitions fd on fd.id=f.definition
 join subject_definitions sd on sd.id=s.definition
 where s.active and f.active and u.active and e.active and fd.active and sd.active;
