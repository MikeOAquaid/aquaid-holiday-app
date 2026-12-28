# AquAid Birmingham · Staff Holiday & Sickness

Pilot web app for AquAid Birmingham. Staff request holidays, managers approve them with department clash checks, and managers record sickness.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Pilot test accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | helen.cartwright@aquaid.test | AquAidAdmin1 |
| Manager | james.cole@aquaid.test | AquAidManager1 |
| Staff | olivia.grant@aquaid.test | AquAidStaff1 |

Other seeded staff use `AquAidStaff1`.

## Departments

Administration (max off 1), Route Managers (max off 2), Installers (max off 1), Sales (max off 1). Managers can add, edit, or delete departments later.

The seeded pending Route Managers request from Olivia Grant overlaps approved Route Managers leave, so the clash warning is visible on first manager login.

## Holiday year

January to December, with 2026 and 2027 supported. Working days are Monday–Friday excluding England & Wales bank holidays.
