# AquAid Birmingham · Staff Holiday & Sickness

Pilot web app for AquAid Birmingham, using Attendance, Holidays & Absence Policy V2.1 (Dec 2026).

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Pilot test accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | michael.odonoghue@aquaid.test | AquAidAdmin1 |
| Manager | andrew.sutherland@aquaid.test | AquAidManager1 |
| Staff | marc.newman@aquaid.test | AquAidStaff1 |

Other seeded Birmingham staff use `AquAidStaff1`.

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
