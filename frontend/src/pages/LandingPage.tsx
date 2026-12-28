import { useState } from 'react';
import { useClaimFlow } from '../context/ClaimFlowContext';
import { Icon } from '../components/Icon';
import heroIllustration from '../assets/claimflow_hero_healthcare_illustration.jpeg';

export function LandingPage() {
  const { navigate, darkMode, toggleDarkMode, pushToast } = useClaimFlow();
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoName, setDemoName] = useState('');
  const [demoOrg, setDemoOrg] = useState('');
  const [demoEmail, setDemoEmail] = useState('');

  const handleDemoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoName.trim() || !demoEmail.trim()) {
      pushToast('warning', 'Please enter your name and corporate email.');
      return;
    }
    pushToast('warning', 'Demo requests are not connected to a backend endpoint yet.');
  };

  return (
    <div className="min-h-screen bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background font-body">
      {/* Sticky Glassmorphic Navigation */}
      <header className="sticky top-0 z-40 w-full border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/85 dark:bg-dark-surface/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg h-16 flex items-center justify-between gap-gutter-md">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 shrink-0"
          >
            <div className="w-9 h-9 rounded-md bg-light-primary dark:bg-dark-primary flex items-center justify-center text-light-on-primary dark:text-dark-on-primary shadow-sm">
              <Icon name="health_and_safety" className="text-[20px]" />
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface leading-none whitespace-nowrap">
                ClaimFlow
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                by Arogya Mitra TPA
              </span>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-gutter-lg" aria-label="Primary">
            <a
              href="#features"
              className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors whitespace-nowrap"
            >
              Features
            </a>
            <a
              href="#workflow"
              className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors whitespace-nowrap"
            >
              How It Works
            </a>
            <a
              href="#partners"
              className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors whitespace-nowrap"
            >
              Partners
            </a>
            <a
              href="#faq"
              className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors whitespace-nowrap"
            >
              FAQs
            </a>
          </nav>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle dark mode"
              className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors"
            >
              <Icon name={darkMode ? 'light_mode' : 'dark_mode'} className="text-[20px]" />
            </button>
            <button
              type="button"
              onClick={() => navigate('login')}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-primary dark:text-dark-primary font-label text-label-lg hover:bg-light-secondary-container dark:hover:bg-dark-secondary-container transition-colors whitespace-nowrap"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => navigate('register')}
              className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-secondary transition-colors shadow-sm whitespace-nowrap"
            >
              Register
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg py-section">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
              <div className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
                <Icon name="verified_user" className="text-[16px]" />
                <span className="font-label text-label-sm">
                  IRDAI-Aligned Cashless Claims Engine • Release 1.0
                </span>
              </div>

              <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                Cashless Health Claims, Decided in Under an Hour.
              </h1>

              <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty max-w-prose">
                Built for Third-Party Administrators, Insurers, and Network Hospitals. Verify member
                cover in under 60 seconds, enforce rule-based room rent &amp; co-pay deductions line
                by line, and protect family floater balances in real time.
              </p>

              <div className="flex flex-wrap items-center gap-gutter-md">
                <button
                  type="button"
                  onClick={() => navigate('dashboard')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-secondary transition-colors shadow-sm"
                >
                  <Icon name="dashboard" className="text-[20px]" />
                  <span className="font-label text-label-lg">Open Live Console</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDemoModalOpen(true)}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:border-light-primary transition-colors"
                >
                  <Icon
                    name="play_circle"
                    className="text-[20px] text-light-primary dark:text-dark-primary"
                  />
                  <span className="font-label text-label-lg">Request Demo</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-gutter-md pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
                <div>
                  <div className="font-headline text-headline-md text-light-primary dark:text-dark-primary tabular-nums">
                    3,10,000+
                  </div>
                  <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Covered Members
                  </div>
                </div>
                <div>
                  <div className="font-headline text-headline-md text-light-primary dark:text-dark-primary tabular-nums">
                    5,200/mo
                  </div>
                  <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Cashless Requests
                  </div>
                </div>
                <div>
                  <div className="font-headline text-headline-md text-success tabular-nums">
                    42 min
                  </div>
                  <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Avg. 1st Response SLA
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md shadow-sm">
                <img
                  src={heroIllustration}
                  alt="Digital healthcare platform connecting hospitals, clinicians, and insurance claims"
                  className="block w-full aspect-video rounded-md object-cover"
                />
                <div className="mt-gutter-md grid grid-cols-2 gap-gutter-sm">
                  <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm flex items-center gap-2.5">
                    <Icon name="check_circle" className="text-success text-[20px]" />
                    <div>
                      <div className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                        Zero Overrun
                      </div>
                      <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Atomic Floater Holds
                      </div>
                    </div>
                  </div>
                  <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm flex items-center gap-2.5">
                    <Icon name="shield_lock" className="text-info text-[20px]" />
                    <div>
                      <div className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                        Insurer Isolation
                      </div>
                      <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Strict Tenant Scoping
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section
          id="features"
          className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg py-section border-t border-light-outline-variant dark:border-dark-outline-variant"
        >
          <div className="max-w-2xl mb-gutter-xl">
            <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface mb-2">
              Engineered for High-Volume TPA Operations
            </h2>
            <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Every rule from admission date cover checks to proportionate room-rent deductions is
              enforced automatically—never left to manual spreadsheets.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            <article className="h-full rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
              <Icon
                name="person_search"
                className="text-light-primary dark:text-dark-primary text-[28px]"
              />
              <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Sub-Minute Cover Lookup
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Search 3.1 lakh members by Member ID, Corporate + Name, or Mobile. Validates
                admission date against joiner/leaver cover windows instantly.
              </p>
            </article>

            <article className="h-full rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
              <Icon
                name="calculate"
                className="text-light-primary dark:text-dark-primary text-[28px]"
              />
              <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Line-by-Line Final Bill Engine
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Applies 60+ non-payable exclusions, proportionate room-rent deductions (excluding
                pharmacy &amp; consumables), and co-pay to the exact rupee.
              </p>
            </article>

            <article className="h-full rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
              <Icon
                name="history_edu"
                className="text-light-primary dark:text-dark-primary text-[28px]"
              />
              <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Immutable Audit &amp; SLA Clock
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Sequential stage enforcement with zero deletions. Tracks time-to-first-response
                with automatic query-pause for IRDAI compliance.
              </p>
            </article>
          </div>
        </section>

        {/* How ClaimFlow Works */}
        <section
          id="workflow"
          className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg py-section border-t border-light-outline-variant dark:border-dark-outline-variant"
        >
          <div className="max-w-2xl mb-gutter-xl">
            <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface mb-2">
              How Cashless Claims Move Through ClaimFlow
            </h2>
            <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Strict stage transitions ensure no claim skips medical review or required discharge
              documentation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter-md">
            {[
              {
                step: 'STEP 1 • DESK',
                title: 'Pre-Auth Intake',
                desc: 'Verify active member cover, network hospital status, and generate gap-free branch claim number.',
                target: 'register-claim' as const,
              },
              {
                step: 'STEP 2 • MEDICAL',
                title: 'Clinical Review',
                desc: 'Medical Officers approve initial holds, raise queries (pausing SLA), or escalate denials to Senior MO.',
                target: 'claim-details' as const,
              },
              {
                step: 'STEP 3 • STAY',
                title: 'Enhancements',
                desc: 'Process mid-stay estimate revisions with atomic family floater balance locks.',
                target: 'claim-details' as const,
              },
              {
                step: 'STEP 4 • DISCHARGE',
                title: 'Final Settlement',
                desc: 'Issue transparent Authorisation Letter & Final Bill Processing Sheet PDFs to the hospital.',
                target: 'final-bill' as const,
              },
            ].map((item) => (
              <button
                key={item.step}
                type="button"
                onClick={() => navigate(item.target)}
                className="text-left rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-2 hover:border-light-primary transition-colors"
              >
                <span className="font-mono text-mono-md text-light-primary dark:text-dark-primary">
                  {item.step}
                </span>
                <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  {item.title}
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {item.desc}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* Partners & Insurers */}
        <section
          id="partners"
          className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg py-section border-t border-light-outline-variant dark:border-dark-outline-variant"
        >
          <div className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-xl">
              <div>
                <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface mb-gutter-md">
                  Partner Insurance Companies
                </h3>
                <div className="grid grid-cols-2 gap-gutter-sm">
                  {['Star Health Allied', 'ICICI Lombard GIC', 'Niva Bupa Health', 'HDFC ERGO General'].map(
                    (name) => (
                      <div
                        key={name}
                        className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
                      >
                        {name}
                      </div>
                    ),
                  )}
                </div>
              </div>
              <div>
                <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface mb-gutter-md">
                  Network Hospital Groups
                </h3>
                <div className="grid grid-cols-2 gap-gutter-sm">
                  {['Apollo Hospitals', 'KIMS Hyderabad', 'Yashoda Hospitals', 'Care & AIG Hospitals'].map(
                    (name) => (
                      <div
                        key={name}
                        className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
                      >
                        {name}
                      </div>
                    ),
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQs */}
        <section id="faq" className="max-w-4xl mx-auto px-gutter-md lg:px-gutter-lg py-section">
          <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface mb-gutter-lg text-center">
            Frequently Asked Questions
          </h2>
          <div className="flex flex-col gap-gutter-sm">
            <details
              className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg"
              open
            >
              <summary className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface cursor-pointer">
                How does ClaimFlow prevent family floater sum insured overruns?
              </summary>
              <p className="mt-2 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                When an initial approval or enhancement is granted, ClaimFlow places an atomic hold
                on the family&apos;s available sum insured balance immediately, so concurrent
                admissions see the updated balance in real time.
              </p>
            </details>
            <details className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg">
              <summary className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface cursor-pointer">
                Can an Insurer Viewer access another insurer&apos;s claims?
              </summary>
              <p className="mt-2 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No. Every API query and UI view enforces strict tenant and insurer scoping—Insurer
                Viewers only see read-only records belonging to their assigned insurer.
              </p>
            </details>
          </div>
        </section>
      </main>

      <footer className="border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface py-gutter-xl">
        <div className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg flex flex-col sm:flex-row items-center justify-between gap-gutter-md">
          <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            © 2026 ClaimFlow • Arogya Mitra TPA Services Private Limited, Hyderabad. All rights
            reserved.
          </div>
          <div className="flex items-center gap-gutter-lg font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <button
              type="button"
              onClick={() => pushToast('info', 'Privacy Policy: All PHI is tenant-scoped and audited.')}
              className="hover:text-light-primary dark:hover:text-dark-primary"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => pushToast('info', 'Terms & Conditions: IRDAI cashless SLA compliance.')}
              className="hover:text-light-primary dark:hover:text-dark-primary"
            >
              Terms &amp; Conditions
            </button>
            <button
              type="button"
              onClick={() => setDemoModalOpen(true)}
              className="hover:text-light-primary dark:hover:text-dark-primary"
            >
              Contact Support
            </button>
          </div>
        </div>
      </footer>

      {/* Request Demo Modal */}
      {demoModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-gutter-md"
          onClick={() => setDemoModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Request ClaimFlow Demo
              </h3>
              <button
                type="button"
                onClick={() => setDemoModalOpen(false)}
                aria-label="Close"
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <form onSubmit={handleDemoSubmit} className="flex flex-col gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Full Name</span>
                <input
                  type="text"
                  value={demoName}
                  onChange={(e) => setDemoName(e.target.value)}
                  placeholder="Dr. Kavitha Reddy"
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Organisation</span>
                <input
                  type="text"
                  value={demoOrg}
                  onChange={(e) => setDemoOrg(e.target.value)}
                  placeholder="TPA / Insurer / Hospital Group"
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Corporate Email</span>
                <input
                  type="email"
                  value={demoEmail}
                  onChange={(e) => setDemoEmail(e.target.value)}
                  placeholder="name@organisation.in"
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low px-3 py-2 font-body text-body-md"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDemoModalOpen(false)}
                  className="px-4 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-sm"
                >
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
