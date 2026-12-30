import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AUTH_TOKEN_KEY,
  AUTH_USER_KEY,
  calculateClaimBill,
  createClaim,
  downloadAuthenticatedBlob,
  getClaim,
  getClaimBillItems,
  getClaimDocuments,
  getClaimHistory,
  getClaims,
  getCompanyUsers,
  getHospitals,
  getLoaderBatchReport,
  getLoaderBatchRows,
  getMe,
  login,
  mapRoleCodeToUiRole,
  mapUiStageToBackend,
  normalizeClaims,
  normalizeHistory,
  rupeesToPaise,
  searchMembers as searchMembersApi,
  transitionClaim,
  uploadClaimDocument,
  uploadMembersCsv,
} from '../lib/api';
import type {
  AppRoute,
  AuditEvent,
  BackendDocumentType,
  BillCalculationResult,
  BillLineItem,
  CashlessClaim,
  ClaimDocument,
  ClaimStage,
  LanguageCode,
  MemberLookupRecord,
  NetworkHospitalOption,
  RbacRule,
  StaffDirectoryEntry,
  ToastMessage,
  UserRole,
} from '../types';

const VALID_ROUTES: AppRoute[] = [
  'landing',
  'login',
  'register',
  'forgot-password',
  'dashboard',
  'register-claim',
  'claim-details',
  'final-bill',
  'documents-reports',
  'users-rbac',
];

const DEFAULT_RBAC_RULES: RbacRule[] = [
  {
    id: 'rbac-1',
    capability: 'Register Cashless Claim',
    adminAccess: 'Allow',
    deskAccess: 'Allow',
    moAccess: '—',
    seniorMoAccess: '—',
    accountsAccess: '—',
    insurerAccess: 'Own Insurer',
    sortOrder: 1,
    ownerId: 'system',
    updatedAtIso: '',
  },
  {
    id: 'rbac-2',
    capability: 'Raise Query / Initial Hold (<= ₹2,00,000)',
    adminAccess: 'Allow',
    deskAccess: '—',
    moAccess: 'Allow',
    seniorMoAccess: 'Allow',
    accountsAccess: '—',
    insurerAccess: 'View',
    sortOrder: 2,
    ownerId: 'system',
    updatedAtIso: '',
  },
  {
    id: 'rbac-3',
    capability: 'Approve > ₹2,00,000 or Deny Claim',
    adminAccess: 'Allow',
    deskAccess: '—',
    moAccess: 'Recommend',
    seniorMoAccess: 'Allow',
    accountsAccess: '—',
    insurerAccess: 'View',
    sortOrder: 3,
    ownerId: 'system',
    updatedAtIso: '',
  },
  {
    id: 'rbac-4',
    capability: 'Calculate & Apply Final Bill',
    adminAccess: 'Allow',
    deskAccess: 'Allow',
    moAccess: 'Allow',
    seniorMoAccess: 'Allow',
    accountsAccess: 'View',
    insurerAccess: 'View',
    sortOrder: 4,
    ownerId: 'system',
    updatedAtIso: '',
  },
  {
    id: 'rbac-5',
    capability: 'Upload Claims Documents / Print PDFs',
    adminAccess: 'Allow',
    deskAccess: 'Allow',
    moAccess: 'Allow',
    seniorMoAccess: 'Allow',
    accountsAccess: 'View',
    insurerAccess: 'Own Insurer',
    sortOrder: 5,
    ownerId: 'system',
    updatedAtIso: '',
  },
  {
    id: 'rbac-6',
    capability: 'Load Member CSV Batch',
    adminAccess: 'Allow',
    deskAccess: '—',
    moAccess: '—',
    seniorMoAccess: '—',
    accountsAccess: '—',
    insurerAccess: '—',
    sortOrder: 6,
    ownerId: 'system',
    updatedAtIso: '',
  },
];

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roleCode: string;
  companyCode: string;
  companyName: string;
  branch: string;
  department: string;
}

function parseHashRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0] as AppRoute;
  return VALID_ROUTES.includes(hash) ? hash : 'landing';
}

function normalizeUser(value: unknown): AuthenticatedUser {
  if (typeof value !== 'object' || value === null) {
    throw new Error('The login response did not include a user profile.');
  }
  const data = value as Record<string, unknown>;
  const role = mapRoleCodeToUiRole(data.roleCode ?? data.role);
  if (!role) {
    throw new Error('The login response contains an unsupported user role.');
  }
  const branchValue =
    data.branch ?? (data.branchId ? `Branch #${String(data.branchId)}` : String(data.companyCode ?? ''));
  return {
    id: String(data.id ?? data.userId ?? ''),
    name: String(data.fullName ?? data.name ?? data.displayName ?? ''),
    email: String(data.email ?? ''),
    role,
    roleCode: String(data.roleCode ?? ''),
    companyCode: String(data.companyCode ?? ''),
    companyName: String(data.companyName ?? ''),
    branch: String(branchValue),
    department: String(data.department ?? role),
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

interface ClaimFlowContextValue {
  route: AppRoute;
  navigate: (next: AppRoute, claimId?: string) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  role: UserRole;
  user: AuthenticatedUser | null;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  authReady: boolean;
  isAuthenticated: boolean;
  signIn: (companyCode: string, email: string, password: string) => Promise<void>;
  signOutUser: () => void;
  claims: CashlessClaim[];
  hospitals: NetworkHospitalOption[];
  selectedClaimId: string;
  selectedClaim: CashlessClaim | undefined;
  setSelectedClaimId: (id: string) => void;
  auditEvents: AuditEvent[];
  billItems: BillLineItem[];
  documents: ClaimDocument[];
  staffDirectory: StaffDirectoryEntry[];
  rbacRules: RbacRule[];
  searchMembers: (
    field: 'memberCode' | 'mobile' | 'name',
    value: string,
  ) => Promise<MemberLookupRecord[]>;
  registerNewClaim: (
    payload: {
      memberId: number;
      hospitalId: number;
      admissionDate: string;
      diagnosis: string;
      plannedTreatment: string;
    },
    initialFiles: { file: File; docType: BackendDocumentType }[],
  ) => Promise<CashlessClaim>;
  updateClaimAdjudication: (
    claimId: string,
    updates: {
      stage: ClaimStage;
      approvedAmountRupees?: number;
      reason?: string;
    },
    auditTitle: string,
  ) => Promise<void>;
  calculateBill: (
    claimId: string,
    items: BillLineItem[],
    parameters: {
      stayDays: number;
      roomRentPerDay: number;
      roomRentLimitPerDay?: number;
      apply?: boolean;
    },
  ) => Promise<BillCalculationResult>;
  saveBillItemsForClaim: (
    claimId: string,
    items: BillLineItem[],
    parameters: {
      stayDays: number;
      roomRentPerDay: number;
      roomRentLimitPerDay?: number;
    },
  ) => Promise<BillCalculationResult>;
  addClaimDocument: (claimId: string, docType: BackendDocumentType, file: File) => Promise<void>;
  downloadDocument: (claimId: string, docId: string, fileName: string) => Promise<void>;
  downloadAuthorisationPdf: (claimId: string) => Promise<void>;
  downloadFinalBillPdf: (claimId: string) => Promise<void>;
  verifyDocument: (claimId: string, docId: string) => Promise<void>;
  addStaffMember: (entry: Omit<StaffDirectoryEntry, 'id' | 'ownerId' | 'createdAtIso'>) => Promise<void>;
  toggleStaffStatus: (staffId: string) => Promise<void>;
  deleteStaffMember: (staffId: string) => Promise<void>;
  updateRbacCell: (
    ruleId: string,
    field: keyof Pick<RbacRule, 'adminAccess' | 'deskAccess' | 'moAccess' | 'seniorMoAccess' | 'accountsAccess' | 'insurerAccess'>,
    value: string,
  ) => Promise<void>;
  uploadMembersCsv: (file: File) => Promise<unknown>;
  getLoaderBatchRows: (id: string) => Promise<unknown>;
  getLoaderBatchReport: (id: string) => Promise<unknown>;
  toasts: ToastMessage[];
  pushToast: (tone: ToastMessage['tone'], text: string) => void;
  dismissToast: (id: string) => void;
}

const ClaimFlowContext = createContext<ClaimFlowContextValue | null>(null);

export function ClaimFlowProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute());
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('claimflow-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [language, setLanguage] = useState<LanguageCode>('EN');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [user, setUser] = useState<AuthenticatedUser | null>(() => {
    try {
      if (!localStorage.getItem(AUTH_TOKEN_KEY)) return null;
      const stored = localStorage.getItem(AUTH_USER_KEY);
      return stored ? normalizeUser(JSON.parse(stored) as unknown) : null;
    } catch {
      localStorage.removeItem(AUTH_USER_KEY);
      localStorage.removeItem(AUTH_TOKEN_KEY);
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem(AUTH_TOKEN_KEY) || '');
  const [authReady, setAuthReady] = useState(false);
  const [claims, setClaims] = useState<CashlessClaim[]>([]);
  const [hospitals, setHospitals] = useState<NetworkHospitalOption[]>([]);
  const [selectedClaimId, setSelectedClaimIdState] = useState('');
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [billItems, setBillItems] = useState<BillLineItem[]>([]);
  const [documents, setDocuments] = useState<ClaimDocument[]>([]);
  const [staffDirectory, setStaffDirectory] = useState<StaffDirectoryEntry[]>([]);
  const [rbacRules] = useState<RbacRule[]>(DEFAULT_RBAC_RULES);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const role: UserRole = user?.role || 'Desk Executive';

  const pushToast = useCallback((tone: ToastMessage['tone'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((previous) => [...previous.slice(-3), { id, tone, text }]);
    window.setTimeout(() => setToasts((previous) => previous.filter((toast) => toast.id !== id)), 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('claimflow-theme', darkMode ? 'dark' : 'light');
    } catch {
      // Theme persistence is optional.
    }
  }, [darkMode]);

  useEffect(() => {
    const onHashChange = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: AppRoute, claimId?: string) => {
    if (claimId) setSelectedClaimIdState(claimId);
    setRoute(next);
    window.location.hash = `#/${next}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const loadClaims = useCallback(async () => {
    const loaded = normalizeClaims(await getClaims());
    setClaims(loaded);
    setSelectedClaimIdState((current) => {
      if (current && loaded.some((c) => c.id === current)) return current;
      return loaded[0]?.id || '';
    });
    return loaded;
  }, []);

  useEffect(() => {
    if (!token) {
      setAuthReady(true);
      setClaims([]);
      setHospitals([]);
      setStaffDirectory([]);
      setSelectedClaimIdState('');
      setAuditEvents([]);
      setBillItems([]);
      setDocuments([]);
      return;
    }
    let active = true;
    const bootstrapSession = async () => {
      try {
        const me = await getMe();
        if (!active) return;
        const normalized = normalizeUser(me);
        setUser(normalized);
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(me));
        const [, hospitalList] = await Promise.all([loadClaims(), getHospitals()]);
        if (!active) return;
        setHospitals(hospitalList);
        if (normalized.role !== 'Insurer Viewer') {
          try {
            const users = await getCompanyUsers();
            if (active) setStaffDirectory(users);
          } catch {
            // Staff directory is restricted for some roles.
          }
        }
      } catch (error) {
        if (!active) return;
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(AUTH_USER_KEY);
        setToken('');
        setUser(null);
        pushToast('error', error instanceof Error ? error.message : 'Session expired. Please sign in again.');
      } finally {
        if (active) setAuthReady(true);
      }
    };
    void bootstrapSession();
    return () => {
      active = false;
    };
  }, [loadClaims, pushToast, token]);

  const loadSelectionDetails = useCallback(
    async (claimId: string) => {
      const [detailResponse, historyResponse, docsResponse, itemsResponse] = await Promise.all([
        getClaim(claimId),
        getClaimHistory(claimId),
        getClaimDocuments(claimId).catch(() => [] as ClaimDocument[]),
        getClaimBillItems(claimId).catch(() => [] as BillLineItem[]),
      ]);
      const [claim] = normalizeClaims([detailResponse]);
      if (claim) {
        setClaims((previous) =>
          previous.some((item) => item.id === claim.id)
            ? previous.map((item) => (item.id === claim.id ? claim : item))
            : [claim, ...previous],
        );
      }
      setAuditEvents(normalizeHistory(historyResponse, claimId));
      setDocuments(docsResponse);
      setBillItems(itemsResponse);
    },
    [],
  );

  useEffect(() => {
    if (!token || !selectedClaimId) {
      setAuditEvents([]);
      setBillItems([]);
      setDocuments([]);
      return;
    }
    let active = true;
    void loadSelectionDetails(selectedClaimId).catch((error: unknown) => {
      if (active) {
        pushToast('error', error instanceof Error ? error.message : 'Could not load claim details.');
      }
    });
    return () => {
      active = false;
    };
  }, [loadSelectionDetails, pushToast, selectedClaimId, token]);

  const signIn = useCallback(
    async (companyCode: string, email: string, password: string) => {
      const response = asRecord(await login(companyCode, email, password));
      const data = asRecord(response.data ?? response);
      const accessToken = String(data.token ?? data.accessToken ?? data.jwt ?? data.jwtToken ?? '');
      if (!accessToken) throw new Error('The login response did not include a JWT token.');
      const authenticatedUser = normalizeUser(data.user);
      localStorage.setItem(AUTH_TOKEN_KEY, accessToken);
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(data.user));
      setUser(authenticatedUser);
      setToken(accessToken);
      navigate('dashboard');
      pushToast('success', `Signed in as ${authenticatedUser.name || authenticatedUser.email} (${authenticatedUser.role}).`);
    },
    [navigate, pushToast],
  );

  const signOutUser = useCallback(() => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    setToken('');
    setUser(null);
    setClaims([]);
    setHospitals([]);
    setStaffDirectory([]);
    setAuditEvents([]);
    setBillItems([]);
    setDocuments([]);
    navigate('login');
    pushToast('info', 'Signed out of ClaimFlow.');
  }, [navigate, pushToast]);

  const setSelectedClaimId = useCallback((id: string) => setSelectedClaimIdState(id), []);

  const registerNewClaim = useCallback(
    async (
      payload: {
        memberId: number;
        hospitalId: number;
        admissionDate: string;
        diagnosis: string;
        plannedTreatment: string;
      },
      initialFiles: { file: File; docType: BackendDocumentType }[],
    ) => {
      const created = normalizeClaims([await createClaim(payload)])[0];
      if (!created?.id) throw new Error('The claims API returned an invalid claim.');
      for (const item of initialFiles) {
        await uploadClaimDocument(created.id, item.docType, item.file);
      }
      await loadClaims();
      setSelectedClaimIdState(created.id);
      pushToast('success', `Claim ${created.claimNumber} registered successfully.`);
      return created;
    },
    [loadClaims, pushToast],
  );

  const updateClaimAdjudication = useCallback(
    async (
      claimId: string,
      updates: {
        stage: ClaimStage;
        approvedAmountRupees?: number;
        reason?: string;
      },
      auditTitle: string,
    ) => {
      await transitionClaim(claimId, {
        targetStage: mapUiStageToBackend(updates.stage),
        approvedAmountPaise:
          updates.approvedAmountRupees !== undefined
            ? rupeesToPaise(updates.approvedAmountRupees)
            : undefined,
        reason: updates.reason,
      });
      await loadClaims();
      await loadSelectionDetails(claimId);
      pushToast('success', auditTitle);
    },
    [loadClaims, loadSelectionDetails, pushToast],
  );

  const calculateBill = useCallback(
    async (
      claimId: string,
      items: BillLineItem[],
      parameters: {
        stayDays: number;
        roomRentPerDay: number;
        roomRentLimitPerDay?: number;
        apply?: boolean;
      },
    ) => {
      return calculateClaimBill(claimId, items, parameters);
    },
    [],
  );

  const saveBillItemsForClaim = useCallback(
    async (
      claimId: string,
      items: BillLineItem[],
      parameters: {
        stayDays: number;
        roomRentPerDay: number;
        roomRentLimitPerDay?: number;
      },
    ) => {
      const result = await calculateClaimBill(claimId, items, { ...parameters, apply: true });
      setBillItems(result.items);
      await loadClaims();
      await loadSelectionDetails(claimId);
      pushToast(
        'success',
        `Final bill saved & applied (Final Approved: ₹${Math.round(result.finalApprovedAmount).toLocaleString('en-IN')}).`,
      );
      return result;
    },
    [loadClaims, loadSelectionDetails, pushToast],
  );

  const searchMembers = useCallback(
    (field: 'memberCode' | 'mobile' | 'name', value: string) => searchMembersApi(field, value),
    [],
  );

  const addClaimDocument = useCallback(
    async (claimId: string, docType: BackendDocumentType, file: File) => {
      if (!claimId) {
        pushToast('warning', 'Select a claim before uploading documents.');
        return;
      }
      try {
        const uploaded = await uploadClaimDocument(claimId, docType, file);
        setDocuments((prev) => [...prev, uploaded]);
        pushToast('success', `${uploaded.fileName} uploaded (${uploaded.docType}).`);
      } catch (error) {
        pushToast('error', error instanceof Error ? error.message : 'Document upload failed.');
      }
    },
    [pushToast],
  );

  const downloadDocument = useCallback(
    async (claimId: string, docId: string, fileName: string) => {
      try {
        await downloadAuthenticatedBlob(
          `/api/claims/${encodeURIComponent(claimId)}/documents/${encodeURIComponent(docId)}/download`,
          fileName,
        );
      } catch (error) {
        pushToast('error', error instanceof Error ? error.message : 'Document download failed.');
      }
    },
    [pushToast],
  );

  const downloadAuthorisationPdf = useCallback(
    async (claimId: string) => {
      try {
        await downloadAuthenticatedBlob(
          `/api/claims/${encodeURIComponent(claimId)}/authorisation-letter.pdf`,
          `authorisation-letter-${claimId}.pdf`,
        );
        pushToast('success', 'Authorisation Letter PDF downloaded.');
      } catch (error) {
        pushToast('error', error instanceof Error ? error.message : 'PDF download failed.');
      }
    },
    [pushToast],
  );

  const downloadFinalBillPdf = useCallback(
    async (claimId: string) => {
      try {
        await downloadAuthenticatedBlob(
          `/api/claims/${encodeURIComponent(claimId)}/final-bill-sheet.pdf`,
          `final-bill-sheet-${claimId}.pdf`,
        );
        pushToast('success', 'Final Bill Processing Sheet PDF downloaded.');
      } catch (error) {
        pushToast('error', error instanceof Error ? error.message : 'PDF download failed.');
      }
    },
    [pushToast],
  );

  const verifyDocument = useCallback(
    async () => pushToast('info', 'Documents are magic-byte verified on upload by the backend.'),
    [pushToast],
  );
  const addStaffMember = useCallback(
    async () => pushToast('warning', 'Staff accounts are provisioned via database migrations / admin policy.'),
    [pushToast],
  );
  const toggleStaffStatus = useCallback(
    async () => pushToast('warning', 'User status updates require a dedicated admin mutation endpoint.'),
    [pushToast],
  );
  const deleteStaffMember = useCallback(
    async () => pushToast('warning', 'Users are never hard-deleted per audit policy.'),
    [pushToast],
  );
  const updateRbacCell = useCallback(
    async () => pushToast('info', 'RBAC policy is enforced server-side in ClaimStageMachine and SecurityConfig.'),
    [pushToast],
  );

  const selectedClaim = useMemo(
    () => claims.find((claim) => claim.id === selectedClaimId),
    [claims, selectedClaimId],
  );

  const value: ClaimFlowContextValue = {
    route,
    navigate,
    darkMode,
    toggleDarkMode: () => setDarkMode((previous) => !previous),
    language,
    setLanguage,
    role,
    user,
    sidebarOpen,
    setSidebarOpen,
    toggleSidebar: () => setSidebarOpen((previous) => !previous),
    authReady,
    isAuthenticated: Boolean(token),
    signIn,
    signOutUser,
    claims,
    hospitals,
    selectedClaimId,
    selectedClaim,
    setSelectedClaimId,
    auditEvents,
    billItems,
    documents,
    staffDirectory,
    rbacRules,
    searchMembers,
    registerNewClaim,
    updateClaimAdjudication,
    calculateBill,
    saveBillItemsForClaim,
    addClaimDocument,
    downloadDocument,
    downloadAuthorisationPdf,
    downloadFinalBillPdf,
    verifyDocument,
    addStaffMember,
    toggleStaffStatus,
    deleteStaffMember,
    updateRbacCell,
    uploadMembersCsv,
    getLoaderBatchRows,
    getLoaderBatchReport,
    toasts,
    pushToast,
    dismissToast,
  };

  return <ClaimFlowContext.Provider value={value}>{children}</ClaimFlowContext.Provider>;
}

export function useClaimFlow(): ClaimFlowContextValue {
  const context = useContext(ClaimFlowContext);
  if (!context) throw new Error('useClaimFlow must be used within ClaimFlowProvider');
  return context;
}
