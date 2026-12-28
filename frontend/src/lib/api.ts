import type {
  AuditEvent,
  BillCalculationResult,
  BillLineItem,
  CashlessClaim,
  MemberLookupRecord,
} from "../types";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080"
).replace(/\/+$/, "");
export const AUTH_TOKEN_KEY = "claimflow-token";
export const AUTH_USER_KEY = "claimflow-user";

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
        if (typeof record.message === "string") message = record.message;
        else if (typeof record.error === "string") message = record.error;
      }
    } catch {
      // The response body is not JSON; keep its text as the error message.
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  if (response.headers.get("content-type")?.includes("application/json")) {
    return (await response.json()) as T;
  }
  return (await response.text()) as T;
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

export function getClaims(): Promise<unknown> {
  return apiRequest("/api/claims");
}

export function getClaim(id: string): Promise<unknown> {
  return apiRequest(`/api/claims/${encodeURIComponent(id)}`);
}

export function getClaimHistory(id: string): Promise<unknown> {
  return apiRequest(`/api/claims/${encodeURIComponent(id)}/history`);
}

export function createClaim(payload: unknown): Promise<unknown> {
  return apiRequest("/api/claims", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function transitionClaim(
  id: string,
  payload: unknown,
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
    await apiRequest(`/api/members/search?${params.toString()}`),
  );
  const data = asRecord(result);
  const rows = Array.isArray(result)
    ? result
    : Array.isArray(data.content)
      ? data.content
      : Array.isArray(data.members)
        ? data.members
        : null;
  if (!rows)
    throw new Error("The member search API returned an invalid response.");
  return rows.map((row) => {
    const data = row as Record<string, unknown>;
    const number = (key: string) => Number(data[key] ?? 0);
    const text = (key: string) => String(data[key] ?? "");
    const roomLimit = number("roomRentLimitPerDay");
    const coPay = number("coPayPercent");
    return {
      memberId: String(data.memberId ?? data.memberCode ?? ""),
      memberName: text("memberName") || text("name"),
      relation: text("relation"),
      genderAge: text("genderAge"),
      corporate: text("corporate"),
      employeeNo: String(data.employeeNo ?? data.employeeId ?? ""),
      mobile: text("mobile"),
      coverWindow: text("coverWindow"),
      policyNumber: text("policyNumber"),
      insurer: text("insurer"),
      totalSumInsured: number("totalSumInsured"),
      availableFloater: number("availableFloater"),
      roomRentLimitLabel:
        text("roomRentLimitLabel") || (roomLimit ? `${roomLimit}` : ""),
      roomRentLimitPerDay: roomLimit,
      coPayLabel: text("coPayLabel") || (coPay ? `${coPay}%` : ""),
      coPayPercent: coPay,
      dependents: Array.isArray(data.dependents) ? data.dependents : [],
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

export function calculateClaimBill(
  id: string,
  items: BillLineItem[],
  parameters: {
    coPayPercent: number;
    roomRentLimitPerDay: number;
    roomRentPerDay: number;
  },
): Promise<BillCalculationResult> {
  return apiRequest(`/api/claims/${encodeURIComponent(id)}/bill-calculation`, {
    method: "POST",
    body: JSON.stringify({ items, ...parameters }),
  });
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
    const data = row as Record<string, unknown>;
    const text = (key: string) => String(data[key] ?? "");
    const number = (key: string) => Number(data[key] ?? 0);
    const id = String(data.id ?? data.claimId ?? data.claimNumber ?? "");
    if (!id) throw new Error("The claims API returned a claim without an ID.");
    return {
      id,
      claimNumber: String(data.claimNumber ?? data.id ?? data.claimId ?? ""),
      memberId: text("memberId"),
      memberName: text("memberName"),
      relation: text("relation"),
      genderAge: text("genderAge"),
      corporate: text("corporate"),
      employeeNo: text("employeeNo"),
      coverWindow: text("coverWindow"),
      policyNumber: text("policyNumber"),
      insurer: text("insurer"),
      hospital: text("hospital"),
      rohiniId: text("rohiniId"),
      treatingDoctor: text("treatingDoctor"),
      roomCategory: text("roomCategory"),
      roomRentPerDay: number("roomRentPerDay"),
      roomRentLimitPerDay: number("roomRentLimitPerDay"),
      totalSumInsured: number("totalSumInsured"),
      availableFloater: number("availableFloater"),
      admissionDate: text("admissionDate"),
      diagnosis: text("diagnosis"),
      treatmentLine: text("treatmentLine"),
      estimatedAmount: number("estimatedAmount"),
      initialApprovedAmount: number("initialApprovedAmount"),
      finalApprovedAmount: number("finalApprovedAmount"),
      coPayPercent: number("coPayPercent"),
      stage: (data.stage as CashlessClaim["stage"]) || "Registered",
      slaMinutesElapsed: number("slaMinutesElapsed"),
      slaPaused: Boolean(data.slaPaused),
      denialReason: text("denialReason"),
      notes: text("notes"),
      branch: text("branch"),
      ownerId: text("ownerId"),
      createdAtIso: text("createdAtIso") || text("createdAt"),
      updatedAtIso: text("updatedAtIso") || text("updatedAt"),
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
  if (!rows)
    throw new Error("The claim history API returned an invalid response.");
  return rows.map((row) => {
    const data = row as Record<string, unknown>;
    return {
      id: String(data.id ?? ""),
      claimId: String(data.claimId ?? claimId),
      title: String(data.title ?? data.action ?? ""),
      actorName: String(data.actorName ?? ""),
      actorRole: String(data.actorRole ?? ""),
      branch: String(data.branch ?? ""),
      detail: String(data.detail ?? data.description ?? ""),
      createdBy: String(data.createdBy ?? ""),
      createdAtIso: String(data.createdAtIso ?? data.createdAt ?? ""),
    };
  });
}

export function normalizeBillCalculation(
  payload: unknown,
): BillCalculationResult {
  payload = unwrapData(payload);
  if (typeof payload !== "object" || payload === null) {
    throw new Error("The bill calculation API returned an invalid response.");
  }
  const data = payload as Record<string, unknown>;
  const totals =
    typeof data.totals === "object" && data.totals !== null
      ? (data.totals as Record<string, unknown>)
      : data;
  const lineItems = data.items ?? data.lineItems ?? data.lines;
  if (!Array.isArray(lineItems)) {
    throw new Error(
      "The bill calculation response did not include calculated line items.",
    );
  }
  const items = lineItems.map((line) => {
    const item = line as Record<string, unknown>;
    const id = String(item.id ?? item.lineItemId ?? "");
    if (!id) throw new Error("A calculated bill line is missing its ID.");
    return {
      id,
      claimId: String(item.claimId ?? ""),
      category: String(item.category ?? ""),
      description: String(item.description ?? ""),
      qty: requiredNumber(item, "qty"),
      billed: requiredNumber(item, "billed", "billedAmount"),
      deducted: requiredNumber(item, "deducted", "deductionAmount"),
      reason: String(item.reason ?? ""),
      admissible: requiredNumber(item, "admissible", "admissibleAmount"),
      proportion: requiredNumber(item, "proportion", "proportionFactor"),
      exemptFromRatio: Boolean(item.exemptFromRatio),
      nonPayableDeduction: requiredNumber(
        item,
        "nonPayableDeduction",
        "nonPayableAmount",
      ),
      sortOrder: Number(item.sortOrder ?? 0),
      updatedBy: String(item.updatedBy ?? ""),
      updatedAtIso: String(item.updatedAtIso ?? item.updatedAt ?? ""),
    };
  });
  const value = (key: string, ...aliases: string[]): number => {
    for (const candidate of [key, ...aliases]) {
      const item = numberValue(totals[candidate]);
      if (item !== null) return item;
    }
    throw new Error(`The bill calculation response is missing ${key}.`);
  };
  const proportionFactor = numberValue(
    totals.proportionFactor ?? totals.roomRentProportion,
  );
  return {
    items,
    totalBilled: value("totalBilled", "billedAmount"),
    totalDeducted: value("totalDeducted", "deductionAmount"),
    nonPayableDeduction: value("nonPayableDeduction", "nonPayableAmount"),
    proportionateDeduction: value(
      "proportionateDeduction",
      "roomProportionateDeduction",
    ),
    proportionFactor,
    coPayPercent: value("coPayPercent"),
    coPayAmount: value("coPayAmount"),
    finalApprovedAmount: value("finalApprovedAmount", "approvedAmount"),
    patientPayable: value("patientPayable", "collectFromPatient"),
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
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function requiredNumber(
  record: Record<string, unknown>,
  key: string,
  ...aliases: string[]
): number {
  for (const candidate of [key, ...aliases]) {
    const number = numberValue(record[candidate]);
    if (number !== null) return number;
  }
  throw new Error(`A calculated bill line is missing ${key}.`);
}
