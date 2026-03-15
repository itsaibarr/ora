create extension if not exists "pgcrypto";

create table entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  created_at timestamptz default now() not null,
  transcript text,
  summary text,
  raw_prompt text,
  processed_at timestamptz
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  entry_id uuid references entries(id) on delete cascade not null,
  content text not null,
  due_date date,
  confirmed boolean default false not null,
  completed boolean default false not null,
  created_at timestamptz default now() not null
);

create table events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  entry_id uuid references entries(id) on delete cascade not null,
  title text not null,
  event_date date,
  event_time time,
  confirmed boolean default false not null
);

create table ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  entry_id uuid references entries(id) on delete cascade not null,
  content text not null,
  created_at timestamptz default now() not null
);

create table reflections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  entry_id uuid references entries(id) on delete cascade not null,
  content text not null
);
