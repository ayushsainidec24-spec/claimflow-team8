import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { Icon } from '../components/Icon';
import { useClaimFlow } from '../context/ClaimFlowContext';
import { formatDisplayDateTime, formatINR, downloadTextFile } from '../lib/format';
import type { ClaimStage } from '../types';

const PIPELINE_STAGES: { num: number; label: string; stages: ClaimStage[] }[] = [
  { num: 1, label: '1. Registered', stages: ['Registered'] },
  { num: 2, label: '2. Under Review', stages: ['Under Review', 'Query Raised'] },
  { num: 3, label: '3. Initial Approval', stages: ['Initial Approval'] },
  { num: 4, label: '4. Enhancement', stages: ['Enhancement'] },
  { num: 5, label: '5. Final Bill', stages: ['Final Bill', 'Finally Approved'] },
  { num: 6, label: '6. Closed', stages: ['Closed', 'Denied'] },
];

function getPipelineIndex(stage: ClaimStage): number {
  const idx = PIPELINE_STAGES.findIndex((p) => p.stages.includes(stage));
  return idx >= 0 ? idx : 1;
}

export function ClaimDetailsPage() {
  const {
    claims,
    selectedClaim,
    setSelectedClaimId,
    auditEvents,
    updateClaimAdjudication,
    navigate,
    role,
    pushToast,
  } = useClaimFlow();

  const [approvedInput, setApprovedInput] = useState('');
  const [denialReason, setDenialReason] = useState('');
  const [notes, setNotes] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    if (!selectedClaim) return;
    setApprovedInput(selectedClaim.initialApprovedAmount ? String(selectedClaim.initialApprovedAmount) : '');
    setDenialReason(selectedClaim.denialReason || '');
    setNotes(selectedClaim.notes || '');
  }, [selectedClaim]);

  const claimEvents = useMemo(
    () => auditEvents.filter((e) => e.claimId === selectedClaim?.id),
    [auditEvents, selectedClaim?.id],
  );

  const submitTransition = async (
    claimId: string,
    updates: Parameters<typeof updateClaimAdjudication>[1],
    title: string,
    detail: string,
  ) => {
    try {
      await updateClaimAdjudication(claimId, updates, title, detail);
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'Claim transition failed.');
    }
  };

  if (!selectedClaim) {
    return (
      <AppShell>
        <main className="p-gutter-lg">
          <div className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant p-gutter-xl text-center">
            No claims available yet. Register your first cashless claim.
          </div>
        </main>
      </AppShell>
    );
  }

  const activeIndex = getPipelineIndex(selectedClaim.stage);
  const canAdjudicate = role === 'Medical Officer' || role === 'Senior Medical Officer' || role === 'Administrator';
  const canDeny = role === 'Senior Medical Officer' || role === 'Administrator';

  const handleApproveInitial = async () => {
    if (!canAdjudicate) {
      pushToast('warning', `Role "${role}" cannot approve initial holds.`);
      return;
    }
    const amt = Math.max(0, Number(approvedInput.replace(/[^0-9.]/g, '')) || 0);
    if (amt > 200000 && !canDeny) {
      pushToast('warning', 'Approvals above ₹2,00,000 require Senior Medical Officer.');
      return;
    }
    const nextFloater = Math.max(0, selectedClaim.totalSumInsured - amt);
    await submitTransition(
      selectedClaim.id,
      {
        stage: 'Initial Approval',
        initialApprovedAmount: amt,
        availableFloater: nextFloater,
        slaPaused: false,
        notes,
      },
      `Initial Approval Hold (${formatINR(amt)})`,
      `Atomic floater lock updated to ${formatINR(nextFloater)} available`,
    );
  };

  const handleRaiseQuery = async () => {
    if (!canAdjudicate) {
      pushToast('warning', `Role "${role}" cannot raise clinical queries.`);
      return;
    }
    await submitTransition(
      selectedClaim.id,
      { stage: 'Query Raised', slaPaused: true, notes },
      'Query Raised — SLA Clock Paused',
      notes.slice(0, 140) || 'Requested additional clinical documentation from hospital desk',
    );
  };

  const handleDeny = async () => {
    if (!canDeny) {
      pushToast('warning', 'Only Senior Medical Officer can issue claim denials.');
      return;
    }
    if (!denialReason) {
      pushToast('warning', 'Please select a fixed denial reason first.');
      return;
    }
    await submitTransition(
      selectedClaim.id,
      { stage: 'Denied', denialReason, slaPaused: false, notes },
      `Claim Denied — ${denialReason}`,
      'Escalation letter queued for hospital & member notification',
    );
  };

  const handleDownloadAuthPdf = () => {
    const content = [
      'CLAIMFLOW — CASHLESS AUTHORISATION LETTER',
      '========================================',
      `Claim Number: ${selectedClaim.claimNumber}`,
      `Stage: ${selectedClaim.stage}`,
      `Patient: ${selectedClaim.memberName} (${selectedClaim.memberId})`,
      `Corporate: ${selectedClaim.corporate}`,
      `Policy: ${selectedClaim.policyNumber} | ${selectedClaim.insurer}`,
      `Hospital: ${selectedClaim.hospital}`,
      `Treating Doctor: ${selectedClaim.treatingDoctor}`,
      `Diagnosis: ${selectedClaim.diagnosis}`,
      `Estimated Amount: ${formatINR(selectedClaim.estimatedAmount)}`,
      `Initial Approved: ${formatINR(selectedClaim.initialApprovedAmount)}`,
      `Final Approved: ${formatINR(selectedClaim.finalApprovedAmount)}`,
      `Notes: ${selectedClaim.notes}`,
    ].join('\n');
    downloadTextFile(`${selectedClaim.claimNumber}-Authorisation.txt`, content);
    pushToast('success', 'Authorisation summary downloaded.');
  };

  return (
    <AppShell
      topbarLeft={
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select claim"
            value={selectedClaim.id}
            onChange={(e) => setSelectedClaimId(e.target.value)}
            className="font-mono text-title-md sm:text-title-lg text-light-primary dark:text-dark-primary tabular-nums bg-transparent border border-transparent hover:border-light-outline-variant rounded-md px-1.5 py-0.5 outline-none"
          >
            {claims.map((c) => (
              <option key={c.id} value={c.id} className="text-light-on-surface bg-light-surface">
                {c.claimNumber}
              </option>
            ))}
          </select>
          <span
            className={`px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${
              selectedClaim.stage === 'Denied'
                ? 'bg-light-error-container text-light-on-error-container'
                : selectedClaim.stage === 'Query Raised'
                  ? 'bg-warning-container text-on-warning-container'
                  : selectedClaim.stage === 'Finally Approved' ||
                      selectedClaim.stage === 'Initial Approval'
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-info-container text-on-info-container'
            }`}
          >
            {selectedClaim.stage}
          </span>
        </div>
      }
      topbarRight={
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => navigate('final-bill', selectedClaim.id)}
            className="hidden sm:inline-flex px-4 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-label text-label-lg text-light-primary dark:text-dark-primary whitespace-nowrap"
          >
            Open Final Bill Grid
          </button>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm whitespace-nowrap"
          >
            Download Auth PDF
          </button>
        </div>
      }
    >
      <main className="p-gutter-lg flex flex-col gap-gutter-lg">
        {/* Sequential Stage Tracker */}
        <section className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md shadow-sm overflow-x-auto">
          <div className="flex items-center justify-between min-w-[780px] gap-2">
            {PIPELINE_STAGES.map((p, idx) => {
              const completed = idx < activeIndex;
              const current = idx === activeIndex;
              return (
                <div key={p.num} className="flex items-center flex-1 gap-2">
                  <div
                    className={`flex-1 p-2 rounded-md text-center font-label text-label-sm whitespace-nowrap ${
                      current
                        ? 'bg-light-primary text-light-on-primary'
                        : completed
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {p.label}
                  </div>
                  {idx < PIPELINE_STAGES.length - 1 && (
                    <Icon
                      name="arrow_forward"
                      className="text-light-on-surface-variant dark:text-dark-on-surface-variant text-[18px] shrink-0"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Summary Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
          <article className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-2">
            <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Patient Summary
            </div>
            <div className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              {selectedClaim.memberName} ({selectedClaim.genderAge})
            </div>
            <div className="font-mono text-mono-md text-light-primary dark:text-dark-primary">
              {selectedClaim.memberId} • {selectedClaim.relation}
            </div>
            <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {selectedClaim.corporate} • Admitted: {selectedClaim.admissionDate}
            </div>
          </article>

          <article className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-2">
            <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Hospital Summary
            </div>
            <div className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              {selectedClaim.hospital}
            </div>
            <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Treating: {selectedClaim.treatingDoctor}
            </div>
            <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {selectedClaim.roomCategory} • Est: {formatINR(selectedClaim.estimatedAmount)}
            </div>
          </article>

          <article className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-2">
            <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Policy &amp; Insurer
            </div>
            <div className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              {selectedClaim.insurer}
            </div>
            <div className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">
              {selectedClaim.policyNumber}
            </div>
            <div className="font-body text-body-sm text-success font-label tabular-nums">
              Available Floater: {formatINR(selectedClaim.availableFloater)}
            </div>
          </article>
        </section>

        {/* Medical Officer Adjudication Panel + Audit Timeline */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
          <div className="lg:col-span-7 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Medical Officer Adjudication
              </h2>
              <span className="font-mono text-mono-md text-on-warning-container dark:text-warning tabular-nums">
                1-Hr Clock: {selectedClaim.slaMinutesElapsed}m 14s elapsed
                {selectedClaim.slaPaused ? ' (PAUSED)' : ''}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg">Initial Approved Amount (₹)</span>
                <input
                  type="number"
                  min={0}
                  value={approvedInput}
                  onChange={(e) => setApprovedInput(e.target.value)}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-mono text-mono-md tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg">Denial Reason (Senior MO Only)</span>
                <select
                  value={denialReason}
                  onChange={(e) => setDenialReason(e.target.value)}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                >
                  <option value="">Select fixed reason if denying...</option>
                  <option value="Pre-existing disease waiting period">
                    Pre-existing disease waiting period
                  </option>
                  <option value="Member not in force on admission date">
                    Member not in force on admission date
                  </option>
                  <option value="Non-network hospital admission">
                    Non-network hospital admission
                  </option>
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg">
                Clinical &amp; Adjudication Notes (Immutable)
              </span>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md"
              />
            </label>

            <div className="flex flex-wrap items-center gap-gutter-sm pt-2">
              <button
                type="button"
                onClick={() => void handleApproveInitial()}
                className="px-5 py-2.5 rounded-md bg-success text-on-success font-label text-label-lg shadow-sm hover:opacity-95"
              >
                Approve Initial Hold
              </button>
              <button
                type="button"
                onClick={() => void handleRaiseQuery()}
                className="px-5 py-2.5 rounded-md bg-warning-container text-on-warning-container font-label text-label-lg hover:opacity-95"
              >
                Raise Query (Pause SLA)
              </button>
              <button
                type="button"
                onClick={() => void handleDeny()}
                className="px-5 py-2.5 rounded-md bg-light-error text-light-on-error font-label text-label-lg hover:opacity-95"
              >
                Deny Claim (Sr. MO)
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Immutable Audit Timeline
            </h2>
            <div className="flex flex-col gap-4 border-l-2 border-light-primary-container dark:border-dark-primary-container pl-4">
              {claimEvents.length === 0 ? (
                <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No audit events recorded yet for this claim.
                </div>
              ) : (
                claimEvents.map((ev) => (
                  <div key={ev.id}>
                    <div className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                      {ev.title}
                    </div>
                    <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {ev.actorName} • {ev.branch} • {ev.detail || formatDisplayDateTime(ev.createdAtIso)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Authorisation Letter Modal */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-gutter-md no-print"
          onClick={() => setAuthModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-light-outline-variant dark:border-dark-outline-variant pb-3">
              <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Cashless Authorisation Sheet
              </h3>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label="Close"
                className="text-light-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md font-mono text-body-sm flex flex-col gap-1.5">
              <div className="flex justify-between">
                <span>Claim Number</span>
                <span className="font-label">{selectedClaim.claimNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Patient</span>
                <span>{selectedClaim.memberName}</span>
              </div>
              <div className="flex justify-between">
                <span>Hospital</span>
                <span>{selectedClaim.hospital}</span>
              </div>
              <div className="flex justify-between">
                <span>Initial Approved</span>
                <span className="text-success tabular-nums">
                  {formatINR(selectedClaim.initialApprovedAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Final Approved</span>
                <span className="text-success tabular-nums">
                  {formatINR(selectedClaim.finalApprovedAmount)}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm"
              >
                Print PDF
              </button>
              <button
                type="button"
                onClick={handleDownloadAuthPdf}
                className="px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-sm"
              >
                Download File
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
