# AquAid Holidays

Web app for every AquAid branch, using Attendance, Holidays & Absence Policy V2.1 (Dec 2026). Staff and branch managers only see their own branch. Head Office can view and manage every branch.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Test accounts

| Role | Email | Password |
| --- | --- | --- |
| Head Office super-admin | mikeo@aquaidwatercoolers.co.uk | AquAidAdmin1 |
| Birmingham manager | andrew.sutherland@aquaid.test | AquAidManager1 |
| Liverpool manager | neil.roberts@aquaidwatercoolers.co.uk | AquAidStaff1 |
| Birmingham staff | marc.newman@aquaid.test | AquAidStaff1 |

Other seeded Birmingham and Liverpool staff use `AquAidStaff1`. The holiday year starts on 2027.

## Branch isolation

- Birmingham, Essex, Southcoast, Scotland, Liverpool, Carlisle, Newmarket, and Brasswell share one app.
- Staff and branch managers only see people, holidays, calendars, and sickness for their own `branch_id`.
- Cross-branch reads and writes from a branch user return no other-branch records, and writes return HTTP 403.
- Head Office (`super_admin`) can switch between All branches and any individual branch.
- Sickness stays manager-only. Staff cannot log sickness and cannot see colleagues' sickness, even in their own branch.
- Managers can add approved leave and sickness for employees in their own branch, and can edit or delete those entries. Head Office can do the same for the selected branch.

## Leave and sickness types

- Leave types are global. Annual leave is the default and is the type that reduces holiday allowance. Other seeded types such as maternity, unpaid leave, and jury service are tracked separately.
- Staff pick a leave type when requesting leave. Managers pick one when entering leave for an employee.
- Sickness types are global. Managers can add types and deactivate unused ones. Duplicate names are blocked.
- Managers and Head Office can add leave types and choose whether a new type counts against allowance.

## Holiday request emails

When a staff member submits a holiday request, the app emails every active `manager` on that branch. Configure either:

- `RESEND_API_KEY` and optional `EMAIL_FROM` (default `AquAid Holidays <onboarding@resend.dev>`)
- or `SMTP_HOST`, `SMTP_PORT` (default 587), `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM`

Set `APP_URL` for the review link in the email. If neither mail provider is configured, the request still saves and the server logs a short skip message.

## Policy V2.1

- Holiday year: 1 January to 31 December. No carry-over and no payment in lieu.
- Allowance from start date: under 3 years 22 days, 3+ years 23, 5+ years 24, 10+ years 25. If the higher tier is reached during the holiday year, that year uses the higher allowance.
- Default department cover: one person off at a time.
- Holiday requests: 28 days' notice warning. Appointment / Personal Day: 7 days' notice warning. Warnings do not block submission or approval.
- July holiday cap: 5 days.
- Sickness is manager-only and never deducted from holiday allowance. Fit Note required after more than 7 calendar days.

## Departments

Administration, Route Managers, Installers, Sales. Each starts with max off 1 and can be edited by managers.

The seeded pending Route Managers request from Marc Newman overlaps Daniel Walker's approved leave, so the clash warning is visible when Andrew Sutherland opens Approvals.

## Isolation checks

```bash
npm run build
npm run start
npm run test:isolation
```
