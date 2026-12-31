-- Accounts for Lock. No name or phone number is stored readable: the number is a keyed hash,
-- the PIN and recovery code are slow keyed hashes, and the log is encrypted before it gets here.
create table if not exists account (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  pin text not null,
  recovery text not null,
  fails int not null default 0,
  locked_until timestamptz,
  data bytea not null,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists session (
  token text primary key,
  account uuid not null references account (id) on delete cascade,
  seen_at timestamptz not null default now()
);
create index if not exists session_account on session (account);
create table if not exists attempt (
  what text not null,
  hour timestamptz not null,
  n int not null default 0,
  primary key (what, hour)
);
-- Lets an iPhone ask whether the apps should wait. Only a hash of the link and the times, locked. Nothing about the person.
create table if not exists gate (
  account uuid primary key references account (id) on delete cascade,
  key text not null unique,
  waits bytea not null
);
