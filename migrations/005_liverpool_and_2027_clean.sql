-- Seed Liverpool staff, clear 2026 holiday/sickness data, and ensure 2027–2028
-- UK bank holidays. Idempotent: safe to re-run.

-- Liverpool branch and departments (004 already creates these; keep this file self-contained).
insert into branches (name, slug, manager_name)
values ('Liverpool', 'liverpool', 'Neil Roberts')
on conflict (slug) do update
  set name = excluded.name,
      manager_name = excluded.manager_name;

insert into departments (branch_id, name, max_off_at_once)
select b.id, d.name, 1
from branches b
cross join (
  values
    ('Administration'),
    ('Route Managers'),
    ('Installers'),
    ('Sales')
) as d(name)
where b.slug = 'liverpool'
on conflict (branch_id, name) do nothing;

-- Policy V2.1 allowance for the 2027 holiday year (higher tier if reached by 31 Dec 2027).
-- Pilot password AquAidStaff1 (bcrypt). must_change_password stays false, matching
-- Andrew Sutherland's seeded manager login so Neil can sign in immediately.
insert into users (
  branch_id, department_id, email, password_hash, name, role, annual_entitlement,
  start_date, job_title, profile_note, must_change_password, active
)
select
  b.id,
  d.id,
  staff.email,
  '$2b$10$lLJYNNFc5PJoEoYl2kqmnOP6o4ZgSa3zxc3XbBuSCMbWJHw1f22AS',
  staff.name,
  staff.role,
  case
    when staff.start_date + interval '10 years' <= date '2027-12-31' then 25
    when staff.start_date + interval '5 years' <= date '2027-12-31' then 24
    when staff.start_date + interval '3 years' <= date '2027-12-31' then 23
    else 22
  end,
  staff.start_date,
  null,
  null,
  false,
  true
from (
  values
    ('Neil Roberts', 'neil.roberts@aquaidwatercoolers.co.uk', 'manager', 'Administration', date '2021-12-13'),
    ('Annette Parr', 'annette.parr@aquaid.test', 'staff', 'Administration', date '2008-08-20'),
    ('Julie Rennison', 'julie.rennison@aquaid.test', 'staff', 'Administration', date '2011-10-03'),
    ('Tony Rennison', 'tony.rennison@aquaid.test', 'staff', 'Administration', date '2013-01-28'),
    ('Paul Hill', 'paul.hill@aquaid.test', 'staff', 'Installers', date '2010-08-16'),
    ('Paula Cornett', 'paula.cornett@aquaid.test', 'staff', 'Installers', date '2022-01-04'),
    ('Cristian Tanasa', 'cristian.tanasa@aquaid.test', 'staff', 'Installers', date '2022-04-22'),
    ('James Kirkham', 'james.kirkham@aquaid.test', 'staff', 'Installers', date '2026-07-31'),
    ('Jon Stokes', 'jon.stokes@aquaid.test', 'staff', 'Route Managers', date '2015-03-17'),
    ('Philip Buchanan', 'philip.buchanan@aquaid.test', 'staff', 'Route Managers', date '2023-03-25'),
    ('Paul Robinson', 'paul.robinson@aquaid.test', 'staff', 'Route Managers', date '2025-03-24'),
    ('Stephen Gandy', 'stephen.gandy@aquaid.test', 'staff', 'Route Managers', date '2025-09-01'),
    ('Adam Draper', 'adam.draper@aquaid.test', 'staff', 'Sales', date '2016-10-03')
) as staff(name, email, role, department, start_date)
join branches b on b.slug = 'liverpool'
join departments d on d.branch_id = b.id and d.name = staff.department
on conflict (email) do update
  set branch_id = excluded.branch_id,
      department_id = excluded.department_id,
      name = excluded.name,
      role = excluded.role,
      annual_entitlement = excluded.annual_entitlement,
      start_date = excluded.start_date,
      active = true,
      must_change_password = case
        when lower(excluded.email) = 'neil.roberts@aquaidwatercoolers.co.uk' then false
        else users.must_change_password
      end;

-- Neil Roberts matches Andrew Sutherland's pilot login: no forced password change.
update users
set must_change_password = false,
    role = 'manager',
    active = true
where lower(email) = 'neil.roberts@aquaidwatercoolers.co.uk';

-- Remove every 2026 holiday, sickness, carry-over, and bank-holiday row.
delete from holiday_requests
where start_date < date '2027-01-01'
   or end_date < date '2027-01-01'
   or extract(year from start_date) = 2026
   or extract(year from end_date) = 2026;

delete from sickness_records
where start_date < date '2027-01-01'
   or (end_date is not null and end_date < date '2027-01-01')
   or extract(year from start_date) = 2026
   or (end_date is not null and extract(year from end_date) = 2026);

do $$
begin
  if to_regclass('public.carry_over') is not null then
    execute $q$delete from carry_over where year = 2026 or year < 2027$q$;
  end if;
  if to_regclass('public.holiday_carry_over') is not null then
    execute $q$delete from holiday_carry_over where year = 2026 or year < 2027$q$;
  end if;
  if to_regclass('public.carry_overs') is not null then
    execute $q$delete from carry_overs where year = 2026 or year < 2027$q$;
  end if;
end $$;

delete from bank_holidays
where holiday_date < date '2027-01-01'
   or extract(year from holiday_date) = 2026;

-- 2027–2028 England & Wales, plus Scotland-only dates that do not share the
-- holiday_date primary key with England & Wales.
insert into bank_holidays (holiday_date, name, region) values
  ('2027-01-01', 'New Year''s Day', 'england-wales'),
  ('2027-03-26', 'Good Friday', 'england-wales'),
  ('2027-03-29', 'Easter Monday', 'england-wales'),
  ('2027-05-03', 'Early May bank holiday', 'england-wales'),
  ('2027-05-31', 'Spring bank holiday', 'england-wales'),
  ('2027-08-30', 'Summer bank holiday', 'england-wales'),
  ('2027-12-27', 'Christmas Day (substitute)', 'england-wales'),
  ('2027-12-28', 'Boxing Day (substitute)', 'england-wales'),
  ('2027-01-04', '2nd January (substitute)', 'scotland'),
  ('2027-08-02', 'Summer bank holiday', 'scotland'),
  ('2027-11-30', 'St Andrew''s Day', 'scotland'),
  ('2028-01-03', 'New Year''s Day (substitute)', 'england-wales'),
  ('2028-04-14', 'Good Friday', 'england-wales'),
  ('2028-04-17', 'Easter Monday', 'england-wales'),
  ('2028-05-01', 'Early May bank holiday', 'england-wales'),
  ('2028-05-29', 'Spring bank holiday', 'england-wales'),
  ('2028-08-28', 'Summer bank holiday', 'england-wales'),
  ('2028-12-25', 'Christmas Day', 'england-wales'),
  ('2028-12-26', 'Boxing Day', 'england-wales'),
  ('2028-01-04', '2nd January (substitute)', 'scotland'),
  ('2028-08-07', 'Summer bank holiday', 'scotland'),
  ('2028-11-30', 'St Andrew''s Day', 'scotland')
on conflict (holiday_date) do update
  set name = excluded.name,
      region = excluded.region;
