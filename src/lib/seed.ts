import { hashPassword } from "./auth";
import { BANK_HOLIDAYS } from "./bank-holidays";
import { countWorkingDays, type DayPortion } from "./calendar";

type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

const DEPARTMENTS = [
  { name: "Administration", maxOff: 1 },
  { name: "Route Managers", maxOff: 2 },
  { name: "Installers", maxOff: 1 },
  { name: "Sales", maxOff: 1 },
] as const;

type SeedUser = {
  name: string;
  email: string;
  password: string;
  role: "staff" | "manager" | "admin";
  department: (typeof DEPARTMENTS)[number]["name"];
  entitlement: number;
};

const USERS: SeedUser[] = [
  {
    name: "Helen Cartwright",
    email: "helen.cartwright@aquaid.test",
    password: "AquAidAdmin1",
    role: "admin",
    department: "Administration",
    entitlement: 28,
  },
  {
    name: "James Cole",
    email: "james.cole@aquaid.test",
    password: "AquAidManager1",
    role: "manager",
    department: "Administration",
    entitlement: 28,
  },
  {
    name: "Liam Harper",
    email: "liam.harper@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Route Managers",
    entitlement: 25,
  },
  {
    name: "Noah Bennett",
    email: "noah.bennett@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Route Managers",
    entitlement: 25,
  },
  {
    name: "Olivia Grant",
    email: "olivia.grant@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Route Managers",
    entitlement: 25,
  },
  {
    name: "Amelia Shaw",
    email: "amelia.shaw@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Installers",
    entitlement: 25,
  },
  {
    name: "Harry Quinn",
    email: "harry.quinn@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Installers",
    entitlement: 25,
  },
  {
    name: "Isla Morgan",
    email: "isla.morgan@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Sales",
    entitlement: 25,
  },
  {
    name: "Ethan Brooks",
    email: "ethan.brooks@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Sales",
    entitlement: 22,
  },
  {
    name: "Freya Walsh",
    email: "freya.walsh@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Administration",
    entitlement: 25,
  },
];

export async function seedIfEmpty(query: Query): Promise<void> {
  for (const holiday of BANK_HOLIDAYS) {
    await query(
      `insert into bank_holidays (holiday_date, name, region)
       values ($1, $2, 'england-wales')
       on conflict (holiday_date) do nothing`,
      [holiday.date, holiday.name],
    );
  }

  const existing = await query<{ count: string }>("select count(*)::text as count from users");
  if (Number(existing[0]?.count ?? 0) > 0) return;

  const branch = await query<{ id: number }>(
    `insert into branches (name, slug) values ('Birmingham', 'birmingham')
     on conflict (slug) do update set name = excluded.name
     returning id`,
  );
  const branchId = branch[0].id;

  const departmentIds = new Map<string, number>();
  for (const department of DEPARTMENTS) {
    const rows = await query<{ id: number }>(
      `insert into departments (branch_id, name, max_off_at_once)
       values ($1, $2, $3)
       on conflict (branch_id, name) do update set max_off_at_once = excluded.max_off_at_once
       returning id`,
      [branchId, department.name, department.maxOff],
    );
    departmentIds.set(department.name, rows[0].id);
  }

  const userIds = new Map<string, number>();
  for (const user of USERS) {
    const passwordHash = await hashPassword(user.password);
    const rows = await query<{ id: number }>(
      `insert into users (branch_id, department_id, email, password_hash, name, role, annual_entitlement, active)
       values ($1, $2, $3, $4, $5, $6, $7, true)
       returning id`,
      [
        branchId,
        departmentIds.get(user.department),
        user.email,
        passwordHash,
        user.name,
        user.role,
        user.entitlement,
      ],
    );
    userIds.set(user.email, rows[0].id);
  }

  const managerId = userIds.get("james.cole@aquaid.test")!;

  const holidays: Array<{
    email: string;
    start: string;
    end: string;
    portion: DayPortion;
    status: "pending" | "approved" | "declined";
    note: string;
    reviewNote?: string;
  }> = [
    {
      email: "liam.harper@aquaid.test",
      start: "2027-01-11",
      end: "2027-01-15",
      portion: "full",
      status: "approved",
      note: "Family visit",
      reviewNote: "Cover arranged with Noah.",
    },
    {
      email: "noah.bennett@aquaid.test",
      start: "2027-01-13",
      end: "2027-01-14",
      portion: "full",
      status: "approved",
      note: "Childcare",
    },
    {
      email: "olivia.grant@aquaid.test",
      start: "2027-01-12",
      end: "2027-01-14",
      portion: "full",
      status: "pending",
      note: "Long weekend with family — please review Route Managers cover.",
    },
    {
      email: "amelia.shaw@aquaid.test",
      start: "2026-07-13",
      end: "2026-07-17",
      portion: "full",
      status: "approved",
      note: "Summer week away",
    },
    {
      email: "harry.quinn@aquaid.test",
      start: "2026-08-24",
      end: "2026-08-28",
      portion: "full",
      status: "approved",
      note: "Booked before summer bank holiday",
    },
    {
      email: "isla.morgan@aquaid.test",
      start: "2027-02-08",
      end: "2027-02-10",
      portion: "full",
      status: "pending",
      note: "Wedding in Leeds",
    },
    {
      email: "ethan.brooks@aquaid.test",
      start: "2026-11-16",
      end: "2026-11-18",
      portion: "full",
      status: "approved",
      note: "Short break",
    },
    {
      email: "freya.walsh@aquaid.test",
      start: "2026-12-21",
      end: "2026-12-24",
      portion: "full",
      status: "approved",
      note: "Christmas leave",
    },
    {
      email: "james.cole@aquaid.test",
      start: "2027-03-22",
      end: "2027-03-25",
      portion: "full",
      status: "approved",
      note: "Before Easter weekend",
    },
    {
      email: "amelia.shaw@aquaid.test",
      start: "2027-01-20",
      end: "2027-01-20",
      portion: "am",
      status: "pending",
      note: "Morning appointment",
    },
    {
      email: "harry.quinn@aquaid.test",
      start: "2026-09-14",
      end: "2026-09-16",
      portion: "full",
      status: "declined",
      note: "Requested during install peak",
      reviewNote: "Installers already at the one-person limit that week.",
    },
  ];

  for (const holiday of holidays) {
    const workingDays = countWorkingDays(holiday.start, holiday.end, holiday.portion);
    const reviewed = holiday.status !== "pending";
    await query(
      `insert into holiday_requests
        (user_id, start_date, end_date, portion, note, status, working_days, reviewed_by, review_note, reviewed_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        userIds.get(holiday.email),
        holiday.start,
        holiday.end,
        holiday.portion,
        holiday.note,
        holiday.status,
        workingDays,
        reviewed ? managerId : null,
        holiday.reviewNote ?? (reviewed ? "Approved for pilot seed." : null),
        reviewed ? new Date().toISOString() : null,
      ],
    );
  }

  await query(
    `insert into sickness_records
      (user_id, start_date, end_date, ongoing, portion, category, notes, fit_note, return_to_work, created_by)
     values ($1, $2, $3, false, 'full', 'Cold/Flu', $4, false, true, $5)`,
    [
      userIds.get("harry.quinn@aquaid.test"),
      "2026-10-05",
      "2026-10-07",
      "Returned after three days. No fit note required.",
      managerId,
    ],
  );

  await query(
    `insert into sickness_records
      (user_id, start_date, end_date, ongoing, portion, category, notes, fit_note, return_to_work, created_by)
     values ($1, $2, null, true, 'full', 'Stomach/Bug', $3, true, false, $4)`,
    [
      userIds.get("ethan.brooks@aquaid.test"),
      "2026-12-22",
      "Ongoing absence. Fit note received; return-to-work meeting still to book.",
      managerId,
    ],
  );
}

export const PILOT_ACCOUNTS = {
  admin: { email: "helen.cartwright@aquaid.test", password: "AquAidAdmin1", name: "Helen Cartwright" },
  manager: { email: "james.cole@aquaid.test", password: "AquAidManager1", name: "James Cole" },
  staff: { email: "olivia.grant@aquaid.test", password: "AquAidStaff1", name: "Olivia Grant" },
};
