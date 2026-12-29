-- Manager-entered leave, global sickness types, and global leave types.
-- Idempotent: safe to re-run.

create table if not exists sickness_types (
  id serial primary key,
  name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists sickness_types_name_lower_idx
  on sickness_types (lower(name));

insert into sickness_types (name, active)
select v.name, true
from (
  values
    ('Cold / Flu'),
    ('Stomach upset / Sickness bug'),
    ('Headache / Migraine'),
    ('Back pain / Musculoskeletal'),
    ('Injury'),
    ('Mental health / Stress'),
    ('Medical appointment'),
    ('Hospital / Operation'),
    ('COVID-19'),
    ('Other')
) as v(name)
where not exists (
  select 1 from sickness_types t where lower(t.name) = lower(v.name)
);

alter table sickness_records add column if not exists sickness_type_id integer references sickness_types(id);

alter table sickness_records drop constraint if exists sickness_records_category_check;

-- Map legacy categories onto the new list, then default anything left to Other.
update sickness_records s
set sickness_type_id = t.id
from sickness_types t
where s.sickness_type_id is null
  and (
    (s.category in ('Cold/Flu', 'Cold / Flu') and t.name = 'Cold / Flu')
    or (s.category in ('Stomach/Bug', 'Stomach upset / Sickness bug') and t.name = 'Stomach upset / Sickness bug')
    or (s.category = 'Injury' and t.name = 'Injury')
    or (s.category in ('Medical', 'Medical appointment') and t.name = 'Medical appointment')
    or (s.category = 'Other' and t.name = 'Other')
  );

update sickness_records
set sickness_type_id = (select id from sickness_types where name = 'Other' limit 1)
where sickness_type_id is null;

update sickness_records s
set category = t.name
from sickness_types t
where s.sickness_type_id = t.id
  and s.category is distinct from t.name;

alter table sickness_records alter column sickness_type_id set not null;

create index if not exists sickness_records_type_idx on sickness_records (sickness_type_id);

create table if not exists leave_types (
  id serial primary key,
  name text not null,
  counts_against_allowance boolean not null default false,
  active boolean not null default true,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists leave_types_name_lower_idx
  on leave_types (lower(name));

insert into leave_types (name, counts_against_allowance, active, is_default)
select v.name, v.counts, true, v.is_default
from (
  values
    ('Annual leave', true, true),
    ('Maternity leave', false, false),
    ('Paternity leave', false, false),
    ('Shared parental leave', false, false),
    ('Adoption leave', false, false),
    ('Bereavement leave', false, false),
    ('Compassionate leave', false, false),
    ('Unpaid leave', false, false),
    ('Jury service', false, false),
    ('Medical / dental appointment', false, false),
    ('Other', false, false)
) as v(name, counts, is_default)
where not exists (
  select 1 from leave_types t where lower(t.name) = lower(v.name)
);

alter table holiday_requests add column if not exists leave_type_id integer references leave_types(id);

update holiday_requests
set leave_type_id = (select id from leave_types where name = 'Annual leave' limit 1)
where leave_type_id is null;

alter table holiday_requests alter column leave_type_id set not null;

create index if not exists holiday_requests_leave_type_idx on holiday_requests (leave_type_id);
