alter table users add column if not exists start_date date;
alter table users add column if not exists entitlement_override numeric(5,1);
alter table users add column if not exists job_title text;
alter table users add column if not exists profile_note text;

alter table holiday_requests add column if not exists absence_type text not null default 'holiday';

alter table sickness_records add column if not exists self_certification boolean not null default false;
