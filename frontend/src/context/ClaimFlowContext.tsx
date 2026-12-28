import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AUTH_TOKEN_KEY,
  AUTH_USER_KEY,
  calculateClaimBill,
  createClaim,
  getClaim,
  getClaimHistory,
  getClaims,
  getLoaderBatchReport,
  getLoaderBatchRows,
  login,
  normalizeBillCalculation,
  normalizeClaims,
  normalizeHistory,
  searchMembers as searchMembersApi,
  transitionClaim,
  uploadMembersCsv,
} from '../lib/api';
import type {
  AppRoute,
  AuditEvent,
  BillCalculationResult,
  BillLineItem,
  CashlessClaim,
  ClaimDocument,
  ClaimStage,
  LanguageCode,
  MemberLookupRecord,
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

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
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
  const allowedRoles: UserRole[] = [
    'Administrator',
    'Desk Executive',
    'Medical Officer',
    'Senior Medical Officer',
    'Accounts',
    'Insurer Viewer',
  ];
  const role = String(data.role ?? '');
  if (!allowedRoles.includes(role as UserRole)) {
    throw new Error('The login response contains an unsupported user role.');
  }
  return {
    id: String(data.id ?? data.userId ?? ''),
    name: String(data.name ?? data.fullName ?? data.displayName ?? ''),
    email: String(data.email ?? ''),
    role: role as UserRole,
    branch: String(data.branch ?? ''),
    department: String(data.department ?? ''),
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function toList<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  const data = asRecord(value);
  if (Array.isArray(data.content)) return data.content as T[];
  if (Array.isArray(data.rows)) return data.rows as T[];
  if (Array.isArray(data.items)) return data.items as T[];
  return [];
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
    claimData: Omit<CashlessClaim, 'id' | 'claimNumber' | 'ownerId' | 'createdAtIso' | 'updatedAtIso'>,
    initialFiles: { fileName: string; sizeLabel: string; docType: string }[],
  ) => Promise<CashlessClaim>;
  updateClaimAdjudication: (
    claimId: string,
    updates: {
      stage?: ClaimStage;
      initialApprovedAmount?: number;
      finalApprovedAmount?: number;
      availableFloater?: number;
      slaPaused?: boolean;
      denialReason?: string;
      notes?: string;
    },
    auditTitle: string,
    auditDetail: string,
  ) => Promise<void>;
  calculateBill: (
    claimId: string,
    items: BillLineItem[],
    parameters: { coPayPercent: number; roomRentLimitPerDay: number; roomRentPerDay: number },
  ) => Promise<BillCalculationResult>;
  saveBillItemsForClaim: (
    claimId: string,
    items: BillLineItem[],
    parameters: { coPayPercent: number; roomRentLimitPerDay: number; roomRentPerDay: number },
  ) => Promise<BillCalculationResult>;
  addClaimDocument: (
    claimId: string,
    docMeta: { fileName: string; docType: string; sizeLabel: string; notes: string },
  ) => Promise<void>;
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
  const [selectedClaimId, setSelectedClaimIdState] = useState('');
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [billItems, setBillItems] = useState<BillLineItem[]>([]);
  const [documents] = useState<ClaimDocument[]>([]);
  const [staffDirectory] = useState<StaffDirectoryEntry[]>([]);
  const [rbacRules] = useState<RbacRule[]>([]);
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
    setSelectedClaimIdState((current) => current || loaded[0]?.id || '');
    return loaded;
  }, []);

  useEffect(() => {
    if (!token) {
      setAuthReady(true);
      setClaims([]);
      setSelectedClaimIdState('');
      setAuditEvents([]);
      setBillItems([]);
      return;
    }
    let active = true;
    void loadClaims()
      .catch((error: unknown) => {
        if (active) pushToast('error', error instanceof Error ? error.message : 'Could not load claims.');
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
    };
  }, [loadClaims, pushToast, token]);

  useEffect(() => {
    if (!token || !selectedClaimId) {
      setAuditEvents([]);
      setBillItems([]);
      return;
    }
    let active = true;
    const loadSelection = async () => {
      try {
        const [detailResponse, historyResponse] = await Promise.all([
          getClaim(selectedClaimId),
          getClaimHistory(selectedClaimId),
        ]);
        if (!active) return;
        const root = asRecord(detailResponse);
        const detail = asRecord(root.data ?? detailResponse);
        const claimPayload = detail.claim ?? detail;
        const [claim] = normalizeClaims([claimPayload]);
        if (claim) {
          setClaims((previous) =>
            previous.some((item) => item.id === claim.id)
              ? previous.map((item) => (item.id === claim.id ? claim : item))
              : [claim, ...previous],
          );
        }
        setAuditEvents(normalizeHistory(historyResponse, selectedClaimId));
        setBillItems(toList<BillLineItem>(detail.billItems ?? asRecord(claimPayload).billItems));
      } catch (error) {
        if (active) {
          pushToast('error', error instanceof Error ? error.message : 'Could not load claim details.');
        }
      }
    };
    void loadSelection();
    return () => {
      active = false;
    };
  }, [pushToast, selectedClaimId, token]);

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
      pushToast('success', `Signed in as ${authenticatedUser.name || authenticatedUser.email}.`);
    },
    [navigate, pushToast],
  );

  const signOutUser = useCallback(() => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    setToken('');
    setUser(null);
    setClaims([]);
    setAuditEvents([]);
    setBillItems([]);
    navigate('login');
    pushToast('info', 'Signed out of ClaimFlow.');
  }, [navigate, pushToast]);

  const setSelectedClaimId = useCallback((id: string) => setSelectedClaimIdState(id), []);

  const registerNewClaim = useCallback(
    async (
      claimData: Omit<CashlessClaim, 'id' | 'claimNumber' | 'ownerId' | 'createdAtIso' | 'updatedAtIso'>,
      initialFiles: { fileName: string; sizeLabel: string; docType: string }[],
    ) => {
      const created = normalizeClaims(
        await createClaim({ ...claimData, documents: initialFiles }),
      )[0];
      if (!created?.id) throw new Error('The claims API returned an invalid claim.');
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
        stage?: ClaimStage;
        initialApprovedAmount?: number;
        finalApprovedAmount?: number;
        availableFloater?: number;
        slaPaused?: boolean;
        denialReason?: string;
        notes?: string;
      },
      auditTitle: string,
      auditDetail: string,
    ) => {
      await transitionClaim(claimId, { ...updates, auditTitle, auditDetail });
      await loadClaims();
      const history = await getClaimHistory(claimId);
      setAuditEvents(normalizeHistory(history, claimId));
      pushToast('success', auditTitle);
    },
    [loadClaims, pushToast],
  );

  const calculateBill = useCallback(
    async (
      claimId: string,
      items: BillLineItem[],
      parameters: { coPayPercent: number; roomRentLimitPerDay: number; roomRentPerDay: number },
    ) => {
      const result = normalizeBillCalculation(await calculateClaimBill(claimId, items, parameters));
      setBillItems(result.items);
      return result;
    },
    [],
  );

  const saveBillItemsForClaim = useCallback(
    async (
      claimId: string,
      items: BillLineItem[],
      parameters: { coPayPercent: number; roomRentLimitPerDay: number; roomRentPerDay: number },
    ) => {
      const result = await calculateBill(claimId, items, parameters);
      await transitionClaim(claimId, {
        stage: 'Finally Approved',
        finalApprovedAmount: result.finalApprovedAmount,
      });
      await loadClaims();
      const history = await getClaimHistory(claimId);
      setAuditEvents(normalizeHistory(history, claimId));
      pushToast(
        'success',
        `Final bill approved at ₹${Math.round(result.finalApprovedAmount).toLocaleString('en-IN')}.`,
      );
      return result;
    },
    [calculateBill, loadClaims, pushToast],
  );

  const searchMembers = useCallback(
    (field: 'memberCode' | 'mobile' | 'name', value: string) => searchMembersApi(field, value),
    [],
  );

  const addClaimDocument = useCallback(
    async () => pushToast('warning', 'Document upload is not available until a backend endpoint is provided.'),
    [pushToast],
  );
  const verifyDocument = useCallback(
    async () => pushToast('warning', 'Document verification is not available until a backend endpoint is provided.'),
    [pushToast],
  );
  const addStaffMember = useCallback(
    async () => pushToast('warning', 'Staff management is not available until a backend endpoint is provided.'),
    [pushToast],
  );
  const toggleStaffStatus = useCallback(
    async () => pushToast('warning', 'Staff management is not available until a backend endpoint is provided.'),
    [pushToast],
  );
  const deleteStaffMember = useCallback(
    async () => pushToast('warning', 'Staff management is not available until a backend endpoint is provided.'),
    [pushToast],
  );
  const updateRbacCell = useCallback(
    async () => pushToast('warning', 'RBAC management is not available until a backend endpoint is provided.'),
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
