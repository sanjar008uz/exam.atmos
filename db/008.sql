-- The reference catalog does not create exam offerings or modify existing question banks.
alter table faculties add column academic_source text;
create table academic_curriculum (
 id uuid primary key default gen_random_uuid(),
 faculty uuid not null references faculties(id),
 program text not null,
 name text not null,
 source text not null check(source like 'https://%'),
 unique(faculty,program,name)
);
create index on academic_curriculum(faculty);
alter table notifications add column audience text not null default 'all' check(audience in ('all','university','faculty','subject'));
alter table notifications add column audience_id uuid;
alter table notifications add column publish_at timestamptz not null default now();
alter table notifications add constraint notification_audience_check check((audience='all')=(audience_id is null));
