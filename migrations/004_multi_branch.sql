-- Multi-branch support: seed AquAid branches, keep existing staff on Birmingham,
-- and promote Head Office to super_admin. Idempotent.

alter table branches add column if not exists manager_name text;

alter table users add column if not exists branch_id integer references branches(id);

alter table users drop constraint if exists users_role_check;
alter table users add constraint users_role_check
  check (role in ('staff', 'manager', 'admin', 'super_admin'));

insert into branches (name, slug, manager_name) values
  ('Birmingham', 'birmingham', 'Andrew Sutherland'),
  ('Essex', 'essex', 'Darren Brooks'),
  ('Southcoast', 'southcoast', 'Darren Fleming & Nick Short'),
  ('Scotland', 'scotland', 'Robert Shaw'),
  ('Liverpool', 'liverpool', 'Neil Roberts'),
  ('Carlisle', 'carlisle', 'Mark Wallace'),
  ('Newmarket', 'newmarket', 'Michael O''Donoghue'),
  ('Brasswell', 'brasswell', 'Operations Manager')
on conflict (slug) do update
  set name = excluded.name,
      manager_name = excluded.manager_name;

-- Default departments for every branch so Head Office can add staff later.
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
on conflict (branch_id, name) do nothing;

-- Existing users without a branch, or still on the original Birmingham row, stay on Birmingham.
update users
set branch_id = (select id from branches where slug = 'birmingham')
where branch_id is null
   or branch_id not in (select id from branches);

-- Head Office super-admin: real email, local test email, or matching name.
update users
set role = 'super_admin',
    branch_id = (select id from branches where slug = 'newmarket'),
    department_id = (
      select d.id
      from departments d
      join branches b on b.id = d.branch_id
      where b.slug = 'newmarket' and d.name = 'Administration'
      limit 1
    )
where lower(email) in ('mikeo@aquaidwatercoolers.co.uk', 'michael.odonoghue@aquaid.test')
   or name = 'Michael O''Donoghue';

-- If the local test Head Office account exists, also store the real Head Office email
-- when that address is not already taken.
update users
set email = 'mikeo@aquaidwatercoolers.co.uk'
where lower(email) = 'michael.odonoghue@aquaid.test'
  and not exists (
    select 1 from users u2 where lower(u2.email) = 'mikeo@aquaidwatercoolers.co.uk'
  );

alter table users alter column branch_id set not null;

create index if not exists users_branch_idx on users (branch_id, department_id);
