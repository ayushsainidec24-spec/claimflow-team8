import { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { Icon } from '../components/Icon';
import { useClaimFlow } from '../context/ClaimFlowContext';
import { formatINR } from '../lib/format';
import type { ClaimStage } from '../types';

function stageBadgeClass(stage: ClaimStage): string {
  switch (stage) {
    case 'Finally Approved':
    case 'Initial Approval':
    case 'Closed':
      return 'bg-success-container text-on-success-container';
    case 'Query Raised':
    case 'Enhancement':
      return 'bg-warning-container text-on-warning-container';
    case 'Denied':
      return 'bg-light-error-container text-light-on-error-container';
    default:
      return 'bg-info-container text-on-info-container';
  }
}

export function DashboardPage() {
  const { role, user, claims, navigate } = useClaimFlow();
  const [stageFilter, setStageFilter] = useState<'All' | ClaimStage>('All');
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  const trendMonths = useMemo(() => {
    const buckets = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(1);
      date.setMonth(date.getMonth() - (6 - index));
      const month = date.toLocaleString('en', { month: 'short' });
      const matching = claims.filter((claim) => {
        const created = new Date(claim.createdAtIso);
        return !Number.isNaN(created.valueOf()) &&
          created.getFullYear() === date.getFullYear() &&
          created.getMonth() === date.getMonth();
      });
      return {
        month,
        registered: matching.length,
        approved: matching.filter((claim) => claim.stage === 'Finally Approved').length,
        x: 50 + index * 90,
      };
    });
    const max = Math.max(1, ...buckets.map((bucket) => bucket.registered));
    return buckets.map((bucket) => ({
      ...bucket,
      yReg: 170 - (bucket.registered / max) * 110,
      yApp: 170 - (bucket.approved / max) * 110,
    }));
  }, [claims]);

  const visibleClaims = useMemo(() => {
    const roleScoped =
      role === 'Insurer Viewer'
        ? claims.filter((c) => c.insurer.toLowerCase().includes('star health'))
        : claims;
    if (stageFilter === 'All') return roleScoped;
    return roleScoped.filter((c) => c.stage === stageFilter);
  }, [claims, role, stageFilter]);

  const pendingCount = claims.filter((claim) =>
    ['Registered', 'Under Review', 'Query Raised'].includes(claim.stage),
  ).length;
  const approvedCount = claims.filter((claim) =>
    ['Finally Approved', 'Initial Approval'].includes(claim.stage),
  ).length;
  const deniedCount = claims.filter((claim) => claim.stage === 'Denied').length;
  const enhancementCount = claims.filter((claim) => claim.stage === 'Enhancement').length;
  const closedCount = claims.filter((claim) => claim.stage === 'Closed').length;
  const today = new Date().toISOString().slice(0, 10);
  const todayCount = claims.filter((claim) =>
    (claim.createdAtIso || claim.admissionDate).startsWith(today),
  ).length;
  const approvedTotal = claims.reduce(
    (sum, claim) => sum + (claim.finalApprovedAmount || claim.initialApprovedAmount),
    0,
  );
  const trend = trendMonths.map((month) => `${month.x},${month.yReg}`).join(' ');
  const approvedTrend = trendMonths.map((month) => `${month.x},${month.yApp}`).join(' ');
  const activePoint =
    (hoveredMonthIdx !== null ? trendMonths[hoveredMonthIdx] : trendMonths[trendMonths.length - 1]) ??
    trendMonths[trendMonths.length - 1];
  const insurers = useMemo(() => {
    const grouped = new Map<string, { claims: number; approved: number }>();
    for (const claim of claims) {
      const current = grouped.get(claim.insurer) || { claims: 0, approved: 0 };
      current.claims++;
      current.approved += claim.finalApprovedAmount || claim.initialApprovedAmount;
      grouped.set(claim.insurer, current);
    }
    return Array.from(grouped, ([name, values]) => ({ name, ...values })).slice(0, 3);
  }, [claims]);

  const regPoints = trend;
  const appPoints = approvedTrend;

  return (
    <AppShell>
      {/* Breadcrumb + Role Banner */}
      <div className="px-gutter-lg pt-gutter-lg flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <button type="button" onClick={() => navigate('landing')} className="hover:underline">
            ClaimFlow
          </button>
          <Icon name="chevron_right" className="text-[16px]" />
          <span className="font-label text-light-on-surface dark:text-dark-on-surface">
            Enterprise Dashboard
          </span>
        </div>
        <div className="px-3 py-1 rounded-full bg-info-container text-on-info-container font-label text-label-sm">
          {user?.name ? `${user.name} · ${role}` : role}
        </div>
      </div>

      <main className="p-gutter-lg flex flex-col gap-gutter-lg">
        {/* 6 KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-gutter-md">
          <article className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md shadow-sm">
            <div className="flex items-center justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="font-label text-label-sm">Today&apos;s Claims</span>
              <Icon name="today" className="text-light-primary dark:text-dark-primary text-[20px]" />
            </div>
            <div className="mt-2 font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {todayCount}
            </div>
            <div className="mt-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Based on loaded claims</div>
          </article>

          <article className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md shadow-sm">
            <div className="flex items-center justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="font-label text-label-sm">Pending Claims</span>
              <Icon name="pending_actions" className="text-warning text-[20px]" />
            </div>
            <div className="mt-2 font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {pendingCount}
            </div>
            <div className="mt-1 font-body text-body-sm text-on-warning-container dark:text-warning">
              Open claims requiring action
            </div>
          </article>

          <article className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md shadow-sm">
            <div className="flex items-center justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="font-label text-label-sm">Approved Claims</span>
              <Icon name="check_circle" className="text-success text-[20px]" />
            </div>
            <div className="mt-2 font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {approvedCount.toLocaleString('en-IN')}
            </div>
            <div className="mt-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {formatINR(approvedTotal)} approved
            </div>
          </article>

          <article className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md shadow-sm">
            <div className="flex items-center justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="font-label text-label-sm">Denied Claims</span>
              <Icon name="cancel" className="text-light-error text-[20px]" />
            </div>
            <div className="mt-2 font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {deniedCount}
            </div>
            <div className="mt-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Denied claims
            </div>
          </article>

          <article className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md shadow-sm">
            <div className="flex items-center justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="font-label text-label-sm">Enhancements</span>
              <Icon name="trending_up" className="text-info text-[20px]" />
            </div>
            <div className="mt-2 font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {enhancementCount}
            </div>
            <div className="mt-1 font-body text-body-sm text-on-info-container dark:text-dark-primary">
              Enhancement claims
            </div>
          </article>

          <article className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md shadow-sm">
            <div className="flex items-center justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="font-label text-label-sm">Closed Claims</span>
              <Icon name="inventory_2" className="text-light-on-surface-variant dark:text-dark-on-surface-variant text-[20px]" />
            </div>
            <div className="mt-2 font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {closedCount.toLocaleString('en-IN')}
            </div>
            <div className="mt-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              15-day reopen rule
            </div>
          </article>
        </section>

        {/* Charts Row: Claims Trend + Approval Ratio */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
          <div className="lg:col-span-8 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Monthly Cashless Claims Trend
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Registered (                  {activePoint.registered.toLocaleString('en-IN')}) vs Finally Approved (
                  {activePoint.approved.toLocaleString('en-IN')}) in {activePoint.month} 2026
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums">
                {claims.length ? `${pendingCount} open` : 'No claims loaded'}
              </span>
            </div>

            <svg
              viewBox="0 0 640 200"
              className="w-full h-48"
              role="img"
              aria-label="Claims Trend Chart"
            >
              <line x1="40" y1="170" x2="620" y2="170" stroke="currentColor" strokeOpacity="0.15" />
              <line
                x1="40"
                y1="115"
                x2="620"
                y2="115"
                stroke="currentColor"
                strokeOpacity="0.1"
                strokeDasharray="4 4"
              />
              <line
                x1="40"
                y1="60"
                x2="620"
                y2="60"
                stroke="currentColor"
                strokeOpacity="0.1"
                strokeDasharray="4 4"
              />
              <polyline
                fill="none"
                stroke="#1565C0"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={regPoints}
              />
              <polyline
                fill="none"
                stroke="#2E7D32"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={appPoints}
              />
              {trendMonths.map((m, idx) => (
                <g
                  key={m.month}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredMonthIdx(idx)}
                  onMouseLeave={() => setHoveredMonthIdx(null)}
                >
                  <rect x={m.x - 30} y={20} width={60} height={175} fill="transparent" />
                  <circle
                    cx={m.x}
                    cy={m.yReg}
                    r={hoveredMonthIdx === idx || (hoveredMonthIdx === null && idx === 6) ? 6 : 3}
                    fill="#1565C0"
                  />
                  <circle
                    cx={m.x}
                    cy={m.yApp}
                    r={hoveredMonthIdx === idx || (hoveredMonthIdx === null && idx === 6) ? 6 : 3}
                    fill="#2E7D32"
                  />
                  <text
                    x={m.x}
                    y="190"
                    textAnchor="middle"
                    fontSize="11"
                    fill="currentColor"
                    opacity={hoveredMonthIdx === idx ? 1 : 0.6}
                  >
                    {m.month}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <div className="lg:col-span-4 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Approval &amp; Deduction Mix
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Release 1.0 rule-based adjudication
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex justify-between font-body text-body-sm">
                <span>Approved amount</span>
                <span className="font-mono tabular-nums">{formatINR(approvedTotal)}</span>
              </div>
              <div className="flex justify-between font-body text-body-sm">
                <span>Pending estimates</span>
                <span className="font-mono tabular-nums">
                  {formatINR(
                    claims
                      .filter((claim) => ['Registered', 'Under Review', 'Query Raised'].includes(claim.stage))
                      .reduce((sum, claim) => sum + claim.estimatedAmount, 0),
                  )}
                </span>
              </div>
            </div>
            <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between font-body text-body-sm">
              <span>Claims from REST API</span>
              <span className="font-mono text-success">{claims.length}</span>
            </div>
          </div>
        </section>

        {/* Bottom Grid: Live Cashless Queue + Top Partner Insurers */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
          <div className="lg:col-span-8 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Priority Cashless Queue (1-Hr SLA)
                </h2>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Begumpet Cashless Desk
                </span>
              </div>
              <select
                aria-label="Filter stage"
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as 'All' | ClaimStage)}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-1.5 font-body text-body-sm"
              >
                <option value="All">All Stages</option>
                <option value="Registered">Registered</option>
                <option value="Under Review">Under Review</option>
                <option value="Query Raised">Query Raised</option>
                <option value="Initial Approval">Initial Approval</option>
                <option value="Finally Approved">Finally Approved</option>
                <option value="Denied">Denied</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="border-b border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <tr>
                    <th className="py-2.5 pr-4 font-label text-label-sm">Claim ID</th>
                    <th className="py-2.5 pr-4 font-label text-label-sm">Member &amp; Corporate</th>
                    <th className="py-2.5 pr-4 font-label text-label-sm">Hospital</th>
                    <th className="py-2.5 pr-4 font-label text-label-sm">Stage</th>
                    <th className="py-2.5 text-right font-label text-label-sm">Estimate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-md">
                  {visibleClaims.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-6 text-center text-light-on-surface-variant dark:text-dark-on-surface-variant font-body text-body-sm"
                      >
                        No claims match the selected stage filter.
                      </td>
                    </tr>
                  ) : (
                    visibleClaims.map((claim) => (
                      <tr
                        key={claim.id}
                        onClick={() => navigate('claim-details', claim.id)}
                        className="hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer transition-colors"
                      >
                        <td className="py-3 pr-4 font-mono text-mono-md text-light-primary dark:text-dark-primary tabular-nums whitespace-nowrap">
                          {claim.claimNumber}
                        </td>
                        <td className="py-3 pr-4">
                          {claim.memberName} • {claim.corporate.replace(' Pvt Ltd', '').replace(' India', '')}
                        </td>
                        <td className="py-3 pr-4">{claim.hospital.replace('Hospitals, ', '')}</td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${stageBadgeClass(
                              claim.stage,
                            )}`}
                          >
                            {claim.stage}
                          </span>
                        </td>
                        <td className="py-3 text-right font-mono text-mono-md tabular-nums whitespace-nowrap">
                          {formatINR(claim.estimatedAmount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-4 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Top Partner Insurers
            </h2>
            <div className="flex flex-col gap-3">
              {insurers.map((ins) => (
                <div
                  key={ins.name}
                  className="flex items-center justify-between p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container"
                >
                  <div>
                    <div className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                      {ins.name}
                    </div>
                    <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {ins.claims} claims
                    </div>
                  </div>
                  <span className="font-mono text-mono-md text-light-primary dark:text-dark-primary tabular-nums">
                    {formatINR(ins.approved)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </AppShell>
  );
}
