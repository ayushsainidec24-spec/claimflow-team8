import { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { Icon } from '../components/Icon';
import { useClaimFlow } from '../context/ClaimFlowContext';
import { formatINR, formatINRNoSymbol } from '../lib/format';
import type { BillCalculationResult, BillLineItem } from '../types';

export function FinalBillGridPage() {
  const {
    selectedClaim,
    billItems,
    calculateBill,
    saveBillItemsForClaim,
    downloadFinalBillPdf,
    role,
    pushToast,
  } = useClaimFlow();
  const [localRows, setLocalRows] = useState<BillLineItem[]>([]);
  const [stayDays, setStayDays] = useState(4);
  const [coPayPercent, setCoPayPercent] = useState(0);
  const [roomLimitPerDay, setRoomLimitPerDay] = useState(0);
  const [roomChargedPerDay, setRoomChargedPerDay] = useState(5000);
  const [calculation, setCalculation] = useState<BillCalculationResult | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [addingRow, setAddingRow] = useState(false);
  const [newCategory, setNewCategory] = useState('Pharmacy');
  const [newDesc, setNewDesc] = useState('');
  const [newBilled, setNewBilled] = useState('');
  const [newExempt, setNewExempt] = useState(false);

  const claimId = selectedClaim?.id || '';

  useEffect(() => {
    const existing = billItems.filter((b) => b.claimId === claimId);
    setLocalRows(existing);
    setCoPayPercent(selectedClaim?.coPayPercent ?? 0);
    setRoomLimitPerDay(selectedClaim?.roomRentLimitPerDay ?? 0);
    setRoomChargedPerDay(selectedClaim?.roomRentPerDay || 5000);
    setCalculation(null);
  }, [billItems, claimId, selectedClaim]);

  const loadSampleAmtCase = () => {
    if (!claimId) {
      pushToast('warning', 'Select or register a claim first.');
      return;
    }
    const now = new Date().toISOString();
    setStayDays(4);
    setRoomLimitPerDay(3000);
    setRoomChargedPerDay(5000);
    setLocalRows([
      {
        id: 'amt-1',
        claimId,
        category: 'Room',
        description: 'Single Room Rent (4 days @ ₹5,000)',
        qty: 4,
        billed: 20000,
        deducted: 0,
        reason: '',
        admissible: 20000,
        proportion: 1,
        exemptFromRatio: false,
        nonPayableDeduction: 0,
        sortOrder: 1,
        updatedBy: '',
        updatedAtIso: now,
      },
      {
        id: 'amt-2',
        claimId,
        category: 'Prof. Fees',
        description: 'Surgeon & Anaesthesia Fees',
        qty: 1,
        billed: 45000,
        deducted: 0,
        reason: '',
        admissible: 45000,
        proportion: 1,
        exemptFromRatio: false,
        nonPayableDeduction: 0,
        sortOrder: 2,
        updatedBy: '',
        updatedAtIso: now,
      },
      {
        id: 'amt-3',
        claimId,
        category: 'Consumables',
        description: 'Gloves & Surgical Masks (Non-payable)',
        qty: 1,
        billed: 1850,
        deducted: 0,
        reason: 'Non-payable',
        admissible: 0,
        proportion: 1,
        exemptFromRatio: true,
        nonPayableDeduction: 1850,
        sortOrder: 3,
        updatedBy: '',
        updatedAtIso: now,
      },
      {
        id: 'amt-4',
        claimId,
        category: 'Pharmacy',
        description: 'Discharge Medicines',
        qty: 1,
        billed: 12400,
        deducted: 0,
        reason: '',
        admissible: 12400,
        proportion: 1,
        exemptFromRatio: true,
        nonPayableDeduction: 0,
        sortOrder: 4,
        updatedBy: '',
        updatedAtIso: now,
      },
    ]);
  };

  useEffect(() => {
    if (!claimId || localRows.length === 0) {
      setCalculation(null);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setCalculating(true);
      void calculateBill(claimId, localRows, {
        stayDays,
        roomRentPerDay: roomChargedPerDay,
        roomRentLimitPerDay: roomLimitPerDay > 0 ? roomLimitPerDay : undefined,
        apply: false,
      })
        .then((result) => {
          if (active) setCalculation(result);
        })
        .catch((error: unknown) => {
          if (active) {
            setCalculation(null);
            pushToast('error', error instanceof Error ? error.message : 'Bill calculation failed.');
          }
        })
        .finally(() => {
          if (active) setCalculating(false);
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [calculateBill, claimId, localRows, pushToast, roomChargedPerDay, roomLimitPerDay, stayDays]);

  const updateRowField = (
    id: string,
    patch: Partial<Pick<BillLineItem, 'qty' | 'billed' | 'nonPayableDeduction' | 'exemptFromRatio'>>,
  ) => {
    setLocalRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handleAddRow = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0, Number(newBilled) || 0);
    if (!newDesc.trim() || amt <= 0) {
      pushToast('warning', 'Enter description and a positive billed amount.');
      return;
    }
    const newRow: BillLineItem = {
      id: `bill-${Date.now()}`,
      claimId,
      category: newCategory,
      description: newDesc.trim(),
      qty: 1,
      billed: amt,
      deducted: 0,
      reason: newExempt ? 'Exempt from room ratio' : '',
      admissible: amt,
      proportion: 0,
      exemptFromRatio: newExempt || newCategory === 'Pharmacy' || newCategory === 'Consumables',
      nonPayableDeduction: 0,
      sortOrder: localRows.length + 1,
      updatedBy: '',
      updatedAtIso: new Date().toISOString(),
    };
    setLocalRows((prev) => [...prev, newRow]);
    setNewDesc('');
    setNewBilled('');
    setAddingRow(false);
  };

  const handleRemoveRow = (id: string) => {
    setLocalRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleApproveFinalBill = async () => {
    if (role === 'Insurer Viewer' || role === 'Accounts') {
      pushToast('warning', `Role "${role}" cannot approve final bills.`);
      return;
    }
    if (!claimId || localRows.length === 0) {
      pushToast('warning', 'Select a claim with bill line items before approving.');
      return;
    }
    try {
      const result = await saveBillItemsForClaim(claimId, localRows, {
        stayDays,
        roomRentPerDay: roomChargedPerDay,
        roomRentLimitPerDay: roomLimitPerDay > 0 ? roomLimitPerDay : undefined,
      });
      setCalculation(result);
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'Final bill approval failed.');
    }
  };
  const rows = calculation?.items || localRows;
  const totals = calculation;

  return (
    <AppShell
      topbarLeft={
        <h1 className="font-headline text-title-md sm:text-title-lg text-light-on-surface dark:text-dark-on-surface truncate">
          Final Bill Processing Sheet •{' '}
          <span className="font-mono text-light-primary dark:text-dark-primary">
            {selectedClaim?.claimNumber || claimId}
          </span>
        </h1>
      }
      topbarRight={
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => claimId && void downloadFinalBillPdf(claimId)}
            disabled={!claimId}
            className="hidden sm:inline-flex px-4 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-label text-label-lg whitespace-nowrap disabled:opacity-50"
          >
            Download Final Bill PDF
          </button>
          <button
            type="button"
            onClick={() => void handleApproveFinalBill()}
            disabled={calculating || !calculation}
            className="px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm whitespace-nowrap disabled:opacity-50"
          >
            Apply Final Bill
          </button>
        </div>
      }
    >
      <main className="p-gutter-lg flex flex-col gap-gutter-lg">
        {/* Rule Banner */}
        <div className="rounded-md bg-info-container text-on-info-container px-gutter-md py-3 flex flex-wrap items-center justify-between gap-3 font-body text-body-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              <strong>Room Rent Rule:</strong> Member Limit{' '}
              <span className="font-mono">{formatINR(roomLimitPerDay)}/day</span> vs Charged{' '}
              <span className="font-mono">{formatINR(roomChargedPerDay)}/day</span>.{' '}
              {calculating
                ? 'Calculating on server…'
                : `Server proportion factor: ${calculation?.proportionFactor ?? '—'}`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono">
            <label className="inline-flex items-center gap-1.5">
              <span>Stay Days</span>
              <input
                type="number"
                min={1}
                value={stayDays}
                onChange={(e) => setStayDays(Math.max(1, Number(e.target.value) || 1))}
                className="w-14 rounded-sm border border-info/30 bg-white/80 text-slate-900 px-1.5 py-0.5 text-xs tabular-nums"
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span>Charged ₹</span>
              <input
                type="number"
                min={0}
                step={500}
                value={roomChargedPerDay}
                onChange={(e) => setRoomChargedPerDay(Math.max(0, Number(e.target.value) || 0))}
                className="w-20 rounded-sm border border-info/30 bg-white/80 text-slate-900 px-1.5 py-0.5 text-xs tabular-nums"
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span>Limit ₹</span>
              <input
                type="number"
                min={0}
                step={500}
                value={roomLimitPerDay}
                onChange={(e) => setRoomLimitPerDay(Math.max(0, Number(e.target.value) || 0))}
                className="w-20 rounded-sm border border-info/30 bg-white/80 text-slate-900 px-1.5 py-0.5 text-xs tabular-nums"
              />
            </label>
            <span className="text-xs">Co-Pay: {calculation?.coPayPercent ?? coPayPercent}%</span>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
          {/* AG Grid Style Line-by-Line Table */}
          <div className="xl:col-span-8 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Deductions and proportions are returned by the backend
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadSampleAmtCase}
                  className="px-3 py-1 rounded-sm border border-light-outline-variant font-label text-label-sm whitespace-nowrap"
                >
                  Load AMT Sample
                </button>
                <button
                  type="button"
                  onClick={() => setAddingRow((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-sm bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm whitespace-nowrap"
                >
                  <Icon name="add" className="text-[16px]" />
                  Add Line
                </button>
              </div>
            </div>

            {addingRow && (
              <form
                onSubmit={handleAddRow}
                className="p-4 bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-1 sm:grid-cols-12 gap-2 items-end"
              >
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="sm:col-span-2 rounded-sm border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-2 py-1.5 text-xs"
                >
                  <option>Room</option>
                  <option>ICU</option>
                  <option>Prof. Fees</option>
                  <option>Investigations</option>
                  <option>Pharmacy</option>
                  <option>Consumables</option>
                  <option>Other</option>
                </select>
                <input
                  type="text"
                  placeholder="Item description"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="sm:col-span-4 rounded-sm border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  placeholder="Billed ₹"
                  value={newBilled}
                  onChange={(e) => setNewBilled(e.target.value)}
                  className="sm:col-span-2 rounded-sm border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-2.5 py-1.5 text-xs font-mono"
                />
                <label className="sm:col-span-2 inline-flex items-center gap-1.5 text-xs pb-1.5">
                  <input
                    type="checkbox"
                    checked={newExempt}
                    onChange={(e) => setNewExempt(e.target.checked)}
                    className="rounded-sm"
                  />
                  Exempt
                </label>
                <button
                  type="submit"
                  className="sm:col-span-2 px-3 py-1.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm"
                >
                  Save Row
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <tr>
                    <th className="px-4 py-3 font-label text-label-sm">Category</th>
                    <th className="px-4 py-3 font-label text-label-sm">Description</th>
                    <th className="px-3 py-3 font-label text-label-sm text-right">Qty</th>
                    <th className="px-3 py-3 font-label text-label-sm text-right">Billed (₹)</th>
                    <th className="px-3 py-3 font-label text-label-sm text-right">Non-Pay (₹)</th>
                    <th className="px-3 py-3 font-label text-label-sm text-right">Deducted (₹)</th>
                    <th className="px-3 py-3 font-label text-label-sm text-right">Proportion</th>
                    <th className="px-4 py-3 font-label text-label-sm">Reason</th>
                    <th className="px-4 py-3 font-label text-label-sm text-right">Admissible (₹)</th>
                    <th className="px-2 py-3" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                  {rows.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-light-surface-container-low/60 dark:hover:bg-dark-surface-container/60"
                    >
                      <td className="px-4 py-2.5 font-label whitespace-nowrap">{row.category}</td>
                      <td className="px-4 py-2.5 min-w-[180px]">{row.description}</td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={1}
                          value={row.qty}
                          onChange={(e) =>
                            updateRowField(row.id, { qty: Math.max(1, Number(e.target.value) || 1) })
                          }
                          className="w-12 text-right rounded-sm border border-transparent hover:border-light-outline-variant focus:border-light-primary bg-transparent font-mono tabular-nums px-1 py-0.5"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={0}
                          value={row.billed}
                          onChange={(e) =>
                            updateRowField(row.id, {
                              billed: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-20 text-right rounded-sm border border-transparent hover:border-light-outline-variant focus:border-light-primary bg-transparent font-mono tabular-nums px-1 py-0.5"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={0}
                          value={row.nonPayableDeduction}
                          onChange={(e) =>
                            updateRowField(row.id, {
                              nonPayableDeduction: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-20 text-right rounded-sm border border-transparent hover:border-light-outline-variant focus:border-light-primary bg-transparent font-mono tabular-nums px-1 py-0.5"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-light-error tabular-nums whitespace-nowrap">
                        {formatINRNoSymbol(row.deducted)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.proportion}</td>
                      <td
                        className={`px-4 py-2.5 whitespace-nowrap ${
                          row.exemptFromRatio && row.deducted === 0 ? 'text-success' : ''
                        }`}
                      >
                        {row.reason}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-label tabular-nums whitespace-nowrap">
                        {formatINRNoSymbol(row.admissible)}
                      </td>
                      <td className="px-2 py-2.5 text-right no-print">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(row.id)}
                          aria-label={`Remove ${row.description}`}
                          className="p-1 text-light-on-surface-variant hover:text-light-error"
                        >
                          <Icon name="delete" className="text-[16px]" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Summary Card */}
          <aside className="xl:col-span-4 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Settlement Summary
            </h2>
            <div className="flex flex-col gap-2.5 font-body text-body-md">
              <div className="flex justify-between">
                <span>Total Billed Amount</span>
                <span className="font-mono tabular-nums">{formatINR(totals?.totalBilled ?? 0)}</span>
              </div>
              <div className="flex justify-between text-light-error">
                <span>Room Rent &amp; Proportionate</span>
                <span className="font-mono tabular-nums">
                  - {formatINR(totals?.proportionateDeduction ?? 0)}
                </span>
              </div>
              <div className="flex justify-between text-light-error">
                <span>Non-Payables (60-Item List)</span>
                <span className="font-mono tabular-nums">
                  - {formatINR(totals?.nonPayableDeduction ?? 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Co-Pay ({coPayPercent}%)</span>
                <span className="font-mono tabular-nums">{formatINR(totals?.coPayAmount ?? 0)}</span>
              </div>
              <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex justify-between items-baseline gap-2">
                <span className="font-headline text-title-md">Final Approved Amount</span>
                <span className="font-headline text-headline-md text-success tabular-nums">
                  {formatINR(totals?.finalApprovedAmount ?? 0)}
                </span>
              </div>
              <div className="p-3 rounded-md bg-warning-container text-on-warning-container flex justify-between font-label text-label-sm">
                <span>Collect from Patient</span>
                <span className="font-mono tabular-nums">
                  {formatINR(totals?.patientPayable ?? 0)}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </AppShell>
  );
}
