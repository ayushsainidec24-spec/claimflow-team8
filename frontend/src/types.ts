export type AppRoute =
  | 'landing'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'dashboard'
  | 'register-claim'
  | 'claim-details'
  | 'final-bill'
  | 'documents-reports'
  | 'users-rbac';

export type UserRole =
  | 'Administrator'
  | 'Desk Executive'
  | 'Medical Officer'
  | 'Senior Medical Officer'
  | 'Accounts'
  | 'Insurer Viewer';

export type ClaimStage =
  | 'Registered'
  | 'Under Review'
  | 'Query Raised'
  | 'Initial Approval'
  | 'Enhancement'
  | 'Final Bill'
  | 'Finally Approved'
  | 'Denied'
  | 'Closed';

export type LanguageCode = 'EN' | 'HI' | 'TE';

export type BackendDocumentType =
  | 'PRE_AUTH_FORM'
  | 'DISCHARGE_SUMMARY'
  | 'FINAL_BILL'
  | 'INVESTIGATION_REPORT'
  | 'ID_PROOF'
  | 'ENHANCEMENT_REQUEST'
  | 'OTHER';

export interface NetworkHospitalOption {
  id: number;
  code: string;
  name: string;
  city: string;
}

export interface CashlessClaim {
  id: string;
  claimNumber: string;
  memberId: string;
  memberDbId?: number;
  hospitalDbId?: number;
  memberName: string;
  relation: string;
  genderAge: string;
  corporate: string;
  employeeNo: string;
  coverWindow: string;
  policyNumber: string;
  insurer: string;
  hospital: string;
  rohiniId: string;
  treatingDoctor: string;
  roomCategory: string;
  roomRentPerDay: number;
  roomRentLimitPerDay: number;
  totalSumInsured: number;
  availableFloater: number;
  admissionDate: string;
  diagnosis: string;
  treatmentLine: string;
  estimatedAmount: number;
  initialApprovedAmount: number;
  finalApprovedAmount: number;
  coPayPercent: number;
  stage: ClaimStage;
  slaMinutesElapsed: number;
  slaPaused: boolean;
  denialReason: string;
  notes: string;
  branch: string;
  ownerId: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface AuditEvent {
  id: string;
  claimId: string;
  title: string;
  actorName: string;
  actorRole: string;
  branch: string;
  detail: string;
  createdBy: string;
  createdAtIso: string;
}

export interface BillLineItem {
  id: string;
  claimId: string;
  category: string;
  description: string;
  qty: number;
  billed: number;
  deducted: number;
  reason: string;
  admissible: number;
  proportion: number;
  exemptFromRatio: boolean;
  nonPayableDeduction: number;
  sortOrder: number;
  updatedBy: string;
  updatedAtIso: string;
}

export interface BillCalculationResult {
  items: BillLineItem[];
  totalBilled: number;
  totalDeducted: number;
  nonPayableDeduction: number;
  proportionateDeduction: number;
  proportionFactor: number | null;
  coPayPercent: number;
  coPayAmount: number;
  finalApprovedAmount: number;
  patientPayable: number;
}

export interface ClaimDocument {
  id: string;
  claimId: string;
  fileName: string;
  docType: string;
  version: number;
  sizeLabel: string;
  detectedMimeType?: string;
  sha256?: string;
  uploadedBy: string;
  status: 'Active' | 'Verified' | 'Superseded';
  notes: string;
  ownerId: string;
  createdAtIso: string;
}

export interface StaffDirectoryEntry {
  id: string;
  employeeId: string;
  fullName: string;
  role: UserRole;
  branch: string;
  department: string;
  status: 'Active' | 'Scoped' | 'Inactive';
  ownerId: string;
  createdAtIso: string;
}

export interface RbacRule {
  id: string;
  capability: string;
  adminAccess: string;
  deskAccess: string;
  moAccess: string;
  seniorMoAccess: string;
  accountsAccess: string;
  insurerAccess: string;
  sortOrder: number;
  ownerId: string;
  updatedAtIso: string;
}

export interface MemberLookupRecord {
  dbId?: number;
  memberId: string;
  memberName: string;
  relation: string;
  genderAge: string;
  corporate: string;
  employeeNo: string;
  mobile: string;
  coverWindow: string;
  policyNumber: string;
  insurer: string;
  totalSumInsured: number;
  availableFloater: number;
  roomRentLimitLabel: string;
  roomRentLimitPerDay: number;
  coPayLabel: string;
  coPayPercent: number;
  dependents: { id: string; label: string; status: string }[];
}

export interface ToastMessage {
  id: string;
  tone: 'success' | 'info' | 'warning' | 'error';
  text: string;
}
