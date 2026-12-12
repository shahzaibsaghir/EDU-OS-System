import React, { useState } from 'react';
import { CheckCircle2, CloudOff, ExternalLink, RefreshCw, ShieldCheck, Unplug } from 'lucide-react';
import { GoogleWorkspaceTenantConfig, WorkspaceSyncLog } from '../../types';
import {
  disconnectWorkspaceForInstitution,
  getWorkspaceConnectionInfo,
  signInWorkspaceForInstitution,
} from '../../services/googleWorkspaceAuth';
import { GoogleSignInButton } from './GoogleSignInButton';

interface WorkspaceConnectBannerProps {
  institutionId: string;
  institutionName: string;
  config?: GoogleWorkspaceTenantConfig;
  canManageConnection?: boolean;
  compact?: boolean;
  onConnected?: (email: string) => void;
  onDisconnected?: () => void;
}

export const WorkspaceConnectBanner: React.FC<WorkspaceConnectBannerProps> = ({
  institutionId,
  institutionName,
  config,
  canManageConnection = true,
  compact = false,
  onConnected,
  onDisconnected,
}) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const authInfo = getWorkspaceConnectionInfo(institutionId);
  const recentLogs: WorkspaceSyncLog[] = (config?.syncLogs || []).slice(0, 3);

  const handleConnect = async () => {
    setError(null);
    setBusy(true);
    try {
      const { user } = await signInWorkspaceForInstitution(institutionId);
      if (user.email) {
        onConnected?.(user.email);
      }
    } catch (err: any) {
      setError(err?.message || 'Google Workspace sign-in was cancelled or blocked.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setError(null);
    setBusy(true);
    try {
      await disconnectWorkspaceForInstitution(institutionId);
      onDisconnected?.();
    } catch (err: any) {
      setError(err?.message || 'Failed to disconnect Google Workspace session.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
              authInfo.connected
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            {authInfo.connected ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <CloudOff className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-slate-900">
                Google Workspace Tenant Link
              </h3>
              <span className="text-[11px] font-mono font-semibold text-slate-500">
                {institutionName}
              </span>
            </div>
            {authInfo.connected ? (
              <p className="text-xs text-slate-600 mt-0.5">
                Live OAuth session active as{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {authInfo.email}
                </span>
                {config?.lastSyncedAt && (
                  <span className="text-slate-400 ml-2 font-mono">
                    Last sync: {new Date(config.lastSyncedAt).toLocaleTimeString()}
                  </span>
                )}
              </p>
            ) : (
              <p className="text-xs text-slate-600 mt-0.5">
                Connect {institutionName}&apos;s Google Workspace account to sync Sheets,
                Calendar, Chat, Tasks, Classroom, and Meet. Tokens stay strictly in browser
                memory.
              </p>
            )}
          </div>
        </div>

        {canManageConnection && (
          <div className="flex items-center gap-2.5 shrink-0">
            {authInfo.connected ? (
              <>
                <button
                  type="button"
                  onClick={handleConnect}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                  Switch Account
                </button>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Unplug className="w-3.5 h-3.5" />
                  Disconnect
                </button>
              </>
            ) : (
              <GoogleSignInButton
                onClick={handleConnect}
                loading={busy}
                label="Connect Google Workspace"
              />
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}

      {!compact && recentLogs.length > 0 && (
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-2">
          {recentLogs.map((log) => (
            <div
              key={log.id}
              className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
            >
              <div className="min-w-0">
                <p className="font-semibold text-slate-800 truncate">
                  <span className="uppercase font-mono text-[10px] text-slate-500 mr-1.5">
                    {log.service}
                  </span>
                  {log.summary}
                </p>
                <p className="text-[11px] font-mono text-slate-500">
                  {new Date(log.timestamp).toLocaleTimeString()}
                </p>
              </div>
              {log.externalUrl ? (
                <a
                  href={log.externalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-slate-600 hover:text-slate-900 shrink-0"
                  title="Open in Google Workspace"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
