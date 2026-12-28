import { useClaimFlow } from '../context/ClaimFlowContext';
import { Icon } from './Icon';

export function ToastStack() {
  const { toasts, dismissToast } = useClaimFlow();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] no-print"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const toneClass =
          t.tone === 'success'
            ? 'bg-success-container text-on-success-container border-success/30'
            : t.tone === 'warning'
              ? 'bg-warning-container text-on-warning-container border-warning/30'
              : t.tone === 'error'
                ? 'bg-light-error-container text-light-on-error-container border-light-error/30'
                : 'bg-info-container text-on-info-container border-info/30';
        const iconName =
          t.tone === 'success'
            ? 'check_circle'
            : t.tone === 'warning'
              ? 'warning'
              : t.tone === 'error'
                ? 'error'
                : 'info';

        return (
          <div
            key={t.id}
            className={`rounded-md border px-3.5 py-2.5 shadow-lg flex items-center justify-between gap-2.5 font-body text-body-sm ${toneClass}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Icon name={iconName} className="text-[18px] shrink-0" />
              <span className="truncate">{t.text}</span>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="shrink-0 opacity-70 hover:opacity-100"
            >
              <Icon name="close" className="text-[16px]" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
