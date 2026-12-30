import { useMemo, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { Icon } from '../components/Icon';
import { useClaimFlow } from '../context/ClaimFlowContext';
import { downloadCsv } from '../lib/format';
import type { BackendDocumentType } from '../types';

export function DocumentsReportsPage() {
  const {
    selectedClaim,
    documents,
    claims,
    addClaimDocument,
    downloadDocument,
    downloadAuthorisationPdf,
    downloadFinalBillPdf,
    uploadMembersCsv,
    getLoaderBatchRows,
    getLoaderBatchReport,
    pushToast,
  } = useClaimFlow();
  const [selectedDocType, setSelectedDocType] = useState<BackendDocumentType>('DISCHARGE_SUMMARY');
  const [activeDocId, setActiveDocId] = useState<string>(documents[0]?.id || '');
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [reportType, setReportType] = useState('Daily / Monthly Claims');
  const [reportDate, setReportDate] = useState(new Date().toISOString().slice(0, 10));
  const [loaderBatchId, setLoaderBatchId] = useState('');
  const [loaderRows, setLoaderRows] = useState<unknown>(null);
  const [loaderReport, setLoaderReport] = useState<unknown>(null);
  const loaderFileRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const claimId = selectedClaim?.id || '';
  const claimDocs = useMemo(
    () => documents.filter((d) => d.claimId === claimId),
    [claimId, documents],
  );
  const activeDoc = claimDocs.find((d) => d.id === activeDocId) || claimDocs[0];

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      pushToast('error', 'File exceeds the 15 MB upload limit.');
      e.target.value = '';
      return;
    }
    void addClaimDocument(claimId, selectedDocType, file);
    e.target.value = '';
  };

  const handleMembersCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const response = await uploadMembersCsv(file);
      const data =
        typeof response === 'object' && response !== null
          ? (response as Record<string, unknown>)
          : {};
      const id = String(data.batchId ?? data.id ?? '');
      if (!id) throw new Error('The loader response did not include a batch ID.');
      setLoaderBatchId(id);
      setLoaderRows(null);
      setLoaderReport(null);
      pushToast('success', `Member file uploaded. Batch ${id}.`);
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'Member CSV upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  const loadBatchRows = async () => {
    try {
      setLoaderRows(await getLoaderBatchRows(loaderBatchId));
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'Could not load batch rows.');
    }
  };

  const loadBatchReport = async () => {
    try {
      setLoaderReport(await getLoaderBatchReport(loaderBatchId));
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'Could not load batch report.');
    }
  };

  const handleExportExcel = () => {
    downloadCsv(
      `ClaimFlow-${reportType.replace(/[^a-zA-Z0-9]+/g, '_')}-${reportDate}.csv`,
      ['Claim ID', 'Member', 'Corporate', 'Insurer', 'Hospital', 'Stage', 'Estimate (INR)', 'Approved (INR)'],
      claims.map((c) => [
        c.claimNumber,
        c.memberName,
        c.corporate,
        c.insurer,
        c.hospital,
        c.stage,
        c.estimatedAmount,
        c.finalApprovedAmount || c.initialApprovedAmount,
      ]),
    );
    pushToast('success', 'CSV/Excel report downloaded.');
  };

  const totalSettledCr = useMemo(() => {
    const sum = claims.reduce((s, c) => s + (c.finalApprovedAmount || c.initialApprovedAmount), 0);
    return (sum / 10000000).toFixed(1);
  }, [claims]);
  const approvedCount = claims.filter((claim) =>
    ['Initial Approval', 'Finally Approved'].includes(claim.stage),
  ).length;
  const approvalRate = claims.length ? ((approvedCount / claims.length) * 100).toFixed(1) : '0.0';

  return (
    <AppShell
      topbarLeft={
        <h1 className="font-headline text-title-md sm:text-title-lg text-light-on-surface dark:text-dark-on-surface truncate">
          Document Center &amp; Business Reports
        </h1>
      }
      topbarRight={
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={handleExportExcel}
            className="hidden sm:inline-flex px-4 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-label text-label-lg whitespace-nowrap"
          >
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm whitespace-nowrap"
          >
            Export PDF Report
          </button>
        </div>
      }
    >
      <main className="p-gutter-lg flex flex-col gap-gutter-lg">
        <section className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div>
            <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Member CSV Loader
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Import a CSV into the Spring Boot loader and inspect its server-side batch results.
            </p>
          </div>
          <input
            ref={loaderFileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void handleMembersCsvUpload(e)}
            className="hidden"
          />
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => loaderFileRef.current?.click()}
              className="rounded-md bg-light-primary px-4 py-2 font-label text-label-lg text-light-on-primary"
            >
              Upload Members CSV
            </button>
            {loaderBatchId && (
              <>
                <span className="font-mono text-mono-sm">Batch: {loaderBatchId}</span>
                <button
                  type="button"
                  onClick={() => void loadBatchRows()}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-label text-label-sm"
                >
                  Load Rows
                </button>
                <button
                  type="button"
                  onClick={() => void loadBatchReport()}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-label text-label-sm"
                >
                  Load Report
                </button>
              </>
            )}
          </div>
          {(loaderRows !== null || loaderReport !== null) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
              {loaderRows !== null && (
                <pre className="max-h-64 overflow-auto rounded-md bg-light-surface-container-low dark:bg-dark-surface-container p-3 text-xs">
                  {JSON.stringify(loaderRows, null, 2)}
                </pre>
              )}
              {loaderReport !== null && (
                <pre className="max-h-64 overflow-auto rounded-md bg-light-surface-container-low dark:bg-dark-surface-container p-3 text-xs">
                  {JSON.stringify(loaderReport, null, 2)}
                </pre>
              )}
            </div>
          )}
        </section>

        {/* Document Management: Dropzone + Previewer */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
          <div className="lg:col-span-5 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Claim Documents {selectedClaim ? `(${selectedClaim.claimNumber})` : ''}
              </h2>
              <select
                value={selectedDocType}
                onChange={(e) => setSelectedDocType(e.target.value as BackendDocumentType)}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-2.5 py-1 text-xs"
              >
                <option value="PRE_AUTH_FORM">Pre-Auth Form</option>
                <option value="DISCHARGE_SUMMARY">Discharge Summary</option>
                <option value="FINAL_BILL">Final Bill</option>
                <option value="INVESTIGATION_REPORT">Investigation Report</option>
                <option value="ID_PROOF">ID Proof</option>
                <option value="ENHANCEMENT_REQUEST">Enhancement Request</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full rounded-lg border-2 border-dashed border-light-primary bg-light-secondary-container/40 dark:bg-dark-secondary-container/30 p-gutter-lg text-center hover:bg-light-secondary-container/70 transition-colors"
            >
              <Icon
                name="upload_file"
                className="text-light-primary dark:text-dark-primary text-[32px]"
              />
              <div className="font-label text-label-lg mt-1 text-light-on-surface dark:text-dark-on-surface">
                Drop Discharge Summary or Final Bill
              </div>
              <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Max 15 MB • Magic-byte MIME validation
              </div>
            </button>

            <div className="flex flex-col gap-2">
              {claimDocs.map((docItem) => {
                const isSelected = activeDoc?.id === docItem.id;
                return (
                  <button
                    key={docItem.id}
                    type="button"
                    onClick={() => setActiveDocId(docItem.id)}
                    className={`w-full text-left p-3 rounded-md flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? 'bg-light-primary-container/60 dark:bg-dark-primary-container/40 border border-light-primary'
                        : 'bg-light-surface-container-low dark:bg-dark-surface-container border border-transparent'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                        {docItem.fileName}
                      </div>
                      <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {docItem.sizeLabel} • {docItem.notes}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${
                        docItem.status === 'Active'
                          ? 'bg-success-container text-on-success-container'
                          : docItem.status === 'Verified'
                            ? 'bg-info-container text-on-info-container'
                            : 'bg-light-surface-container-high text-light-on-surface-variant'
                      }`}
                    >
                      v{docItem.version} {docItem.status}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant dark:border-dark-outline-variant pb-3">
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                PDF Viewer — {activeDoc?.fileName || 'No Document Selected'}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoom((z) => (z >= 140 ? 100 : z + 20))}
                  className="px-2.5 py-1 rounded-sm border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm whitespace-nowrap"
                >
                  Zoom {zoom}%
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="px-2.5 py-1 rounded-sm border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm whitespace-nowrap"
                >
                  Rotate 90°
                </button>
                <button
                  type="button"
                  disabled={!claimId}
                  onClick={() => claimId && void downloadAuthorisationPdf(claimId)}
                  className="px-2.5 py-1 rounded-sm border border-light-outline-variant font-label text-label-sm whitespace-nowrap disabled:opacity-50"
                >
                  Auth Letter PDF
                </button>
                <button
                  type="button"
                  disabled={!claimId}
                  onClick={() => claimId && void downloadFinalBillPdf(claimId)}
                  className="px-2.5 py-1 rounded-sm border border-light-outline-variant font-label text-label-sm whitespace-nowrap disabled:opacity-50"
                >
                  Final Bill PDF
                </button>
                <button
                  type="button"
                  disabled={!activeDoc}
                  onClick={() =>
                    activeDoc && void downloadDocument(claimId, activeDoc.id, activeDoc.fileName)
                  }
                  className="px-2.5 py-1 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap disabled:opacity-50"
                >
                  Download
                </button>
              </div>
            </div>

            <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-lg min-h-[240px] overflow-auto flex items-center justify-center">
              {activeDoc ? (
                <div
                  style={{ transform: `scale(${zoom / 100}) rotate(${rotation}deg)` }}
                  className="w-full transition-transform duration-150 font-mono text-mono-md"
                >
                  {activeDoc.fileName}
                </div>
              ) : (
                <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {selectedClaim
                    ? 'No documents uploaded yet for this claim. Upload a PDF, JPG, or PNG above.'
                    : 'Select a claim from the Dashboard to upload or download claim documents and PDFs.'}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Enterprise Reports Section */}
        <section className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Regulatory &amp; Financial Reports
            </h2>
            <div className="flex flex-wrap gap-2">
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-1.5 font-body text-body-sm"
              >
                <option>Daily / Monthly Claims</option>
                <option>Hospital-Wise</option>
                <option>Corporate-Wise</option>
                <option>Insurer-Wise</option>
                <option>Medical Officer SLA</option>
              </select>
              <input
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-1.5 font-body text-body-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
            <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container">
              <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Avg. 1st Response Time
              </div>
              <div className="font-headline text-headline-md text-success tabular-nums">
                —
              </div>
            </div>
            <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container">
              <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Approval Rate
              </div>
              <div className="font-headline text-headline-md text-light-primary dark:text-dark-primary tabular-nums">
                {approvalRate}%
              </div>
            </div>
            <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container">
              <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Monthly Settled
              </div>
              <div className="font-headline text-headline-md tabular-nums">₹{totalSettledCr} Cr</div>
            </div>
            <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container">
              <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Member CSV Rows Loaded
              </div>
              <div className="font-headline text-headline-md tabular-nums">
                {loaderReport ? 'See batch report' : '—'}
              </div>
            </div>
          </div>
        </section>
      </main>
    </AppShell>
  );
}
