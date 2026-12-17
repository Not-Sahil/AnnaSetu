import { AlertCircle, PackageOpen } from 'lucide-react';
import React from 'react';

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-20 w-full animate-pulse rounded-lg border border-[#DFE5DE] bg-white p-4"
        >
          <div className="h-3.5 w-1/3 rounded bg-[#E8EEE5]" />
          <div className="mt-3 h-3 w-2/3 rounded bg-[#F7F7F2]" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon: Icon = PackageOpen,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: typeof PackageOpen;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#DFE5DE] bg-white px-6 py-10 text-center">
      <div className="rounded-lg bg-[#E8EEE5] p-3 text-[#214E36]">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-3.5 text-sm font-semibold text-[#202822]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#647067]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-lg border border-[#F5C6C2] bg-[#FDF2F2] px-6 py-8 text-center"
    >
      <AlertCircle className="h-7 w-7 text-[#B42318]" />
      <h3 className="mt-3 text-sm font-semibold text-[#202822]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#647067]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="btn-primary mt-4 text-xs"
        >
          Try Again
        </button>
      )}
    </div>
  );
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#202822]/40 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-lg border border-[#DFE5DE] bg-white p-5 shadow-elevated">
        <h3 className="text-base font-semibold text-[#202822]">{title}</h3>
        <p className="mt-1.5 text-sm text-[#647067]">{description}</p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="btn-secondary text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-xs font-medium text-white disabled:opacity-50 ${
              destructive ? 'bg-[#B42318] hover:bg-[#912018]' : 'bg-[#214E36] hover:bg-[#183B28]'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
