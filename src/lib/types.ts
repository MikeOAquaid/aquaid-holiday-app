export type Role = "staff" | "manager" | "admin" | "super_admin";
export type HolidayStatus = "pending" | "approved" | "declined" | "cancelled";
export type DayPortion = "full" | "am" | "pm";
export type AbsenceType = "holiday" | "appointment";
export type SicknessCategory = string;

export type SicknessType = {
  id: number;
  name: string;
  active: boolean;
};

export type LeaveType = {
  id: number;
  name: string;
  countsAgainstAllowance: boolean;
  active: boolean;
  isDefault: boolean;
};

export type LeaveTypeBreakdown = {
  leaveTypeId: number;
  name: string;
  days: number;
  countsAgainstAllowance: boolean;
};

export type Branch = {
  id: number;
  slug: string;
  name: string;
  managerName: string | null;
};

export type SessionUser = {
  id: number;
  branchId: number;
  branchName: string;
  branchManagerName: string | null;
  departmentId: number;
  departmentName: string;
  email: string;
  name: string;
  role: Role;
  annualEntitlement: number;
  startDate: string | null;
  entitlementOverride: number | null;
  jobTitle: string | null;
  profileNote: string | null;
  mustChangePassword: boolean;
  active: boolean;
  canViewAllBranches: boolean;
  viewBranchId: number | null;
  viewBranchName: string;
};

export type Allowance = {
  year: number;
  entitlement: number;
  approved: number;
  pending: number;
  remaining: number;
  otherLeaveDays: number;
  leaveByType: LeaveTypeBreakdown[];
  startDate: string | null;
  serviceTier: string;
  calculatedDays: number;
  overrideDays: number | null;
  policyNote: string;
};

export type PolicyWarnings = {
  notice: string | null;
  july: string | null;
  julyDays: number;
};

export type HolidayRequest = {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  departmentId: number;
  departmentName: string;
  branchId?: number;
  branchName?: string;
  startDate: string;
  endDate: string;
  portion: DayPortion;
  absenceType: AbsenceType;
  leaveTypeId: number;
  leaveTypeName: string;
  countsAgainstAllowance: boolean;
  note: string | null;
  status: HolidayStatus;
  workingDays: number;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export type ClashPerson = {
  userId: number;
  name: string;
  status: "approved" | "pending";
  startDate: string;
  endDate: string;
  portion: DayPortion;
};

export type ClashDay = {
  date: string;
  peopleOff: number;
  maxOff: number;
  exceedsLimit: boolean;
  people: ClashPerson[];
};

export type ClashReport = {
  departmentId: number;
  departmentName: string;
  maxOffAtOnce: number;
  hasOverlap: boolean;
  wouldExceedLimit: boolean;
  overlappingPeople: ClashPerson[];
  days: ClashDay[];
};

export type SicknessRecord = {
  id: number;
  userId: number;
  userName: string;
  departmentName: string;
  branchId?: number;
  branchName?: string;
  startDate: string;
  endDate: string | null;
  ongoing: boolean;
  portion: DayPortion;
  category: SicknessCategory;
  sicknessTypeId: number;
  notes: string | null;
  fitNote: boolean;
  selfCertification: boolean;
  returnToWork: boolean;
  fitNoteRequired: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Department = {
  id: number;
  branchId: number;
  branchName?: string;
  name: string;
  maxOffAtOnce: number;
  staffCount: number;
};

export type StaffMember = {
  id: number;
  name: string;
  email: string;
  role: Role;
  branchId: number;
  branchName: string;
  departmentId: number;
  departmentName: string;
  annualEntitlement: number;
  startDate: string | null;
  entitlementOverride: number | null;
  jobTitle: string | null;
  profileNote: string | null;
  serviceTier: string;
  calculatedDays: number;
  allowance: number;
  active: boolean;
};

export const DEFAULT_LEAVE_TYPES = [
  "Annual leave",
  "Maternity leave",
  "Paternity leave",
  "Shared parental leave",
  "Adoption leave",
  "Bereavement leave",
  "Compassionate leave",
  "Unpaid leave",
  "Jury service",
  "Medical / dental appointment",
  "Other",
] as const;

export const DEFAULT_SICKNESS_TYPES = [
  "Cold / Flu",
  "Stomach upset / Sickness bug",
  "Headache / Migraine",
  "Back pain / Musculoskeletal",
  "Injury",
  "Mental health / Stress",
  "Medical appointment",
  "Hospital / Operation",
  "COVID-19",
  "Other",
] as const;

export function isSuperAdmin(role: Role): boolean {
  return role === "super_admin";
}

export function isAdminRole(role: Role): boolean {
  return role === "admin" || role === "super_admin";
}

export function isManagerRole(role: Role): boolean {
  return role === "manager" || role === "admin" || role === "super_admin";
}
