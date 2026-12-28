create table if not exists branches (
  id serial primary key,
  name text not null unique,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists departments (
  id serial primary key,
  branch_id integer not null references branches(id),
  name text not null,
  max_off_at_once integer not null default 1 check (max_off_at_once >= 0),
  created_at timestamptz not null default now(),
  unique (branch_id, name)
);

create table if not exists users (
  id serial primary key,
  branch_id integer not null references branches(id),
  department_id integer not null references departments(id),
  email text not null unique,
  password_hash text not null,
  name text not null,
  role text not null check (role in ('staff', 'manager', 'admin')),
  annual_entitlement numeric(5,1) not null default 25,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  id text primary key,
  user_id integer not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists holiday_requests (
  id serial primary key,
  user_id integer not null references users(id),
  start_date date not null,
  end_date date not null,
  portion text not null check (portion in ('full', 'am', 'pm')),
  note text,
  status text not null check (status in ('pending', 'approved', 'declined', 'cancelled')),
  working_days numeric(6,1) not null,
  reviewed_by integer references users(id),
  review_note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table if not exists sickness_records (
  id serial primary key,
  user_id integer not null references users(id),
  start_date date not null,
  end_date date,
  ongoing boolean not null default false,
  portion text not null check (portion in ('full', 'am', 'pm')),
  category text not null check (category in ('Cold/Flu', 'Injury', 'Medical', 'Stomach/Bug', 'Other')),
  notes text,
  fit_note boolean not null default false,
  return_to_work boolean not null default false,
  created_by integer not null references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ongoing = true or end_date is not null),
  check (end_date is null or end_date >= start_date)
);

create table if not exists bank_holidays (
  holiday_date date primary key,
  name text not null,
  region text not null default 'england-wales'
);

create index if not exists holiday_requests_user_idx on holiday_requests (user_id, status);
create index if not exists holiday_requests_dates_idx on holiday_requests (start_date, end_date);
create index if not exists sickness_records_user_idx on sickness_records (user_id, start_date);
create index if not exists sessions_user_idx on sessions (user_id);
create index if not exists users_branch_idx on users (branch_id, department_id);
