import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface ConfirmMutationRequest {
  title: string;
  description: string;
  affectedSummary?: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface ConfirmMutationModalProps {
  request: ConfirmMutationRequest | null;
  busy?: boolean;
  onClose: () => void;
}

export const ConfirmMutationModal: React.FC<ConfirmMutationModalProps> = ({
  request,
  busy = false,
  onClose,
}) => {
  if (!request) return null;

  return (
    <div className="fixed inset-0 z-[320] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                request.destructive
                  ? 'bg-red-50 text-red-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">{request.title}</h3>
              <p className="text-xs text-slate-500">Google Workspace Action Confirmation</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="text-slate-400 hover:text-slate-700 p-1"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed">{request.description}</p>

        {request.affectedSummary && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-700">
            {request.affectedSummary}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-lg border border-slate-200 whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              await request.onConfirm();
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap disabled:opacity-50 ${
              request.destructive
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-slate-900 hover:bg-slate-800'
            }`}
          >
            {busy ? 'Applying...' : request.confirmLabel || 'Confirm & Execute'}
          </button>
        </div>
      </div>
    </div>
  );
};
