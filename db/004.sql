-- Preserve existing attempts and Google identities. Old timed attempts stay on raw points.
alter table users add column if not exists preferences jsonb;
alter table attempts add column if not exists mode text not null default 'legacy'
  check(mode in ('legacy','exam','practice')),
  add column if not exists rules jsonb,
  add column if not exists topic text,
  alter column minutes drop not null,
  alter column expires drop not null;
alter table attempts add constraint attempt_clock check(
 (minutes is not null and expires is not null)
 or (mode='practice' and minutes is null and expires is null));
alter table attempts add constraint attempt_rules check ((mode='exam')=(rules is not null));
