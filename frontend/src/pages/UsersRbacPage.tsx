import { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { Icon } from '../components/Icon';
import { useClaimFlow } from '../context/ClaimFlowContext';
import { downloadCsv } from '../lib/format';
import type { RbacRule, UserRole } from '../types';

const ACCESS_CYCLE = ['Allow', 'View', 'Recommend', 'Own Insurer', '—'];

type RbacCol = keyof Pick<
  RbacRule,
  'adminAccess' | 'deskAccess' | 'moAccess' | 'seniorMoAccess' | 'accountsAccess' | 'insurerAccess'
>;

export function UsersRbacPage() {
  const {
    staffDirectory,
    rbacRules,
    addStaffMember,
    toggleStaffStatus,
    updateRbacCell,
    role,
    pushToast,
  } = useClaimFlow();

  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('All Branches');
  const [createOpen, setCreateOpen] = useState(false);

  const [newEmpId, setNewEmpId] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('Desk Executive');
  const [newBranch, setNewBranch] = useState('Hyderabad — Begumpet');
  const [newDept, setNewDept] = useState('Cashless Pre-Auth Desk');

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffDirectory.filter((s) => {
      const matchesBranch =
        branchFilter === 'All Branches' || s.branch.toLowerCase().includes(branchFilter.toLowerCase());
      const matchesQuery =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.employeeId.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q);
      return matchesBranch && matchesQuery;
    });
  }, [branchFilter, search, staffDirectory]);

  const handleExportCsv = () => {
    downloadCsv(
      'ClaimFlow-Staff-Directory.csv',
      ['Emp ID', 'User', 'Role', 'Branch', 'Department', 'Status'],
      filteredStaff.map((s) => [s.employeeId, s.fullName, s.role, s.branch, s.department, s.status]),
    );
    pushToast('success', 'Users CSV exported.');
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmpId.trim()) {
      pushToast('warning', 'Employee ID and full name are required.');
      return;
    }
    await addStaffMember({
      employeeId: newEmpId.trim(),
      fullName: newName.trim(),
      role: newRole,
      branch: newBranch,
      department: newDept,
      status: newRole === 'Insurer Viewer' ? 'Scoped' : 'Active',
    });
    setNewName('');
    setNewEmpId('');
    setCreateOpen(false);
  };

  const handleCyclePermission = (rule: RbacRule, field: RbacCol) => {
    if (role !== 'Administrator') {
      pushToast('warning', 'Only an administrator can modify the RBAC matrix.');
      return;
    }
    const currIdx = ACCESS_CYCLE.indexOf(rule[field]);
    const nextVal = ACCESS_CYCLE[(currIdx + 1) % ACCESS_CYCLE.length];
    void updateRbacCell(rule.id, field, nextVal);
  };

  const renderCellTone = (value: string) => {
    if (value === 'Allow') return 'text-success font-label';
    if (value === 'Recommend') return 'text-on-warning-container dark:text-warning font-label';
    return 'text-light-on-surface-variant dark:text-dark-on-surface-variant';
  };

  return (
    <AppShell
      topbarLeft={
        <h1 className="font-headline text-title-md sm:text-title-lg text-light-on-surface dark:text-dark-on-surface truncate">
          Users, Branches &amp; Role Permission Matrix
        </h1>
      }
      topbarRight={
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={handleExportCsv}
            className="hidden sm:inline-flex px-4 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-label text-label-lg whitespace-nowrap"
          >
            Export Users CSV
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm whitespace-nowrap"
          >
            + Create User
          </button>
        </div>
      }
    >
      <main className="p-gutter-lg flex flex-col gap-gutter-lg">
        {/* Users Directory */}
        <section className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Staff &amp; Insurer Directory ({staffDirectory.length} records)
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Branch assignment, department mapping, and JWT access status
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, Emp ID..."
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-1.5 font-body text-body-sm"
              />
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-1.5 font-body text-body-sm"
              >
                <option value="All Branches">All Branches</option>
                <option value="Hyderabad">Hyderabad — Begumpet</option>
                <option value="Begumpet">Begumpet HQ</option>
                <option value="Bengaluru">Bengaluru</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <tr>
                  <th className="px-4 py-3 font-label text-label-sm">Emp ID</th>
                  <th className="px-4 py-3 font-label text-label-sm">User</th>
                  <th className="px-4 py-3 font-label text-label-sm">Role</th>
                  <th className="px-4 py-3 font-label text-label-sm">Branch &amp; Dept</th>
                  <th className="px-4 py-3 font-label text-label-sm">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                {filteredStaff.map((staff) => (
                  <tr key={staff.id}>
                    <td className="px-4 py-3 font-mono text-light-primary dark:text-dark-primary whitespace-nowrap">
                      {staff.employeeId}
                    </td>
                    <td className="px-4 py-3 font-label whitespace-nowrap">{staff.fullName}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{staff.role}</td>
                    <td className="px-4 py-3">
                      {staff.branch} • {staff.department}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void toggleStaffStatus(staff.id)}
                        title="Click to toggle status"
                        className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                          staff.status === 'Active'
                            ? 'bg-success-container text-on-success-container'
                            : staff.status === 'Scoped'
                              ? 'bg-info-container text-on-info-container'
                              : 'bg-light-surface-container-high text-light-on-surface-variant'
                        }`}
                      >
                        {staff.status}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* RBAC Permission Matrix */}
        <section className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div>
            <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Enterprise RBAC Permission Matrix
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Controls Dynamic Sidebar, Action Buttons, and Backend API Endpoints (click any cell as
              Administrator to cycle access)
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <tr>
                  <th className="px-4 py-3 font-label text-label-sm">Capability / API Scope</th>
                  <th className="px-4 py-3 font-label text-label-sm text-center">Admin</th>
                  <th className="px-4 py-3 font-label text-label-sm text-center">Desk Exec</th>
                  <th className="px-4 py-3 font-label text-label-sm text-center">Medical Officer</th>
                  <th className="px-4 py-3 font-label text-label-sm text-center">Sr. MO</th>
                  <th className="px-4 py-3 font-label text-label-sm text-center">Accounts</th>
                  <th className="px-4 py-3 font-label text-label-sm text-center">Insurer Viewer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                {rbacRules.map((rule) => (
                  <tr key={rule.id}>
                    <td className="px-4 py-3 font-label">{rule.capability}</td>
                    {(
                      [
                        'adminAccess',
                        'deskAccess',
                        'moAccess',
                        'seniorMoAccess',
                        'accountsAccess',
                        'insurerAccess',
                      ] as RbacCol[]
                    ).map((col) => (
                      <td key={col} className="px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleCyclePermission(rule, col)}
                          className={`px-2 py-1 rounded-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors whitespace-nowrap ${renderCellTone(
                            rule[col],
                          )}`}
                        >
                          {rule[col]}
                        </button>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Create User Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-gutter-md"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Add Staff or Insurer Viewer
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close"
                className="text-light-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <form onSubmit={(e) => void handleCreateUser(e)} className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Employee ID</span>
                <input
                  type="text"
                  value={newEmpId}
                  onChange={(e) => setNewEmpId(e.target.value)}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2 font-mono text-mono-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Full Name</span>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Dr. Anjali Nair"
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Role</span>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2 font-body text-body-md"
                >
                  <option>Desk Executive</option>
                  <option>Medical Officer</option>
                  <option>Senior Medical Officer</option>
                  <option>Accounts</option>
                  <option>Insurer Viewer</option>
                  <option>Administrator</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Branch</span>
                <select
                  value={newBranch}
                  onChange={(e) => setNewBranch(e.target.value)}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2 font-body text-body-md"
                >
                  <option>Hyderabad — Begumpet</option>
                  <option>Begumpet HQ</option>
                  <option>Bengaluru</option>
                  <option>Chennai</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Department</span>
                <input
                  type="text"
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value)}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2 font-body text-body-md"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-sm"
                >
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
