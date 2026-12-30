import { useMemo, useState } from 'react';
import { useClaimFlow } from '../context/ClaimFlowContext';
import { Icon } from '../components/Icon';

export function RegisterOtpPage() {
  const { navigate, pushToast } = useClaimFlow();
  const [step, setStep] = useState<1 | 2>(1);
  const [companyName, setCompanyName] = useState('');
  const [companyCode, setCompanyCode] = useState('');
  const [branch, setBranch] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agree, setAgree] = useState(true);
  const [emailOtp, setEmailOtp] = useState('');
  const [phoneOtp, setPhoneOtp] = useState('');

  const strengthScore = useMemo(() => {
    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^a-zA-Z0-9]/.test(password)) score++;
    return score;
  }, [password]);

  const strengthLabel =
    strengthScore >= 4 ? 'Strong' : strengthScore === 3 ? 'Good' : strengthScore === 2 ? 'Fair' : 'Weak';

  const handleProceed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      pushToast('warning', 'Please enter full name and corporate email.');
      return;
    }
    if (password !== confirmPassword) {
      pushToast('error', 'Passwords do not match.');
      return;
    }
    if (!agree) {
      pushToast('warning', 'Please accept the PHI confidentiality policies.');
      return;
    }
    pushToast('warning', 'Account registration is not connected to a backend endpoint yet.');
  };

  const handleComplete = () => {
    if (emailOtp.length !== 6 || phoneOtp.length !== 6) {
      pushToast('warning', 'Enter both 6-digit verification codes.');
      return;
    }
    pushToast('warning', 'Registration cannot be completed until the backend provides a registration endpoint.');
    navigate('login');
  };

  return (
    <div className="min-h-screen bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background font-body py-gutter-xl px-gutter-md">
      <main className="max-w-3xl mx-auto flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="flex items-center gap-2.5"
          >
            <div className="w-9 h-9 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm">
              <Icon name="health_and_safety" className="text-[20px]" />
            </div>
            <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              ClaimFlow
            </span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className={`px-3 py-1.5 rounded-md font-label text-label-sm ${
                step === 1
                  ? 'bg-light-primary text-light-on-primary'
                  : 'border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              1. Account Details
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              className={`px-3 py-1.5 rounded-md font-label text-label-sm ${
                step === 2
                  ? 'bg-light-primary text-light-on-primary'
                  : 'border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              2. OTP Verification
            </button>
          </div>
        </div>

        {step === 1 ? (
          <section className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg sm:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
            <div>
              <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Create Enterprise Account
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                Register a TPA staff member or partner insurer viewer with branch &amp; role
                assignment.
              </p>
              <div className="mt-3 rounded-md bg-info-container text-on-info-container px-3.5 py-2.5 font-body text-body-sm flex flex-wrap items-center justify-between gap-2">
                <span>
                  Note: Staff accounts are provisioned by your TPA Admin. Use <strong>Sign In</strong> with{' '}
                  <span className="font-mono">AROGYA_MITRA</span> demo accounts.
                </span>
                <button
                  type="button"
                  onClick={() => navigate('login')}
                  className="font-label text-label-sm underline"
                >
                  Go to Sign In
                </button>
              </div>
            </div>

            <form onSubmit={handleProceed} className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Company Name
                </span>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Company Code
                </span>
                <input
                  type="text"
                  value={companyCode}
                  onChange={(e) => setCompanyCode(e.target.value)}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-mono text-mono-md"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Branch
                </span>
                <select
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                >
                  <option>Hyderabad — Begumpet HQ</option>
                  <option>Bengaluru — Indiranagar</option>
                  <option>Chennai — Nungambakkam</option>
                  <option>Mumbai — Andheri East</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Employee ID
                </span>
                <input
                  type="text"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="e.g. AM-HYD-1088"
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-mono text-mono-md"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Full Name
                </span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Dr. Farhan Ali"
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Department
                </span>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                >
                  <option>Cashless Pre-Auth Desk</option>
                  <option>Medical Audit &amp; Adjudication</option>
                  <option>Accounts &amp; Insurer Reporting</option>
                  <option>IT &amp; Operations</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Mobile Number
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="+91 98490 12345"
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-mono text-mono-md"
                />
              </label>

              <label className="md:col-span-2 flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Corporate Email
                </span>
                <input
                  type="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="farhan.ali@arogyamitra.in"
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    Password
                  </span>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                  />
                </label>
                <div className="flex items-center gap-1.5 mt-1">
                  {[1, 2, 3, 4].map((idx) => (
                    <div
                      key={idx}
                      className={`h-1.5 flex-1 rounded-full ${
                        idx <= strengthScore
                          ? 'bg-success'
                          : 'bg-light-surface-container-high dark:bg-dark-surface-container-high'
                      }`}
                    />
                  ))}
                  <span className="font-label text-label-sm text-success">{strengthLabel}</span>
                </div>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Confirm Password
                </span>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                />
              </label>

              <label className="md:col-span-2 flex items-start gap-2.5 pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agree}
                  onChange={(e) => setAgree(e.target.checked)}
                  className="mt-0.5 rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary"
                />
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  I agree to Arogya Mitra TPA data confidentiality, PHI protection, and audit
                  logging policies.
                </span>
              </label>

              <div className="md:col-span-2 flex flex-col sm:flex-row items-center justify-between gap-gutter-md pt-2">
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => navigate('login')}
                    className="font-label text-light-primary dark:text-dark-primary hover:underline"
                  >
                    Sign In
                  </button>
                </p>
                <button
                  type="submit"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-light-secondary font-label text-label-lg transition-colors shadow-sm"
                >
                  <span>Create Account &amp; Verify OTP</span>
                  <Icon name="arrow_forward" className="text-[18px]" />
                </button>
              </div>
            </form>
          </section>
        ) : (
          <section className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg sm:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center">
                <Icon name="mark_email_read" className="text-[24px]" />
              </div>
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Verify Email &amp; Mobile OTP
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Enter the 6-digit verification codes sent to your corporate email and registered
                  mobile.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
              <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-2">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Email Verification Code
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Sent to {email}
                </span>
                <input
                  type="text"
                  maxLength={6}
                  value={emailOtp}
                  onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="mt-1 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-mono text-title-lg tracking-widest text-center"
                />
              </div>
              <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-2">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Phone Verification Code
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Sent to {mobile.slice(0, -4)}••{mobile.slice(-2)}
                </span>
                <input
                  type="text"
                  maxLength={6}
                  value={phoneOtp}
                  onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="mt-1 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-mono text-title-lg tracking-widest text-center"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleComplete}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-success text-on-success font-label text-label-lg shadow-sm"
              >
                <Icon name="verified" className="text-[18px]" />
                <span>Complete Registration</span>
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
