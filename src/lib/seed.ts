import { hashPassword } from "./auth";
import { BANK_HOLIDAYS, SCOTLAND_BANK_HOLIDAYS } from "./bank-holidays";
import { countWorkingDays, type DayPortion } from "./calendar";
import { entitlementFromStartDate } from "./policy";

type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

const DEPARTMENTS = [
  { name: "Administration", maxOff: 1 },
  { name: "Route Managers", maxOff: 1 },
  { name: "Installers", maxOff: 1 },
  { name: "Sales", maxOff: 1 },
] as const;

const BRANCHES = [
  { name: "Birmingham", slug: "birmingham", managerName: "Andrew Sutherland" },
  { name: "Essex", slug: "essex", managerName: "Darren Brooks" },
  { name: "Southcoast", slug: "southcoast", managerName: "Darren Fleming & Nick Short" },
  { name: "Scotland", slug: "scotland", managerName: "Robert Shaw" },
  { name: "Liverpool", slug: "liverpool", managerName: "Neil Roberts" },
  { name: "Carlisle", slug: "carlisle", managerName: "Mark Wallace" },
  { name: "Newmarket", slug: "newmarket", managerName: "Michael O'Donoghue" },
  { name: "Brasswell", slug: "brasswell", managerName: "Operations Manager" },
] as const;

type SeedUser = {
  name: string;
  email: string;
  password: string;
  role: "staff" | "manager" | "admin" | "super_admin";
  department: (typeof DEPARTMENTS)[number]["name"];
  startDate: string;
  jobTitle?: string;
  profileNote?: string;
};

const USERS: SeedUser[] = [
  {
    name: "Andrew Sutherland",
    email: "andrew.sutherland@aquaid.test",
    password: "AquAidManager1",
    role: "manager",
    department: "Administration",
    startDate: "2011-08-10",
  },
  {
    name: "Tracey Smith",
    email: "tracey.smith@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Administration",
    startDate: "2009-08-04",
  },
  {
    name: "Joanne Thornton-Cartwright",
    email: "joanne.thornton-cartwright@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Administration",
    startDate: "2015-06-01",
  },
  {
    name: "Lesley Ruston",
    email: "lesley.ruston@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Administration",
    startDate: "2024-04-16",
  },
  {
    name: "Grace Seeney",
    email: "grace.seeney@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Administration",
    startDate: "2026-10-01",
    profileNote: "Trial / confirm start date",
  },
  {
    name: "Daniel Walker",
    email: "daniel.walker@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Route Managers",
    startDate: "2018-10-01",
  },
  {
    name: "Marc Newman",
    email: "marc.newman@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Route Managers",
    startDate: "2019-03-01",
  },
  {
    name: "Kiran Singh-Sadler",
    email: "kiran.singh-sadler@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Route Managers",
    startDate: "2026-08-03",
  },
  {
    name: "Liam Hamer",
    email: "liam.hamer@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Route Managers",
    startDate: "2026-10-01",
  },
  {
    name: "Peter Dinger",
    email: "peter.dinger@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Installers",
    startDate: "2004-10-06",
    jobTitle: "Warehouse",
  },
  {
    name: "Mick Cox",
    email: "mick.cox@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Installers",
    startDate: "2018-08-01",
  },
  {
    name: "Keith Bamford",
    email: "keith.bamford@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Installers",
    startDate: "2022-12-01",
  },
  {
    name: "Aidan Hodgson",
    email: "aidan.hodgson@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Installers",
    startDate: "2026-09-01",
    profileNote: "Confirm original start date",
  },
  {
    name: "Joseph Farnell",
    email: "joseph.farnell@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Sales",
    startDate: "2004-08-21",
  },
  {
    name: "Eve Palmer",
    email: "eve.palmer@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Sales",
    startDate: "2026-02-02",
  },
];

const LIVERPOOL_USERS: SeedUser[] = [
  {
    name: "Neil Roberts",
    email: "neil.roberts@aquaidwatercoolers.co.uk",
    password: "AquAidStaff1",
    role: "manager",
    department: "Administration",
    startDate: "2021-12-13",
  },
  {
    name: "Annette Parr",
    email: "annette.parr@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Administration",
    startDate: "2008-08-20",
  },
  {
    name: "Julie Rennison",
    email: "julie.rennison@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Administration",
    startDate: "2011-10-03",
  },
  {
    name: "Tony Rennison",
    email: "tony.rennison@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Administration",
    startDate: "2013-01-28",
  },
  {
    name: "Paul Hill",
    email: "paul.hill@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Installers",
    startDate: "2010-08-16",
  },
  {
    name: "Paula Cornett",
    email: "paula.cornett@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Installers",
    startDate: "2022-01-04",
  },
  {
    name: "Cristian Tanasa",
    email: "cristian.tanasa@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Installers",
    startDate: "2022-04-22",
  },
  {
    name: "James Kirkham",
    email: "james.kirkham@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Installers",
    startDate: "2026-07-31",
  },
  {
    name: "Jon Stokes",
    email: "jon.stokes@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Route Managers",
    startDate: "2015-03-17",
  },
  {
    name: "Philip Buchanan",
    email: "philip.buchanan@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Route Managers",
    startDate: "2023-03-25",
  },
  {
    name: "Paul Robinson",
    email: "paul.robinson@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Route Managers",
    startDate: "2025-03-24",
  },
  {
    name: "Stephen Gandy",
    email: "stephen.gandy@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Route Managers",
    startDate: "2025-09-01",
  },
  {
    name: "Adam Draper",
    email: "adam.draper@aquaid.test",
    password: "AquAidStaff1",
    role: "staff",
    department: "Sales",
    startDate: "2016-10-03",
  },
];

async function userExists(query: Query, email: string): Promise<boolean> {
  const rows = await query<{ id: number }>("select id from users where lower(email) = lower($1) limit 1", [email]);
  return Boolean(rows[0]);
}

async function insertSeedUsers(
  query: Query,
  branchId: number,
  users: SeedUser[],
): Promise<Map<string, number>> {
  const departmentIds = new Map<string, number>();
  for (const department of DEPARTMENTS) {
    const rows = await query<{ id: number }>(
      `select id from departments where branch_id = $1 and name = $2`,
      [branchId, department.name],
    );
    departmentIds.set(department.name, rows[0].id);
  }

  const userIds = new Map<string, number>();
  for (const user of users) {
    const passwordHash = await hashPassword(user.password);
    const allowance = entitlementFromStartDate(user.startDate, 2027).allowance;
    const rows = await query<{ id: number }>(
      `insert into users (
         branch_id, department_id, email, password_hash, name, role, annual_entitlement,
         start_date, job_title, profile_note, must_change_password, active
       ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, false, true)
       on conflict (email) do nothing
       returning id`,
      [
        branchId,
        departmentIds.get(user.department),
        user.email,
        passwordHash,
        user.name,
        user.role,
        allowance,
        user.startDate,
        user.jobTitle ?? null,
        user.profileNote ?? null,
      ],
    );
    if (rows[0]) userIds.set(user.email, rows[0].id);
  }
  return userIds;
}

export async function seedIfEmpty(query: Query): Promise<void> {
  for (const holiday of [...BANK_HOLIDAYS, ...SCOTLAND_BANK_HOLIDAYS]) {
    await query(
      `insert into bank_holidays (holiday_date, name, region)
       values ($1, $2, $3)
       on conflict (holiday_date) do nothing`,
      [holiday.date, holiday.name, holiday.region ?? "england-wales"],
    );
  }

  const branchIds = new Map<string, number>();
  for (const branch of BRANCHES) {
    const rows = await query<{ id: number }>(
      `insert into branches (name, slug, manager_name) values ($1, $2, $3)
       on conflict (slug) do update set name = excluded.name, manager_name = excluded.manager_name
       returning id`,
      [branch.name, branch.slug, branch.managerName],
    );
    branchIds.set(branch.slug, rows[0].id);
    for (const department of DEPARTMENTS) {
      await query(
        `insert into departments (branch_id, name, max_off_at_once)
         values ($1, $2, $3)
         on conflict (branch_id, name) do nothing`,
        [rows[0].id, department.name, department.maxOff],
      );
    }
  }

  const birminghamMissing = !(await userExists(query, "andrew.sutherland@aquaid.test"));
  const headOfficeMissing = !(await userExists(query, "mikeo@aquaidwatercoolers.co.uk"));
  const liverpoolMissing = !(await userExists(query, "neil.roberts@aquaidwatercoolers.co.uk"));

  const branchId = branchIds.get("birmingham")!;
  const userIds = birminghamMissing ? await insertSeedUsers(query, branchId, USERS) : new Map<string, number>();

  if (liverpoolMissing) {
    await insertSeedUsers(query, branchIds.get("liverpool")!, LIVERPOOL_USERS);
  }

  if (headOfficeMissing) {
    const headOfficeBranchId = branchIds.get("newmarket")!;
    const headOfficeDept = await query<{ id: number }>(
      `select id from departments where branch_id = $1 and name = 'Administration'`,
      [headOfficeBranchId],
    );
    const headOfficePassword = await hashPassword("AquAidAdmin1");
    const headOfficeAllowance = entitlementFromStartDate("2004-01-01", 2027).allowance;
    await query(
      `insert into users (
         branch_id, department_id, email, password_hash, name, role, annual_entitlement,
         start_date, job_title, profile_note, must_change_password, active
       ) values ($1, $2, $3, $4, $5, 'super_admin', $6, $7, $8, $9, false, true)
       on conflict (email) do nothing`,
      [
        headOfficeBranchId,
        headOfficeDept[0].id,
        "mikeo@aquaidwatercoolers.co.uk",
        headOfficePassword,
        "Michael O'Donoghue",
        headOfficeAllowance,
        "2004-01-01",
        "Head Office",
        "Sees every AquAid branch.",
      ],
    );
  }

  if (!birminghamMissing) return;

  const managerId = userIds.get("andrew.sutherland@aquaid.test")!;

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
      email: "daniel.walker@aquaid.test",
      start: "2027-01-11",
      end: "2027-01-15",
      portion: "full",
      status: "approved",
      note: "Family visit",
      reviewNote: "Approved before Marc's overlapping request.",
    },
    {
      email: "marc.newman@aquaid.test",
      start: "2027-01-12",
      end: "2027-01-14",
      portion: "full",
      status: "pending",
      note: "Long weekend — please review Route Managers cover.",
    },
    {
      email: "eve.palmer@aquaid.test",
      start: "2027-07-05",
      end: "2027-07-12",
      portion: "full",
      status: "pending",
      note: "Summer week — 6 working days in July.",
    },
  ];

  for (const holiday of holidays) {
    const workingDays = countWorkingDays(holiday.start, holiday.end, holiday.portion);
    const reviewed = holiday.status !== "pending";
    await query(
      `insert into holiday_requests
        (user_id, start_date, end_date, portion, absence_type, leave_type_id, note, status, working_days, reviewed_by, review_note, reviewed_at)
       values ($1, $2, $3, $4, 'holiday', (select id from leave_types where name = 'Annual leave' limit 1), $5, $6, $7, $8, $9, $10)`,
      [
        userIds.get(holiday.email),
        holiday.start,
        holiday.end,
        holiday.portion,
        holiday.note,
        holiday.status,
        workingDays,
        reviewed ? managerId : null,
        holiday.reviewNote ?? null,
        reviewed ? new Date().toISOString() : null,
      ],
    );
  }

}

export const PILOT_ACCOUNTS = {
  admin: { email: "mikeo@aquaidwatercoolers.co.uk", password: "AquAidAdmin1", name: "Michael O'Donoghue" },
  manager: { email: "andrew.sutherland@aquaid.test", password: "AquAidManager1", name: "Andrew Sutherland" },
  liverpoolManager: {
    email: "neil.roberts@aquaidwatercoolers.co.uk",
    password: "AquAidStaff1",
    name: "Neil Roberts",
  },
  staff: { email: "marc.newman@aquaid.test", password: "AquAidStaff1", name: "Marc Newman" },
};
