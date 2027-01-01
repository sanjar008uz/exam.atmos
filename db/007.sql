-- Pseudonymous tab-level analytics: no persistent visitor identity, IP, raw URL or user identifier.
create table traffic_sessions (
 id uuid primary key,
 source text not null check(source in ('instagram','telegram','google','linkedin','youtube','facebook','tiktok','direct','other')),
 campaign text check(campaign is null or campaign ~ '^[a-z0-9_-]{1,64}$'),
 started timestamptz not null default now(),
 seen timestamptz not null default now(),
 authenticated boolean not null default false
);
create index traffic_sessions_started on traffic_sessions(started);
create index traffic_sessions_seen on traffic_sessions(seen);
create table traffic_hours (
 session uuid references traffic_sessions(id) on delete cascade,
 hour timestamptz not null,
 primary key(session,hour)
);
create index traffic_hours_hour on traffic_hours(hour);
create table notifications (
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(title) between 1 and 120),
 body text not null check(length(body) between 1 and 2000),
 created timestamptz not null default now()
);
create table notification_reads (
 notification uuid references notifications(id) on delete cascade,
 student uuid references users(id) on delete cascade,
 read_at timestamptz not null default now(),
 primary key(notification,student)
);
