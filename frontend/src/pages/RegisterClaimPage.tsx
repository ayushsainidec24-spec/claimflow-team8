import { useEffect, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { Icon } from '../components/Icon';
import { useClaimFlow } from '../context/ClaimFlowContext';
import { formatINR } from '../lib/format';
import type { BackendDocumentType, MemberLookupRecord } from '../types';

const EMPTY_MEMBER: MemberLookupRecord = {
  memberId: '',
  memberName: '',
  relation: '',
  genderAge: '',
  corporate: '',
  employeeNo: '',
  mobile: '',
  coverWindow: '',
  policyNumber: '',
  insurer: '',
  totalSumInsured: 0,
  availableFloater: 0,
  roomRentLimitLabel: '',
  roomRentLimitPerDay: 0,
  coPayLabel: '',
  coPayPercent: 0,
  dependents: [],
};

const STEP_LABELS = [
  '1. Member',
  '2. Policy',
  '3. Hospital',
  '4. Diagnosis',
  '5. Treatment',
  '6. Estimate',
  '7. Docs',
  '8. Review',
  '9. Submit',
];

export function RegisterClaimPage() {
  const {
    navigate,
    registerNewClaim,
    searchMembers,
    hospitals,
    darkMode,
    toggleDarkMode,
    pushToast,
  } = useClaimFlow();
  const [step, setStep] = useState(1);
  const [memberCodeInput, setMemberCodeInput] = useState('');
  const [memberNameInput, setMemberNameInput] = useState('');
  const [admissionDate, setAdmissionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mobileInput, setMobileInput] = useState('');
  const [member, setMember] = useState<MemberLookupRecord | null>(null);
  const [memberMatches, setMemberMatches] = useState<MemberLookupRecord[]>([]);
  const [searchingMember, setSearchingMember] = useState(false);
  const [selectedHospitalId, setSelectedHospitalId] = useState<number>(0);
  const [treatingDoctor, setTreatingDoctor] = useState('');
  const [roomCategory, setRoomCategory] = useState('Single AC');
  const [roomRentRate, setRoomRentRate] = useState(5000);
  const [diagnosis, setDiagnosis] = useState('');
  const [treatmentLine, setTreatmentLine] = useState('');
  const [estimatedRaw, setEstimatedRaw] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState<
    { file: File; fileName: string; sizeLabel: string; docType: BackendDocumentType }[]
  >([]);
  const [submittedClaimId, setSubmittedClaimId] = useState<string>('');
  const [submittedClaimNumber, setSubmittedClaimNumber] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!selectedHospitalId && hospitals.length > 0) {
      setSelectedHospitalId(hospitals[0].id);
    }
  }, [hospitals, selectedHospitalId]);

  const matchedMember = member || EMPTY_MEMBER;
  const chosenHospital = hospitals.find((h) => h.id === selectedHospitalId);
  const selectedHospital = {
    name: chosenHospital ? `${chosenHospital.name} (${chosenHospital.city})` : '',
    shortName: chosenHospital?.name || '',
    rohiniId: chosenHospital?.code || '',
  };
  const selectedRoom = { label: roomCategory, rate: roomRentRate };
  const estimatedAmount = Math.max(0, Number(estimatedRaw.replace(/[^0-9.]/g, '')) || 0);

  const handleSearchMember = async () => {
    const lookup = memberCodeInput.trim()
      ? { field: 'memberCode' as const, value: memberCodeInput.trim() }
      : mobileInput.trim()
        ? { field: 'mobile' as const, value: mobileInput.trim() }
        : memberNameInput.trim()
          ? { field: 'name' as const, value: memberNameInput.trim() }
          : null;
    if (!lookup) {
      pushToast('warning', 'Enter a member code, mobile number, or name to search.');
      return;
    }
    setSearchingMember(true);
    try {
      const matches = await searchMembers(lookup.field, lookup.value);
      setMemberMatches(matches);
      setMember(matches.length === 1 ? matches[0] : null);
      if (matches.length === 0) pushToast('warning', 'No matching member was found.');
      else if (matches.length > 1) pushToast('info', 'Choose the matching member from the results.');
    } catch (error) {
      setMember(null);
      setMemberMatches([]);
      pushToast('error', error instanceof Error ? error.message : 'Member search failed.');
    } finally {
      setSearchingMember(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const added = files.map((f) => ({
      file: f,
      fileName: f.name,
      sizeLabel: `${Math.max(0.1, f.size / (1024 * 1024)).toFixed(1)} MB`,
      docType: (f.name.toLowerCase().includes('report')
        ? 'INVESTIGATION_REPORT'
        : 'PRE_AUTH_FORM') as BackendDocumentType,
    }));
    setUploadedFiles((prev) => [...prev, ...added]);
    pushToast('success', `${added.length} document(s) attached.`);
    e.target.value = '';
  };

  const handleSubmitClaim = async () => {
    if (!member?.dbId) {
      pushToast('warning', 'Search and select a member before registering the claim.');
      return;
    }
    if (!selectedHospitalId) {
      pushToast('warning', 'Select a network hospital in Step 3.');
      return;
    }
    if (!admissionDate || !diagnosis.trim() || !treatmentLine.trim()) {
      pushToast('warning', 'Admission date, diagnosis, and planned treatment are required.');
      return;
    }
    try {
      const created = await registerNewClaim(
        {
          memberId: member.dbId,
          hospitalId: selectedHospitalId,
          admissionDate,
          diagnosis: diagnosis.trim(),
          plannedTreatment: treatmentLine.trim(),
        },
        uploadedFiles.map(({ file, docType }) => ({ file, docType })),
      );
      setSubmittedClaimId(created.id);
      setSubmittedClaimNumber(created.claimNumber);
      setStep(9);
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'Claim registration failed.');
    }
  };

  const handleNext = () => {
    if (step === 8) {
      void handleSubmitClaim();
      return;
    }
    setStep((s) => Math.min(9, s + 1));
  };

  return (
    <AppShell
      topbarLeft={
        <div className="flex items-center gap-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <button type="button" onClick={() => navigate('dashboard')} className="hover:underline">
            Claims
          </button>
          <Icon name="chevron_right" className="text-[16px]" />
          <span className="font-label text-light-on-surface dark:text-dark-on-surface truncate">
            Register Cashless Request
          </span>
        </div>
      }
      topbarRight={
        <div className="flex items-center gap-gutter-sm">
          <span className="hidden sm:inline-block px-3 py-1 rounded-full bg-success-container text-on-success-container font-mono text-mono-md tabular-nums whitespace-nowrap">
            SLA Timer: 00:42 / 60:00
          </span>
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Toggle dark mode"
            className="w-10 h-10 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-center"
          >
            <Icon name={darkMode ? 'light_mode' : 'dark_mode'} className="text-[20px]" />
          </button>
        </div>
      }
    >
      <main className="p-gutter-lg max-w-6xl w-full mx-auto flex flex-col gap-gutter-lg">
        {/* 9-Step Horizontal Stepper */}
        <section className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md shadow-sm">
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
            {STEP_LABELS.map((label, idx) => {
              const s = idx + 1;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    if (s === 9 && !submittedClaimNumber) {
                      void handleSubmitClaim();
                    } else {
                      setStep(s);
                    }
                  }}
                  className={`p-2 rounded-md font-label text-label-sm text-center whitespace-nowrap transition-colors ${
                    s === step
                      ? 'bg-light-primary text-light-on-primary'
                      : s < step
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Left: Active Step Form */}
          <div className="lg:col-span-8 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-lg">
            {step === 1 && (
              <section className="flex flex-col gap-gutter-md">
                <div>
                  <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    Step 1: Search &amp; Verify Member Cover
                  </h1>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Verify member cover against the Spring Boot member directory (seeded demo IDs:{' '}
                    <span className="font-mono">DEMO-MEM-001</span> or expired{' '}
                    <span className="font-mono">DEMO-MEM-EXP</span>).
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg">Member Code</span>
                    <input
                      type="text"
                      value={memberCodeInput}
                      onChange={(e) => {
                        setMemberCodeInput(e.target.value);
                        setMember(null);
                        setMemberMatches([]);
                      }}
                      className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2 font-mono text-mono-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg">Member Name</span>
                    <input
                      type="search"
                      value={memberNameInput}
                      onChange={(e) => {
                        setMemberNameInput(e.target.value);
                        setMember(null);
                        setMemberMatches([]);
                      }}
                      className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg">Date of Admission</span>
                    <input
                      type="date"
                      value={admissionDate}
                      onChange={(e) => setAdmissionDate(e.target.value)}
                      className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2 font-body text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg">Mobile Number</span>
                    <input
                      type="tel"
                      value={mobileInput}
                      onChange={(e) => {
                        setMobileInput(e.target.value);
                        setMember(null);
                        setMemberMatches([]);
                      }}
                      className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2 font-mono text-mono-md"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleSearchMember()}
                    disabled={searchingMember}
                    className="self-end rounded-md bg-light-primary px-4 py-2.5 font-label text-label-lg text-light-on-primary disabled:opacity-60"
                  >
                    {searchingMember ? 'Searching…' : 'Search Member'}
                  </button>
                </div>
                {memberMatches.length > 1 && (
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg">Matching Members</span>
                    <select
                      value={member?.memberId || ''}
                      onChange={(e) =>
                        setMember(memberMatches.find((match) => match.memberId === e.target.value) || null)
                      }
                      className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2.5"
                    >
                      <option value="">Select a member</option>
                      {memberMatches.map((match) => (
                        <option key={match.memberId} value={match.memberId}>
                          {match.memberName} · {match.memberId}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {/* Verified Member Card */}
                {member ? (
                  <div className="rounded-md bg-success-container/70 dark:bg-success/20 border border-success p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
                  <div className="flex items-start gap-3">
                    <Icon name="verified_user" className="text-success text-[24px] shrink-0" />
                    <div>
                      <div className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {matchedMember.memberName} ({matchedMember.relation} •{' '}
                        {matchedMember.genderAge})
                      </div>
                      <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {matchedMember.corporate} • Emp No: {matchedMember.employeeNo} • Cover:{' '}
                        {matchedMember.coverWindow}
                      </div>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-success text-on-success font-label text-label-sm self-start sm:self-center whitespace-nowrap">
                    IN FORCE ON ADMISSION
                  </span>
                  </div>
                ) : (
                  <p className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    No member selected. Search by member code, mobile number, or name.
                  </p>
                )}
              </section>
            )}

            {step === 2 && (
              <section className="flex flex-col gap-gutter-md">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Step 2: Policy &amp; Floater Balance
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md font-body text-body-md">
                  <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container">
                    <div className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Policy Number
                    </div>
                    <div className="font-mono text-mono-md">{matchedMember.policyNumber}</div>
                  </div>
                  <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container">
                    <div className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Insurer
                    </div>
                    <div className="font-label">{matchedMember.insurer}</div>
                  </div>
                  <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container">
                    <div className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Room Rent Limit
                    </div>
                    <div className="font-mono text-mono-md">{matchedMember.roomRentLimitLabel}</div>
                  </div>
                  <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container">
                    <div className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Co-Pay Rule
                    </div>
                    <div className="font-mono text-mono-md">{matchedMember.coPayLabel}</div>
                  </div>
                </div>
              </section>
            )}

            {step === 3 && (
              <section className="flex flex-col gap-gutter-md">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Step 3: Network Hospital Verification
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg">Network Hospital</span>
                    <select
                      value={selectedHospitalId}
                      onChange={(e) => setSelectedHospitalId(Number(e.target.value))}
                      className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2.5"
                    >
                      {hospitals.length === 0 && <option value={0}>No active network hospitals loaded</option>}
                      {hospitals.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} ({h.city})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg">Hospital Code</span>
                    <input
                      type="text"
                      value={selectedHospital.rohiniId}
                      readOnly
                      className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-3 py-2.5 font-mono"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg">Treating Doctor</span>
                    <input
                      type="text"
                      value={treatingDoctor}
                      onChange={(e) => setTreatingDoctor(e.target.value)}
                      className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg">Room Category</span>
                    <input
                      type="text"
                      value={roomCategory}
                      onChange={(e) => setRoomCategory(e.target.value)}
                      className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg">Room Rent per Day (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={roomRentRate}
                      onChange={(e) => setRoomRentRate(Number(e.target.value) || 0)}
                      className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2 font-mono"
                    />
                  </label>
                </div>
              </section>
            )}

            {step === 4 && (
              <section className="flex flex-col gap-gutter-md">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Step 4: Diagnosis &amp; ICD-10
                </h2>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg">Provisional Diagnosis</span>
                  <input
                    type="text"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2.5"
                  />
                </label>
              </section>
            )}

            {step === 5 && (
              <section className="flex flex-col gap-gutter-md">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Step 5: Planned Treatment
                </h2>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg">Line of Treatment</span>
                  <select
                    value={treatmentLine}
                    onChange={(e) => setTreatmentLine(e.target.value)}
                    className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2.5"
                  >
                    <option value="">Select a treatment type</option>
                    <option>Surgical / Interventional</option>
                    <option>Medical Management</option>
                    <option>Intensive Care / Critical Care</option>
                    <option>Daycare Procedure</option>
                  </select>
                </label>
              </section>
            )}

            {step === 6 && (
              <section className="flex flex-col gap-gutter-md">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Step 6: Hospital Cost Estimate
                </h2>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg">Total Estimated Amount (₹)</span>
                  <input
                    type="number"
                    min={0}
                    value={estimatedRaw}
                    onChange={(e) => setEstimatedRaw(e.target.value)}
                    className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2.5 font-mono text-mono-md tabular-nums"
                  />
                </label>
                {estimatedAmount > matchedMember.availableFloater && (
                  <div className="p-3 rounded-md bg-warning-container text-on-warning-container font-body text-body-sm">
                    Estimate exceeds available floater balance of{' '}
                    {formatINR(matchedMember.availableFloater)}. Senior MO review required.
                  </div>
                )}
              </section>
            )}

            {step === 7 && (
              <section className="flex flex-col gap-gutter-md">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Step 7: Upload Pre-Auth Documents (Max 15 MB)
                </h2>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full rounded-lg border-2 border-dashed border-light-primary bg-light-secondary-container/40 dark:bg-dark-secondary-container/30 p-gutter-xl text-center hover:bg-light-secondary-container/70 transition-colors"
                >
                  <Icon name="cloud_upload" className="text-light-primary dark:text-dark-primary text-[36px]" />
                  <div className="font-label text-label-lg mt-2 text-light-on-surface dark:text-dark-on-surface">
                    Click to attach Pre-Auth Form, ID Proof &amp; Investigation Reports
                  </div>
                  <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    MIME-verified PDF, JPG, PNG up to 15 MB each
                  </div>
                </button>
                <div className="flex flex-col gap-2">
                  {uploadedFiles.map((f, idx) => (
                    <div
                      key={`${f.fileName}-${idx}`}
                      className="flex items-center justify-between p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container font-body text-body-sm"
                    >
                      <span className="font-label text-light-on-surface dark:text-dark-on-surface truncate">
                        {f.fileName}
                      </span>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono shrink-0">
                        {f.sizeLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {step === 8 && (
              <section className="flex flex-col gap-gutter-md">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Step 8: Final Pre-Registration Review
                </h2>
                <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container font-body text-body-md flex flex-col gap-2">
                  <div>
                    <strong>Member:</strong> {matchedMember.memberId} ({matchedMember.memberName})
                  </div>
                  <div>
                    <strong>Hospital:</strong> {selectedHospital.shortName}
                  </div>
                  <div>
                    <strong>Diagnosis:</strong> {diagnosis}
                  </div>
                  <div>
                    <strong>Estimate:</strong>{' '}
                    <span className="font-mono tabular-nums">{formatINR(estimatedAmount)}</span> •{' '}
                    <strong>Available Balance:</strong>{' '}
                    <span className="font-mono tabular-nums">
                      {formatINR(matchedMember.availableFloater)}
                    </span>
                  </div>
                </div>
              </section>
            )}

            {step === 9 && (
              <section className="flex flex-col items-center text-center gap-gutter-md py-gutter-md">
                <Icon name="task_alt" className="text-success text-[44px]" />
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Claim Registered: {submittedClaimNumber}
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Gap-free sequential claim number issued for Begumpet Branch. Routed to Medical
                  Officer queue.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('claim-details', submittedClaimId || undefined)}
                  className="px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  Open Claim Details
                </button>
              </section>
            )}

            {/* Wizard Footer Controls */}
            {step < 9 && (
              <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                  className="px-4 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm hover:opacity-95"
                >
                  {step === 8 ? 'Register & Issue Claim ID' : 'Save & Next Step'}
                </button>
              </div>
            )}
          </div>

          {/* Right: Live Family Floater Balance Card */}
          <aside className="lg:col-span-4 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Family Floater Balance
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-info-container text-on-info-container font-label text-label-sm whitespace-nowrap">
                Atomic Lock
              </span>
            </div>
            <div className="p-gutter-md rounded-md bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
              <div className="font-body text-body-sm">Available Sum Insured</div>
              <div className="font-headline text-headline-lg tabular-nums mt-1">
                {formatINR(matchedMember.availableFloater)}
              </div>
              <div className="font-body text-body-sm mt-1 tabular-nums">
                Total SI: {formatINR(matchedMember.totalSumInsured)} • Held:{' '}
                {formatINR(matchedMember.totalSumInsured - matchedMember.availableFloater)}
              </div>
            </div>
            <div className="flex flex-col gap-2 font-body text-body-sm">
              {matchedMember.dependents.map((dep, i) => (
                <div
                  key={dep.id}
                  className={`flex justify-between py-1.5 ${
                    i < matchedMember.dependents.length - 1
                      ? 'border-b border-light-outline-variant dark:border-dark-outline-variant'
                      : ''
                  }`}
                >
                  <span>{dep.label}</span>
                  <span className="text-success font-label">{dep.status}</span>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </main>
    </AppShell>
  );
}
