-- Independent password identities. Existing Google users and attempts are untouched.
create extension if not exists pgcrypto;
create table account_credentials (
  student uuid primary key references users(id) on delete cascade,
  password_hash text not null,
  recovery_digest text not null unique,
  attempt_window timestamptz not null default now(),
  attempts integer not null default 0 check(attempts>=0)
);
