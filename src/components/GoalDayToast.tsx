import { CheckIcon, CloseIcon, TargetIcon } from './Icons.tsx';

export type GoalToastItem = {
  id: string;
  kind?: 'due' | 'success';
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
};

type GoalDayToastProps = {
  toasts: GoalToastItem[];
  onDismiss: (id: string) => void;
};

export function GoalDayToast({ toasts, onDismiss }: GoalDayToastProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" aria-live="polite" aria-label="Notifications">
      {toasts.map((toast) => (
        <div key={toast.id} className="toast-item animate-tooltip" role="status">
          <span className="toast-icon" aria-hidden="true">
            {toast.kind === 'success' ? <CheckIcon /> : <TargetIcon />}
          </span>
          <span className="toast-text">
            {toast.message ? (
              toast.message
            ) : (
              <>
                Today is the day for: <strong>{toast.title}</strong>
              </>
            )}
          </span>
          {toast.actionLabel && toast.onAction ? (
            <button
              type="button"
              className="toast-action-btn animate-interactive"
              onClick={toast.onAction}
            >
              {toast.actionLabel}
            </button>
          ) : null}
          <button
            type="button"
            className="toast-dismiss animate-interactive"
            aria-label={`Dismiss notification for ${toast.title}`}
            onClick={() => onDismiss(toast.id)}
          >
            <CloseIcon />
          </button>
        </div>
      ))}
    </div>
  );
}
