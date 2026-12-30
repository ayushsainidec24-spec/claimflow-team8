import type {
  AuditEvent,
  BackendDocumentType,
  BillCalculationResult,
  BillLineItem,
  CashlessClaim,
  ClaimDocument,
  ClaimStage,
  MemberLookupRecord,
  NetworkHospitalOption,
  StaffDirectoryEntry,
  UserRole,
} from "../types";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080"
).replace(/\/+$/, "");
export const AUTH_TOKEN_KEY = "claimflow-token";
export const AUTH_USER_KEY = "claimflow-user";

const ROLE_CODE_TO_UI: Record<string, UserRole> = {
  ADMIN: "Administrator",
  DESK_EXECUTIVE: "Desk Executive",
  MEDICAL_OFFICER: "Medical Officer",
  SENIOR_MEDICAL_OFFICER: "Senior Medical Officer",
  ACCOUNTS: "Accounts",
  INSURER_VIEWER: "Insurer Viewer",
};

const BACKEND_STAGE_TO_UI: Record<string, ClaimStage> = {
  REGISTERED: "Registered",
  UNDER_REVIEW: "Under Review",
  QUERY_RAISED: "Query Raised",
  INITIALLY_APPROVED: "Initial Approval",
  ENHANCEMENT_REQUESTED: "Enhancement",
  FINAL_BILL_RECEIVED: "Final Bill",
  FINALLY_APPROVED: "Finally Approved",
  DENIED: "Denied",
  CLOSED: "Closed",
};

const UI_STAGE_TO_BACKEND: Record<ClaimStage, string> = {
  Registered: "REGISTERED",
  "Under Review": "UNDER_REVIEW",
  "Query Raised": "QUERY_RAISED",
  "Initial Approval": "INITIALLY_APPROVED",
  Enhancement: "ENHANCEMENT_REQUESTED",
  "Final Bill": "FINAL_BILL_RECEIVED",
  "Finally Approved": "FINALLY_APPROVED",
  Denied: "DENIED",
  Closed: "CLOSED",
};

const UI_CATEGORY_TO_BACKEND: Record<string, string> = {
  Room: "ROOM",
  ROOM: "ROOM",
  ICU: "ICU",
  "Prof. Fees": "PROFESSIONAL_FEES",
  PROFESSIONAL_FEES: "PROFESSIONAL_FEES",
  Investigations: "INVESTIGATIONS",
  INVESTIGATIONS: "INVESTIGATIONS",
  Pharmacy: "PHARMACY",
  PHARMACY: "PHARMACY",
  Consumables: "CONSUMABLES",
  CONSUMABLES: "CONSUMABLES",
  Other: "OTHER",
  OTHER: "OTHER",
};

const BACKEND_CATEGORY_TO_UI: Record<string, string> = {
  ROOM: "Room",
  ICU: "ICU",
  PROFESSIONAL_FEES: "Prof. Fees",
  INVESTIGATIONS: "Investigations",
  PHARMACY: "Pharmacy",
  CONSUMABLES: "Consumables",
  OTHER: "Other",
};

export function mapRoleCodeToUiRole(rawRole: unknown): UserRole | null {
  const value = String(rawRole ?? "").trim();
  if (!value) return null;
  if (value in ROLE_CODE_TO_UI) return ROLE_CODE_TO_UI[value];
  const uiValues = Object.values(ROLE_CODE_TO_UI);
  return uiValues.includes(value as UserRole) ? (value as UserRole) : null;
}

export function mapBackendStageToUi(rawStage: unknown): ClaimStage {
  const key = String(rawStage ?? "").trim();
  if (key in BACKEND_STAGE_TO_UI) return BACKEND_STAGE_TO_UI[key];
  const uiValues = Object.values(BACKEND_STAGE_TO_UI);
  return uiValues.includes(key as ClaimStage) ? (key as ClaimStage) : "Registered";
}

export function mapUiStageToBackend(stage: ClaimStage): string {
  return UI_STAGE_TO_BACKEND[stage] || stage;
}

export function mapCategoryToBackend(category: string): string {
  return UI_CATEGORY_TO_BACKEND[category] || "OTHER";
}

export function mapBackendCategoryToUi(category: unknown): string {
  const key = String(category ?? "").trim();
  return BACKEND_CATEGORY_TO_UI[key] || key || "Other";
}

export function paiseToRupees(paise: unknown): number {
  const numeric = Number(paise ?? 0);
  if (!Number.isFinite(numeric)) return 0;
  return Math.round(numeric) / 100;
}

export function rupeesToPaise(rupees: unknown): number {
  const numeric = Number(rupees ?? 0);
  if (!Number.isFinite(numeric)) return 0;
  return Math.round(numeric * 100);
}

interface RequestOptions extends RequestInit {
  authenticated?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { authenticated = true, ...init } = options;
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (authenticated) {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  if (!response.ok) {
    const body = await response.text();
    let message = body || `Request failed with status ${response.status}`;
    try {
      const parsed: unknown = JSON.parse(body);
      if (typeof parsed === "object" && parsed !== null) {
        const record = parsed as Record<string, unknown>;
        if (typeof record.message === "string" && record.message) message = record.message;
        else if (typeof record.detail === "string" && record.detail) message = record.detail;
        else if (typeof record.error === "string" && record.error) message = record.error;
      }
    } catch {
      // Response body is plain text; keep message as-is.
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  if (response.headers.get("content-type")?.includes("application/json")) {
    return (await response.json()) as T;
  }
  return (await response.text()) as T;
}

export async function downloadAuthenticatedBlob(
  path: string,
  fallbackFilename: string,
): Promise<void> {
  const headers = new Headers();
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${API_BASE_URL}${path}`, { headers });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Download failed (${response.status})`);
  }
  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") || "";
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1] || fallbackFilename;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export interface LoginResponse {
  token?: string;
  accessToken?: string;
  jwt?: string;
  user: unknown;
}

export function login(
  companyCode: string,
  email: string,
  password: string,
): Promise<LoginResponse> {
  return apiRequest<LoginResponse>("/api/auth/login", {
    method: "POST",
    authenticated: false,
    body: JSON.stringify({ companyCode, email, password }),
  });
}

export function getMe(): Promise<unknown> {
  return apiRequest("/api/auth/me");
}

export async function getCompanyUsers(): Promise<StaffDirectoryEntry[]> {
  const payload = await apiRequest<unknown>("/api/auth/users");
  const rows = Array.isArray(payload) ? payload : [];
  return rows.map((row) => {
    const item = asRecord(row);
    const uiRole = mapRoleCodeToUiRole(item.roleCode) || "Desk Executive";
    return {
      id: String(item.id ?? ""),
      employeeId: String(item.regnNo || `USR-${item.id ?? ""}`),
      fullName: String(item.fullName ?? item.email ?? ""),
      role: uiRole,
      branch: String(item.branch ?? ""),
      department: String(item.roleName ?? uiRole),
      status: item.active === false ? "Inactive" : uiRole === "Insurer Viewer" ? "Scoped" : "Active",
      ownerId: String(item.email ?? ""),
      createdAtIso: new Date().toISOString(),
    };
  });
}

export async function getHospitals(): Promise<NetworkHospitalOption[]> {
  const payload = await apiRequest<unknown>("/api/hospitals");
  const rows = Array.isArray(payload) ? payload : [];
  return rows.map((row) => {
    const item = asRecord(row);
    return {
      id: Number(item.id ?? 0),
      code: String(item.code ?? ""),
      name: String(item.name ?? ""),
      city: String(item.city ?? ""),
    };
  });
}

export function getClaims(): Promise<unknown> {
  return apiRequest("/api/claims/summary");
}

export function getClaim(id: string): Promise<unknown> {
  return apiRequest(`/api/claims/${encodeURIComponent(id)}/detail`);
}

export function getClaimHistory(id: string): Promise<unknown> {
  return apiRequest(`/api/claims/${encodeURIComponent(id)}/history`);
}

export function createClaim(payload: {
  memberId: number;
  hospitalId: number;
  admissionDate: string;
  diagnosis: string;
  plannedTreatment: string;
}): Promise<unknown> {
  return apiRequest("/api/claims", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function transitionClaim(
  id: string,
  payload: {
    targetStage: string;
    approvedAmountPaise?: number;
    reason?: string;
  },
): Promise<unknown> {
  return apiRequest(`/api/claims/${encodeURIComponent(id)}/transition`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function searchMembers(
  field: "memberCode" | "mobile" | "name",
  value: string,
): Promise<MemberLookupRecord[]> {
  const params = new URLSearchParams({ [field]: value });
  const result: unknown = unwrapData(
    await apiRequest(`/api/members/lookup?${params.toString()}`),
  );
  const data = asRecord(result);
  const rows = Array.isArray(result)
    ? result
    : Array.isArray(data.content)
      ? data.content
      : Array.isArray(data.members)
        ? data.members
        : null;
  if (!rows) {
    throw new Error("The member search API returned an invalid response.");
  }
  return rows.map((row) => {
    const item = asRecord(row);
    const totalSumInsured = paiseToRupees(item.totalSumInsuredPaise);
    const availableFloater = paiseToRupees(item.familyAvailablePaise);
    const roomRentLimitPerDay = paiseToRupees(item.roomRentLimitPerDayPaise);
    const coPayPercent = Number(item.copayPercent ?? 0);
    const roomType = String(item.roomLimitType ?? "NO_LIMIT");
    const coverStart = String(item.coverStartDate ?? "");
    const coverEnd = String(item.coverEndDate ?? "");
    const dob = String(item.dob ?? "");
    return {
      dbId: Number(item.id ?? 0),
      memberId: String(item.memberCode ?? item.memberId ?? ""),
      memberName: String(item.fullName ?? item.memberName ?? ""),
      relation: String(item.relation ?? ""),
      genderAge: dob ? `DOB: ${dob}` : "",
      corporate: String(item.corporate ?? ""),
      employeeNo: String(item.employeeNo ?? ""),
      mobile: String(item.mobile ?? ""),
      coverWindow: coverStart && coverEnd ? `${coverStart} to ${coverEnd}` : "",
      policyNumber: String(item.policyNumber ?? ""),
      insurer: String(item.insurer ?? ""),
      totalSumInsured,
      availableFloater,
      roomRentLimitLabel:
        roomRentLimitPerDay > 0
          ? `₹${roomRentLimitPerDay.toLocaleString("en-IN")}/day`
          : roomType === "NO_LIMIT"
            ? "No Room Cap"
            : roomType,
      roomRentLimitPerDay,
      coPayLabel: `${coPayPercent}% Co-Pay`,
      coPayPercent,
      dependents: [],
    };
  });
}

export async function uploadMembersCsv(file: File): Promise<unknown> {
  const form = new FormData();
  form.append("file", file);
  return apiRequest("/api/loader/members", { method: "POST", body: form });
}

export function getLoaderBatchRows(id: string): Promise<unknown> {
  return apiRequest(`/api/loader/batches/${encodeURIComponent(id)}/rows`);
}

export function getLoaderBatchReport(id: string): Promise<unknown> {
  return apiRequest(`/api/loader/batches/${encodeURIComponent(id)}/report`);
}

export async function getClaimBillItems(id: string): Promise<BillLineItem[]> {
  const payload = await apiRequest<unknown>(
    `/api/claims/${encodeURIComponent(id)}/bill-calculation`,
  );
  const rows = Array.isArray(payload) ? payload : [];
  return rows.map((raw, index) => {
    const item = asRecord(raw);
    const category = mapBackendCategoryToUi(item.category);
    return {
      id: String(item.id ?? `bill-${index + 1}`),
      claimId: id,
      category,
      description: String(item.itemName ?? item.item ?? ""),
      qty: 1,
      billed: paiseToRupees(item.billedPaise),
      deducted: paiseToRupees(item.deductedPaise),
      reason: String(item.deductionReason ?? ""),
      admissible: paiseToRupees(item.admissiblePaise),
      proportion: 1,
      exemptFromRatio: category === "Pharmacy" || category === "Consumables",
      nonPayableDeduction: 0,
      sortOrder: Number(item.lineNo ?? index + 1),
      updatedBy: String(item.createdBy ?? ""),
      updatedAtIso: String(item.createdAt ?? ""),
    };
  });
}

export async function calculateClaimBill(
  id: string,
  items: BillLineItem[],
  parameters: {
    stayDays: number;
    roomRentPerDay: number;
    roomRentLimitPerDay?: number;
    apply?: boolean;
  },
): Promise<BillCalculationResult> {
  const payload = await apiRequest<unknown>(
    `/api/claims/${encodeURIComponent(id)}/bill-calculation`,
    {
      method: "POST",
      body: JSON.stringify({
        stayDays: Math.max(1, Math.round(parameters.stayDays || 1)),
        roomChargedPerDayPaise: rupeesToPaise(parameters.roomRentPerDay),
        singleAcLimitOverridePaise: parameters.roomRentLimitPerDay
          ? rupeesToPaise(parameters.roomRentLimitPerDay)
          : null,
        apply: Boolean(parameters.apply),
        lines: items.map((line) => ({
          item: line.description.trim() || line.category,
          category: mapCategoryToBackend(line.category),
          billedPaise: rupeesToPaise(line.billed),
          nonPayable: line.nonPayableDeduction > 0,
        })),
      }),
    },
  );
  return normalizeBillCalculation(payload, id, items);
}

export async function getClaimDocuments(claimId: string): Promise<ClaimDocument[]> {
  const payload = await apiRequest<unknown>(
    `/api/claims/${encodeURIComponent(claimId)}/documents`,
  );
  const rows = Array.isArray(payload) ? payload : [];
  return rows.map((raw) => toClaimDocument(claimId, raw));
}

export async function uploadClaimDocument(
  claimId: string,
  docType: BackendDocumentType,
  file: File,
): Promise<ClaimDocument> {
  const form = new FormData();
  form.append("docType", docType);
  form.append("file", file);
  const payload = await apiRequest<unknown>(
    `/api/claims/${encodeURIComponent(claimId)}/documents`,
    { method: "POST", body: form },
  );
  return toClaimDocument(claimId, payload);
}

function toClaimDocument(claimId: string, raw: unknown): ClaimDocument {
  const item = asRecord(raw);
  const sizeBytes = Number(item.sizeBytes ?? 0);
  const sizeLabel =
    sizeBytes >= 1024 * 1024
      ? `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`
      : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
  return {
    id: String(item.id ?? ""),
    claimId,
    fileName: String(item.originalFilename ?? "document"),
    docType: String(item.docType ?? "OTHER"),
    version: 1,
    sizeLabel,
    detectedMimeType: String(item.detectedMimeType ?? ""),
    sha256: String(item.sha256 ?? ""),
    uploadedBy: String(item.uploadedBy ?? ""),
    status: "Verified",
    notes: String(item.detectedMimeType ?? "Magic-byte verified"),
    ownerId: String(item.uploadedBy ?? ""),
    createdAtIso: String(item.uploadedAt ?? new Date().toISOString()),
  };
}

export function normalizeClaims(payload: unknown): CashlessClaim[] {
  payload = unwrapData(payload);
  const data = asRecord(payload);
  const rows = Array.isArray(payload)
    ? payload
    : Array.isArray(data.content)
      ? data.content
      : Array.isArray(data.claims)
        ? data.claims
        : null;
  if (!rows) throw new Error("The claims API returned an invalid response.");
  return rows.map((row) => {
    const item = asRecord(row);
    const id = String(item.id ?? item.claimId ?? item.claimNumber ?? "");
    if (!id) throw new Error("The claims API returned a claim without an ID.");

    const registeredAt = String(item.registeredAt ?? item.createdAt ?? "");
    const elapsedSeconds = Number(item.netFirstResponseSeconds ?? 0);
    const slaMinutesElapsed =
      elapsedSeconds > 0
        ? Math.round(elapsedSeconds / 60)
        : registeredAt
          ? Math.max(0, Math.round((Date.now() - Date.parse(registeredAt)) / 60000))
          : 0;

    return {
      id,
      claimNumber: String(item.claimNumber ?? id),
      memberId: String(item.memberCode ?? item.memberId ?? ""),
      memberName: String(item.memberName ?? "Member"),
      relation: String(item.relation ?? ""),
      genderAge: String(item.genderAge ?? ""),
      corporate: String(item.corporate ?? ""),
      employeeNo: String(item.employeeNo ?? ""),
      coverWindow: String(item.coverWindow ?? ""),
      policyNumber: String(item.policyNumber ?? ""),
      insurer: String(item.insurer ?? ""),
      hospital: String(item.hospital ?? ""),
      rohiniId: String(item.rohiniId ?? ""),
      treatingDoctor: String(item.treatingDoctor ?? ""),
      roomCategory: String(item.roomCategory ?? ""),
      roomRentPerDay: paiseToRupees(item.roomRentPerDayPaise),
      roomRentLimitPerDay: paiseToRupees(item.roomRentLimitPerDayPaise),
      totalSumInsured: paiseToRupees(item.totalSumInsuredPaise),
      availableFloater: paiseToRupees(item.availableFloaterPaise),
      admissionDate: String(item.admissionDate ?? ""),
      diagnosis: String(item.diagnosis ?? ""),
      treatmentLine: String(item.plannedTreatment ?? item.treatmentLine ?? ""),
      estimatedAmount: paiseToRupees(item.heldAmountPaise),
      initialApprovedAmount: paiseToRupees(item.initialApprovedPaise ?? item.heldAmountPaise),
      finalApprovedAmount: paiseToRupees(item.finalApprovedPaise),
      coPayPercent: Number(item.copayPercent ?? item.coPayPercent ?? 0),
      stage: mapBackendStageToUi(item.stage),
      slaMinutesElapsed,
      slaPaused: mapBackendStageToUi(item.stage) === "Query Raised",
      denialReason: String(item.denialReason ?? ""),
      notes: String(item.notes ?? ""),
      branch: String(item.branch ?? ""),
      ownerId: String(item.ownerId ?? ""),
      createdAtIso: registeredAt,
      updatedAtIso: String(item.updatedAt ?? item.updatedAtIso ?? registeredAt),
    };
  });
}

export function normalizeHistory(
  payload: unknown,
  claimId: string,
): AuditEvent[] {
  payload = unwrapData(payload);
  const data = asRecord(payload);
  const rows = Array.isArray(payload)
    ? payload
    : Array.isArray(data.content)
      ? data.content
      : Array.isArray(data.history)
        ? data.history
        : null;
  if (!rows) {
    throw new Error("The claim history API returned an invalid response.");
  }
  return rows.map((raw) => {
    const item = asRecord(raw);
    const fromStage = item.fromStage ? mapBackendStageToUi(item.fromStage) : null;
    const toStage = mapBackendStageToUi(item.toStage);
    const defaultTitle = fromStage ? `${fromStage} → ${toStage}` : `Stage: ${toStage}`;
    return {
      id: String(item.id ?? ""),
      claimId: String(item.claimId ?? claimId),
      title: String(item.title ?? item.action ?? defaultTitle),
      actorName: String(item.actorName ?? `User #${item.actorUserId ?? ""}`),
      actorRole: String(item.actorRole ?? ""),
      branch: String(item.branch ?? (item.branchId ? `Branch #${item.branchId}` : "")),
      detail: String(item.reason ?? item.detail ?? item.description ?? ""),
      createdBy: String(item.actorUserId ?? item.createdBy ?? ""),
      createdAtIso: String(item.transitionedAt ?? item.createdAtIso ?? item.createdAt ?? ""),
    };
  });
}

export function normalizeBillCalculation(
  payload: unknown,
  claimId = "",
  sourceItems: BillLineItem[] = [],
): BillCalculationResult {
  const data = asRecord(unwrapData(payload));
  const rawLines = Array.isArray(data.lines) ? data.lines : [];
  const proportionFactor = numberValue(data.proportionApplied);
  const items: BillLineItem[] = rawLines.map((raw, index) => {
    const line = asRecord(raw);
    const prev = sourceItems[index];
    const category = mapBackendCategoryToUi(line.category);
    const billed = paiseToRupees(line.billedPaise);
    const deducted = paiseToRupees(line.deductedPaise);
    const admissible = paiseToRupees(line.admissiblePaise);
    const reason = String(line.reason ?? "");
    const exempt = category === "Pharmacy" || category === "Consumables";
    return {
      id: prev?.id || `calc-line-${index + 1}`,
      claimId,
      category,
      description: String(line.item ?? prev?.description ?? ""),
      qty: prev?.qty ?? 1,
      billed,
      deducted,
      reason,
      admissible,
      proportion: reason === "Proportionate" && proportionFactor !== null ? proportionFactor : 1,
      exemptFromRatio: exempt,
      nonPayableDeduction: reason === "Non-payable" ? deducted : prev?.nonPayableDeduction ?? 0,
      sortOrder: index + 1,
      updatedBy: "",
      updatedAtIso: new Date().toISOString(),
    };
  });

  const totalAdmissible = paiseToRupees(data.totalAdmissiblePaise);
  const nonPayableDeduction = items
    .filter((i) => i.reason === "Non-payable")
    .reduce((sum, i) => sum + i.deducted, 0);
  const totalDeducted = paiseToRupees(data.totalDeductedPaise);
  const proportionateDeduction = Math.max(0, totalDeducted - nonPayableDeduction);

  return {
    items,
    totalBilled: paiseToRupees(data.totalBilledPaise),
    totalDeducted,
    nonPayableDeduction,
    proportionateDeduction,
    proportionFactor,
    coPayPercent: Number(data.copayPercent ?? 0),
    coPayAmount: paiseToRupees(data.copayPaise),
    finalApprovedAmount: paiseToRupees(data.finalApprovedPaise),
    patientPayable: paiseToRupees(data.patientPayablePaise),
  };
}

function unwrapData(payload: unknown): unknown {
  const data = asRecord(payload);
  return Object.prototype.hasOwnProperty.call(data, "data")
    ? data.data
    : payload;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function numberValue(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}
