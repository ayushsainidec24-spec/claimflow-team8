import { useState } from 'react';
import { useClaimFlow } from '../context/ClaimFlowContext';
import { Icon } from '../components/Icon';

export function ForgotPasswordPage() {
  const { navigate, pushToast } = useClaimFlow();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [identifier, setIdentifier] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleReset = () => {
    if (newPassword.length < 10) {
      pushToast('warning', 'Password must be at least 10 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      pushToast('error', 'New password and confirmation do not match.');
      return;
    }
    pushToast('warning', 'Password recovery is not connected to a backend endpoint yet.');
    navigate('login');
  };

  return (
    <div className="min-h-screen bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background font-body flex items-center justify-center p-gutter-md">
      <main className="w-full max-w-lg flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('login')}
            className="inline-flex items-center gap-1.5 font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline"
          >
            <Icon name="arrow_back" className="text-[18px]" /> Back to Sign In
          </button>
          <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Account Recovery
          </span>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { n: 1 as const, label: '1. Send OTP' },
            { n: 2 as const, label: '2. Verify OTP' },
            { n: 3 as const, label: '3. Reset' },
            { n: 4 as const, label: '4. Done' },
          ].map((item) => (
            <button
              key={item.n}
              type="button"
              onClick={() => {
                if (item.n === 1) setStep(1);
              }}
              disabled={item.n !== 1}
              className={`py-2 px-2 rounded-md font-label text-label-sm text-center whitespace-nowrap ${
                step === item.n
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg sm:p-gutter-xl shadow-sm">
          {step === 1 && (
            <section className="flex flex-col gap-gutter-md">
              <div className="w-12 h-12 rounded-md bg-light-primary-container text-light-on-primary-container flex items-center justify-center">
                <Icon name="lock_reset" className="text-[26px]" />
              </div>
              <div>
                <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Forgot Your Password?
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  Enter your registered corporate email or Employee ID to receive a 6-digit recovery
                  OTP.
                </p>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Corporate Email or Employee ID
                </span>
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  pushToast('warning', 'Password recovery is not connected to a backend endpoint yet.');
                }}
                className="w-full py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-light-secondary font-label text-label-lg shadow-sm transition-colors"
              >
                Send Recovery OTP
              </button>
            </section>
          )}

          {step === 2 && (
            <section className="flex flex-col gap-gutter-md">
              <div className="w-12 h-12 rounded-md bg-info-container text-on-info-container flex items-center justify-center">
                <Icon name="pin" className="text-[26px]" />
              </div>
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Verify 6-Digit OTP
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  We sent a one-time code to {identifier}. Valid for 10 minutes.
                </p>
              </div>
              <input
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-4 py-3 font-mono text-headline-md tracking-widest text-center"
              />
              <div className="flex items-center justify-between gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pushToast('warning', 'Password recovery is not connected to a backend endpoint yet.');
                    navigate('login');
                  }}
                  className="flex-1 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm"
                >
                  Verify OTP
                </button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="flex flex-col gap-gutter-md">
              <div className="w-12 h-12 rounded-md bg-light-primary-container text-light-on-primary-container flex items-center justify-center">
                <Icon name="key" className="text-[26px]" />
              </div>
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Set New Password
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  Must be at least 10 characters with uppercase, number, and special symbol.
                </p>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  New Password
                </span>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Confirm New Password
                </span>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md"
                />
              </label>
              <button
                type="button"
                onClick={handleReset}
                className="w-full py-3 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm"
              >
                Reset Password
              </button>
            </section>
          )}

          {step === 4 && (
            <section className="flex flex-col items-center text-center gap-gutter-md py-gutter-md">
              <div className="w-14 h-14 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
                <Icon name="check_circle" className="text-[32px]" />
              </div>
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Password Reset Complete
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  Your ClaimFlow credentials have been updated. All previous JWT sessions were
                  revoked for security.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('login')}
                className="w-full py-3 rounded-md bg-success text-on-success font-label text-label-lg shadow-sm"
              >
                Return to Sign In
              </button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
