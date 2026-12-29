const base = process.env.APP_URL?.trim() || "http://127.0.0.1:3000";

const accounts = {
  superAdmin: { email: "mikeo@aquaidwatercoolers.co.uk", password: "AquAidAdmin1" },
  birminghamManager: { email: "andrew.sutherland@aquaid.test", password: "AquAidManager1" },
  liverpoolManager: { email: "neil.roberts@aquaidwatercoolers.co.uk", password: "AquAidStaff1" },
  birminghamStaff: { email: "marc.newman@aquaid.test", password: "AquAidStaff1" },
};

const BIRMINGHAM_STAFF = [
  "Andrew Sutherland",
  "Tracey Smith",
  "Joanne Thornton-Cartwright",
  "Lesley Ruston",
  "Grace Seeney",
  "Daniel Walker",
  "Marc Newman",
  "Kiran Singh-Sadler",
  "Liam Hamer",
  "Peter Dinger",
  "Mick Cox",
  "Keith Bamford",
  "Aidan Hodgson",
  "Joseph Farnell",
  "Eve Palmer",
];

const LIVERPOOL_STAFF = [
  "Neil Roberts",
  "Annette Parr",
  "Julie Rennison",
  "Tony Rennison",
  "Paul Hill",
  "Paula Cornett",
  "Cristian Tanasa",
  "James Kirkham",
  "Jon Stokes",
  "Philip Buchanan",
  "Paul Robinson",
  "Stephen Gandy",
  "Adam Draper",
];

function cookieHeader(jar) {
  return [...jar.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
}

function storeCookies(jar, response) {
  const raw = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  for (const entry of raw) {
    const [pair] = entry.split(";");
    const eq = pair.indexOf("=");
    if (eq > 0) jar.set(pair.slice(0, eq), pair.slice(eq + 1));
  }
}

async function request(jar, path, init = {}) {
  const response = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      cookie: cookieHeader(jar),
      ...(init.headers ?? {}),
    },
  });
  storeCookies(jar, response);
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  return { status: response.status, data, text };
}

async function login(account) {
  const jar = new Map();
  const result = await request(jar, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify(account),
  });
  if (result.status !== 200) {
    throw new Error(`Login failed for ${account.email}: ${result.status} ${result.text}`);
  }
  return jar;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function namesOf(rows, key = "name") {
  return (rows ?? []).map((row) => row[key] ?? row.userName ?? row.name).filter(Boolean);
}

function containsEssex(payload) {
  const blob = JSON.stringify(payload).toLowerCase();
  return blob.includes("essex isolation") || blob.includes("essex.isolation@aquaid.test");
}

function containsAnyName(payload, names) {
  const blob = JSON.stringify(payload);
  return names.filter((name) => blob.includes(name));
}

function activeNames(staff) {
  return (staff ?? []).filter((person) => person.active !== false).map((person) => person.name);
}

function assertExactStaff(actualNames, expectedNames, label) {
  const actual = [...actualNames].sort();
  const expected = [...expectedNames].sort();
  assert(actual.length === expected.length, `${label} expected ${expected.length} staff, got ${actual.length}: ${actual.join(", ")}`);
  for (const name of expected) {
    assert(actual.includes(name), `${label} is missing ${name}`);
  }
}

function assertNo2026(payload, label) {
  const blob = JSON.stringify(payload);
  assert(!/"startDate":"2026-/.test(blob) && !/"endDate":"2026-/.test(blob) && !/"start_date":"2026-/.test(blob), `${label} still contains 2026 dates`);
}

async function main() {
  const health = await fetch(`${base}/login`).catch((error) => {
    throw new Error(`App is not reachable at ${base}: ${error.message}`);
  });
  assert(health.ok, `Login page returned ${health.status}`);

  const superJar = await login(accounts.superAdmin);
  const managerJar = await login(accounts.birminghamManager);
  const liverpoolJar = await login(accounts.liverpoolManager);
  const staffJar = await login(accounts.birminghamStaff);

  const liverpoolMe = await request(liverpoolJar, "/api/me");
  assert(liverpoolMe.status === 200, "Neil Roberts should sign in");
  assert(liverpoolMe.data.user?.mustChangePassword !== true, "Neil Roberts should not be blocked by a forced password change");
  assert(liverpoolMe.data.user?.branchName === "Liverpool", "Neil Roberts should belong to Liverpool");

  const liverpoolStaff = await request(liverpoolJar, "/api/staff?year=2027");
  assert(liverpoolStaff.status === 200, "Liverpool manager staff list failed");
  assertExactStaff(activeNames(liverpoolStaff.data.staff), LIVERPOOL_STAFF, "Neil Roberts");
  assert(containsAnyName(liverpoolStaff.data, BIRMINGHAM_STAFF).length === 0, "Neil Roberts saw Birmingham staff");

  const birminghamStaffList = await request(managerJar, "/api/staff?year=2027");
  assert(birminghamStaffList.status === 200, "Birmingham manager staff list failed");
  assertExactStaff(activeNames(birminghamStaffList.data.staff), BIRMINGHAM_STAFF, "Andrew Sutherland");
  assert(containsAnyName(birminghamStaffList.data, LIVERPOOL_STAFF).length === 0, "Andrew Sutherland saw Liverpool staff");

  const liverpoolSeesBrum = await request(liverpoolJar, "/api/users");
  assert(containsAnyName(liverpoolSeesBrum.data, BIRMINGHAM_STAFF).length === 0, "Neil Roberts users list leaked Birmingham");
  const brumSeesLiverpool = await request(managerJar, "/api/users");
  assert(containsAnyName(brumSeesLiverpool.data, LIVERPOOL_STAFF).length === 0, "Andrew Sutherland users list leaked Liverpool");

  const branches = await request(superJar, "/api/branches");
  assert(branches.status === 200, "Head Office should list branches");
  const essex = (branches.data.branches ?? []).find((branch) => branch.slug === "essex");
  const birmingham = (branches.data.branches ?? []).find((branch) => branch.slug === "birmingham");
  assert(essex && birmingham, "Birmingham and Essex branches must exist");

  const essexDepartments = await request(superJar, `/api/departments?branchId=${essex.id}`);
  const essexDept = (essexDepartments.data.departments ?? []).find((department) => department.branchId === essex.id);
  assert(essexDept, "Essex needs a department for the temporary test user");

  await request(superJar, "/api/branch-scope", {
    method: "POST",
    body: JSON.stringify({ branchId: "all" }),
  });
  const existingStaff = await request(superJar, "/api/staff");
  let essexUser = (existingStaff.data.staff ?? []).find((person) => person.email === "essex.isolation@aquaid.test");
  if (essexUser) {
    const reset = await request(superJar, `/api/staff/${essexUser.id}/reset-password`, { method: "POST" });
    assert(reset.status === 200, `Could not reset leftover Essex user: ${reset.status} ${reset.text}`);
    const essexJarLogin = await login({
      email: "essex.isolation@aquaid.test",
      password: reset.data.temporaryPassword,
    });
    const essexPassword = await request(essexJarLogin, "/api/auth/password", {
      method: "POST",
      body: JSON.stringify({
        currentPassword: reset.data.temporaryPassword,
        newPassword: "AquAidEssex2",
        confirmPassword: "AquAidEssex2",
      }),
    });
    assert(essexPassword.status === 200, `Essex password change failed: ${essexPassword.status} ${essexPassword.text}`);
    await request(superJar, `/api/staff/${essexUser.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        name: "Essex Isolation Tester",
        email: "essex.isolation@aquaid.test",
        role: "staff",
        branchId: essex.id,
        departmentId: essexDept.id,
        active: true,
      }),
    });
  } else {
    const created = await request(superJar, "/api/staff", {
      method: "POST",
      body: JSON.stringify({
        name: "Essex Isolation Tester",
        email: "essex.isolation@aquaid.test",
        password: "AquAidEssex1",
        role: "staff",
        branchId: essex.id,
        departmentId: essexDept.id,
        startDate: "2024-01-01",
      }),
    });
    assert(created.status === 201, `Could not create temporary Essex user: ${created.status} ${created.text}`);
    essexUser = created.data.staff;
  }
  assert(essexUser?.id, "Temporary Essex user id missing");

  const essexJar = await login({ email: "essex.isolation@aquaid.test", password: "AquAidEssex2" }).catch(async () =>
    login({ email: "essex.isolation@aquaid.test", password: "AquAidEssex1" }),
  );
  const essexMe = await request(essexJar, "/api/me");
  if (essexMe.data.user?.mustChangePassword) {
    const essexPassword = await request(essexJar, "/api/auth/password", {
      method: "POST",
      body: JSON.stringify({
        currentPassword: "AquAidEssex1",
        newPassword: "AquAidEssex2",
        confirmPassword: "AquAidEssex2",
      }),
    });
    assert(essexPassword.status === 200, `Essex password change failed: ${essexPassword.status} ${essexPassword.text}`);
  }
  const existingHolidays = await request(essexJar, "/api/holidays?year=2027");
  let essexHolidayId = (existingHolidays.data.requests ?? []).find(
    (requestRow) => requestRow.note === "Essex isolation holiday" && requestRow.status === "pending",
  )?.id;
  if (!essexHolidayId) {
    const essexHoliday = await request(essexJar, "/api/holidays", {
      method: "POST",
      body: JSON.stringify({
        startDate: "2027-03-22",
        endDate: "2027-03-22",
        portion: "full",
        absenceType: "holiday",
        note: "Essex isolation holiday",
      }),
    });
    assert(essexHoliday.status === 201, `Essex holiday create failed: ${essexHoliday.status} ${essexHoliday.text}`);
    essexHolidayId = essexHoliday.data.request?.id;
  }

  const essexSickness = await request(superJar, "/api/sickness", {
    method: "POST",
    body: JSON.stringify({
      userId: essexUser.id,
      startDate: "2027-12-20",
      endDate: "2027-12-21",
      ongoing: false,
      portion: "full",
      category: "Cold / Flu",
      notes: "Essex isolation sickness",
      fitNote: false,
      selfCertification: true,
      returnToWork: false,
    }),
  });
  assert(essexSickness.status === 201, `Essex sickness create failed: ${essexSickness.status} ${essexSickness.text}`);
  const essexSicknessId = essexSickness.data.record?.id;

  const staffReads = [
    "/api/me",
    "/api/holidays?year=2027",
    "/api/calendar?year=2027",
    "/api/team-calendar?year=2027",
    "/api/sickness?year=2027",
    "/api/dashboard?year=2027",
    "/api/requests?year=2027",
    `/api/calendar?year=2027&departmentId=${essexDept.id}`,
    `/api/team-calendar?year=2027&branchId=${essex.id}`,
    `/api/sickness?year=2027&branch_id=${essex.id}`,
  ];
  for (const path of staffReads) {
    const result = await request(staffJar, path);
    if (path.includes(`departmentId=${essexDept.id}`)) {
      assert(result.status === 403, `Birmingham staff ${path} should be 403, got ${result.status}`);
      continue;
    }
    assert(result.status === 200, `Birmingham staff ${path} failed: ${result.status} ${result.text}`);
    assert(!containsEssex(result.data), `Birmingham staff saw Essex data on ${path}`);
  }

  const staffSicknessPost = await request(staffJar, "/api/sickness", {
    method: "POST",
    body: JSON.stringify({
      userId: essexUser.id,
      startDate: "2027-12-22",
      ongoing: true,
      portion: "full",
      category: "Other",
    }),
  });
  assert(staffSicknessPost.status === 403, `Staff sickness logging should be 403, got ${staffSicknessPost.status}`);

  const managerReads = [
    "/api/users",
    "/api/team",
    "/api/staff",
    "/api/holidays?year=2027&scope=team",
    "/api/requests?year=2027&scope=team",
    "/api/approvals",
    "/api/calendar?year=2027",
    "/api/team-calendar?year=2027",
    "/api/sickness?year=2027",
    "/api/dashboard?year=2027",
    "/api/departments",
    `/api/staff?branchId=${essex.id}`,
    `/api/users?branch_id=${essex.id}`,
    `/api/approvals?branchId=${essex.id}`,
    `/api/sickness?year=2027&branchId=${essex.id}`,
    `/api/dashboard?year=2027&branch_id=${essex.id}`,
  ];
  for (const path of managerReads) {
    const result = await request(managerJar, path);
    assert(result.status === 200, `Birmingham manager ${path} failed: ${result.status} ${result.text}`);
    assert(!containsEssex(result.data), `Birmingham manager saw Essex data on ${path}`);
    const staffNames = namesOf(result.data.staff);
    assert(!staffNames.includes("Essex Isolation Tester"), `Birmingham manager staff list leaked Essex on ${path}`);
  }

  const managerEssexDept = await request(managerJar, `/api/calendar?year=2027&departmentId=${essexDept.id}`);
  assert(managerEssexDept.status === 403, `Birmingham manager Essex department calendar should be 403, got ${managerEssexDept.status}`);

  const managerTeamEssexDept = await request(managerJar, `/api/team-calendar?year=2027&departmentId=${essexDept.id}`);
  assert(
    managerTeamEssexDept.status === 403,
    `Birmingham manager Essex team calendar should be 403, got ${managerTeamEssexDept.status}`,
  );

  const birminghamStaffMember = (birminghamStaffList.data.staff ?? []).find((person) => person.name === "Marc Newman");
  const liverpoolStaffMember = (liverpoolStaff.data.staff ?? []).find((person) => person.name === "Annette Parr");
  assert(birminghamStaffMember?.id, "Marc Newman id missing for isolation writes");
  assert(liverpoolStaffMember?.id, "Annette Parr id missing for isolation writes");

  const crossWrites = [
    request(managerJar, `/api/approvals/${essexHolidayId}`, {
      method: "POST",
      body: JSON.stringify({ decision: "approved", note: "cross-branch" }),
    }),
    request(managerJar, "/api/holidays", {
      method: "POST",
      body: JSON.stringify({
        userId: essexUser.id,
        startDate: "2027-06-14",
        endDate: "2027-06-14",
        portion: "full",
        note: "cross-branch manager leave",
      }),
    }),
    request(liverpoolJar, "/api/holidays", {
      method: "POST",
      body: JSON.stringify({
        userId: birminghamStaffMember.id,
        startDate: "2027-06-15",
        endDate: "2027-06-15",
        portion: "full",
        note: "Liverpool manager adding Birmingham leave",
      }),
    }),
    request(managerJar, "/api/holidays", {
      method: "POST",
      body: JSON.stringify({
        userId: liverpoolStaffMember.id,
        startDate: "2027-06-16",
        endDate: "2027-06-16",
        portion: "full",
        note: "Birmingham manager adding Liverpool leave",
      }),
    }),
    request(liverpoolJar, "/api/sickness", {
      method: "POST",
      body: JSON.stringify({
        userId: birminghamStaffMember.id,
        startDate: "2027-06-17",
        endDate: "2027-06-17",
        ongoing: false,
        portion: "full",
        category: "Other",
      }),
    }),
    request(managerJar, `/api/approvals/${essexHolidayId}`),
    request(managerJar, "/api/sickness", {
      method: "POST",
      body: JSON.stringify({
        userId: essexUser.id,
        startDate: "2027-12-22",
        endDate: "2027-12-22",
        ongoing: false,
        portion: "full",
        category: "Other",
      }),
    }),
    request(managerJar, `/api/sickness/${essexSicknessId}`, {
      method: "PATCH",
      body: JSON.stringify({ notes: "cross-branch edit" }),
    }),
    request(managerJar, `/api/sickness/${essexSicknessId}`, { method: "DELETE" }),
    request(managerJar, `/api/staff/${essexUser.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        name: "Essex Isolation Tester",
        email: "essex.isolation@aquaid.test",
        role: "staff",
        departmentId: essexDept.id,
        active: true,
      }),
    }),
    request(managerJar, `/api/staff/${essexUser.id}/reset-password`, { method: "POST" }),
  ];
  const writeResults = await Promise.all(crossWrites);
  for (const result of writeResults) {
    assert(result.status === 403, `Cross-branch write should be 403, got ${result.status} ${result.text}`);
  }

  const birminghamStaffSickness = await request(staffJar, "/api/sickness?year=2027");
  assert(birminghamStaffSickness.status === 200, "Staff sickness read failed");
  const colleague = (birminghamStaffSickness.data.records ?? []).filter((record) => record.userName !== "Marc Newman");
  assert(colleague.length === 0, "Staff must not see colleagues' sickness");

  await request(superJar, "/api/branch-scope", {
    method: "POST",
    body: JSON.stringify({ branchId: essex.id }),
  });
  const superEssexStaff = await request(superJar, "/api/staff");
  assert(superEssexStaff.status === 200, "Head Office Essex staff list failed");
  assert(
    namesOf(superEssexStaff.data.staff).includes("Essex Isolation Tester"),
    "Head Office should see the temporary Essex user when filtered to Essex",
  );
  assert(
    !namesOf(superEssexStaff.data.staff).includes("Andrew Sutherland"),
    "Head Office Essex filter should hide Birmingham staff",
  );

  const superEssexHolidays = await request(superJar, "/api/team-calendar?year=2027");
  assert(containsEssex(superEssexHolidays.data), "Head Office Essex filter should show the Essex holiday");

  await request(superJar, "/api/branch-scope", {
    method: "POST",
    body: JSON.stringify({ branchId: birmingham.id }),
  });
  const superBrumStaff = await request(superJar, "/api/staff");
  assert(
    namesOf(superBrumStaff.data.staff).includes("Andrew Sutherland"),
    "Head Office Birmingham filter should show Birmingham staff",
  );
  assert(
    !namesOf(superBrumStaff.data.staff).includes("Essex Isolation Tester"),
    "Head Office Birmingham filter should hide Essex staff",
  );

  await request(superJar, "/api/branch-scope", {
    method: "POST",
    body: JSON.stringify({ branchId: "all" }),
  });
  const superAllStaff = await request(superJar, "/api/staff");
  const allNames = namesOf(superAllStaff.data.staff);
  assert(allNames.includes("Andrew Sutherland"), "Head Office all-branches view should include Birmingham");
  assert(allNames.includes("Neil Roberts"), "Head Office all-branches view should include Liverpool");
  assert(allNames.includes("Essex Isolation Tester"), "Head Office all-branches view should include Essex");
  for (const name of BIRMINGHAM_STAFF) {
    assert(allNames.includes(name), `Head Office all-branches view should include Birmingham staff ${name}`);
  }
  for (const name of LIVERPOOL_STAFF) {
    assert(allNames.includes(name), `Head Office all-branches view should include Liverpool staff ${name}`);
  }

  const superSickness = await request(superJar, "/api/sickness");
  assert(superSickness.status === 200, "Head Office sickness list failed");
  assertNo2026(superSickness.data, "Head Office sickness");
  const superHolidays2027 = await request(superJar, "/api/holidays?year=2027&scope=team");
  assert(superHolidays2027.status === 200, "Head Office holiday list failed");
  assertNo2026(superHolidays2027.data, "Head Office 2027 holidays");
  const leftover2026Holidays = await request(superJar, "/api/team-calendar?year=2026");
  assert(leftover2026Holidays.status === 200, "Year fallback calendar failed");
  assertNo2026(leftover2026Holidays.data, "Calendar year fallback");

  const superApprove = await request(superJar, `/api/approvals/${essexHolidayId}`, {
    method: "POST",
    body: JSON.stringify({ decision: "declined", note: "Isolation test cleanup" }),
  });
  assert(superApprove.status === 200, `Head Office should be able to review Essex holiday, got ${superApprove.status}`);

  await request(superJar, `/api/sickness/${essexSicknessId}`, { method: "DELETE" });
  await request(superJar, `/api/staff/${essexUser.id}`, {
    method: "PATCH",
    body: JSON.stringify({
      name: "Essex Isolation Tester",
      email: "essex.isolation@aquaid.test",
      role: "staff",
      branchId: essex.id,
      departmentId: essexDept.id,
      active: false,
    }),
  });

  console.log("verify-branch-isolation: all checks passed");
}

main().catch((error) => {
  console.error(`verify-branch-isolation: ${error.message}`);
  process.exit(1);
});
