import { useState } from 'react';
import { useClaimFlow } from '../context/ClaimFlowContext';
import { Icon } from '../components/Icon';
import loginIllustration from '../assets/claimflow_login_medical_portal_illustration.jpeg';

export function LoginPage() {
  const { navigate, signIn, pushToast } = useClaimFlow();
  const [companyCode, setCompanyCode] = useState('AROGYA_MITRA');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const demoAccounts = [
    { label: 'Admin', email: 'admin@arogyamitra.demo' },
    { label: 'Desk Exec', email: 'desk@arogyamitra.demo' },
    { label: 'Medical Officer', email: 'mo@arogyamitra.demo' },
    { label: 'Senior MO', email: 'smo@arogyamitra.demo' },
    { label: 'Insurer Viewer', email: 'viewer.alpha@arogyamitra.demo' },
  ];

  const fillDemo = (demoEmail: string) => {
    setCompanyCode('AROGYA_MITRA');
    setEmail(demoEmail);
    setPassword('ClaimFlow@123');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await signIn(companyCode.trim(), email.trim(), password);
    } catch (error) {
      pushToast('error', error instanceof Error ? error.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background font-body grid grid-cols-1 lg:grid-cols-12">
      {/* Left Split: Healthcare Brand & Illustration */}
      <aside className="hidden lg:flex lg:col-span-6 bg-light-primary text-light-on-primary p-gutter-xl flex-col justify-between">
        <button
          type="button"
          onClick={() => navigate('landing')}
          className="flex items-center gap-3 text-left self-start"
        >
          <div className="w-10 h-10 rounded-md bg-light-surface text-light-primary flex items-center justify-center shadow-sm">
            <Icon name="health_and_safety" className="text-[24px]" />
          </div>
          <div>
            <div className="font-headline text-title-lg">ClaimFlow</div>
            <div className="font-body text-body-sm opacity-90">
              Arogya Mitra TPA Services Pvt Ltd
            </div>
          </div>
        </button>

        <div className="max-w-lg my-auto flex flex-col gap-gutter-lg">
          <div className="rounded-lg overflow-hidden bg-light-surface p-gutter-sm shadow-lg">
            <img
              src={loginIllustration}
              alt="Clinician reviewing a patient's health information on a tablet"
              className="block w-full h-64 rounded-md object-cover"
            />
          </div>
          <div>
            <h1 className="font-headline text-headline-lg text-balance">
              Precision Cashless Claims Processing
            </h1>
            <p className="mt-2 font-body text-body-md opacity-90">
              Role-based workspace for Desk Executives, Medical Officers, Senior Medical Officers,
              Accounts, and Insurer Viewers across all regional branches.
            </p>
          </div>
          <div className="flex items-center gap-gutter-md font-body text-body-sm opacity-90">
            <span className="inline-flex items-center gap-1.5">
              <Icon name="lock" className="text-[16px]" /> JWT Encrypted Session
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Icon name="verified" className="text-[16px]" /> Branch Audit Trail
            </span>
          </div>
        </div>

        <div className="font-body text-body-sm text-light-on-primary">
          Hyderabad Cashless Hub • 150+ Concurrent Users
        </div>
      </aside>

      {/* Right Split: Login Card */}
      <main className="lg:col-span-6 flex items-center justify-center p-gutter-md sm:p-gutter-xl">
        <div className="w-full max-w-md rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg sm:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Sign In to ClaimFlow
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                Access your TPA branch &amp; insurer workspace
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
            >
              <Icon name="arrow_back" className="text-[16px]" /> Home
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Company Code
              </span>
              <input
                type="text"
                value={companyCode}
                onChange={(e) => setCompanyCode(e.target.value)}
                autoComplete="organization"
                required
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary-container outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Corporate Email
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary-container outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Password
              </span>
              <div className="relative flex items-center">
                <Icon
                  name="lock"
                  className="absolute left-3 text-light-on-surface-variant dark:text-dark-on-surface-variant text-[20px]"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low pl-10 pr-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary-container outline-none"
                />
              </div>
            </label>

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => navigate('forgot-password')}
                className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-secondary transition-colors shadow-sm"
            >
              <Icon name="login" className="text-[18px]" />
              <span className="font-label text-label-lg">{submitting ? 'Signing In…' : 'Sign In Securely'}</span>
            </button>
          </form>

          <div className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Quick Demo Accounts (AROGYA_MITRA / ClaimFlow@123)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc.email)}
                  className="px-2.5 py-1 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container font-label text-label-sm hover:border-light-primary"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>

          <p className="text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Need an account? Contact your administrator for access.
          </p>
        </div>
      </main>
    </div>
  );
}
