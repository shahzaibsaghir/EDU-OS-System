import React, { useState, useEffect } from 'react';
import { EduOSLogo } from '../EduOSLogo';
import {
  Shield,
  KeyRound,
  Smartphone,
  QrCode,
  Copy,
  Check,
  RotateCcw,
  Eye,
  EyeOff,
  AlertTriangle,
  Download,
  LifeBuoy,
} from 'lucide-react';

export interface PlatformAdminAuthSession {
  username: string;
  token: string | null;
}

interface PlatformAdminGatewayProps {
  onAuthenticated: (session: PlatformAdminAuthSession) => void;
}

type AuthStep = 'loading' | 'initial_setup' | 'pin' | 'totp';

export const PlatformAdminGateway: React.FC<PlatformAdminGatewayProps> = ({
  onAuthenticated,
}) => {
  const [step, setStep] = useState<AuthStep>('loading');
  const [challengeToken, setChallengeToken] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // First-run PIN setup (only when no PLATFORM_ADMIN_PIN env var & no configured PIN)
  const [setupPin, setSetupPin] = useState('');
  const [setupConfirmPin, setSetupConfirmPin] = useState('');

  // Step 1: PIN
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);

  // Step 2: Authenticator TOTP or Recovery Code
  const [totpCode, setTotpCode] = useState('');
  const [useRecoveryMode, setUseRecoveryMode] = useState(false);
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [recoveryCodesRemaining, setRecoveryCodesRemaining] = useState<number | null>(null);

  // First-time Authenticator enrollment data returned after Step 1
  const [totpSetupRequired, setTotpSetupRequired] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);
  const [manualSecret, setManualSecret] = useState<string | null>(null);
  const [enrollmentRecoveryCodes, setEnrollmentRecoveryCodes] = useState<string[]>([]);
  const [recoveryCodesSavedAck, setRecoveryCodesSavedAck] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  // Controlled Authenticator Reset (shown only when existing TOTP secret fails decryption)
  const [controlledRecoveryAvailable, setControlledRecoveryAvailable] = useState(false);
  const [resetTokenConfigured, setResetTokenConfigured] = useState(false);
  const [totpBrokenDetected, setTotpBrokenDetected] = useState(false);
  const [recoveryResetStage, setRecoveryResetStage] = useState<'none' | 'authorize' | 'enroll'>('none');
  const [resetProofType, setResetProofType] = useState<'recovery_code' | 'reset_token'>('recovery_code');
  const [resetProofCode, setResetProofCode] = useState('');
  const [resetProofToken, setResetProofToken] = useState('');
  const [resetChallengeToken, setResetChallengeToken] = useState('');
  const [resetVerifyCode, setResetVerifyCode] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/platform-admin/status', { credentials: 'include' })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.authenticated) {
          onAuthenticated({ username: data.operator || 'Platform Admin', token: null });
          return;
        }
        if (data.needsInitialSetup) {
          setStep('initial_setup');
        } else {
          setStep('pin');
        }
        if (data.lockedSeconds > 0) {
          setError(
            `Access temporarily throttled after repeated failed attempts. Retry in ${Math.ceil(
              data.lockedSeconds / 60
            )} minute(s).`
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Unable to reach Platform Security Server.');
          setStep('pin');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [onAuthenticated]);

  const restartSequence = () => {
    setChallengeToken('');
    setPin('');
    setTotpCode('');
    setRecoveryCodeInput('');
    setUseRecoveryMode(false);
    setTotpSetupRequired(false);
    setQrCodeDataUrl(null);
    setManualSecret(null);
    setEnrollmentRecoveryCodes([]);
    setRecoveryCodesSavedAck(false);
    setControlledRecoveryAvailable(false);
    setResetTokenConfigured(false);
    setTotpBrokenDetected(false);
    setRecoveryResetStage('none');
    setResetProofCode('');
    setResetProofToken('');
    setResetChallengeToken('');
    setResetVerifyCode('');
    setError(null);
    setStep('pin');
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (setupPin.trim() !== setupConfirmPin.trim()) {
      setError('Platform Access PINs do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/platform-admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'EduOS-Platform' },
        credentials: 'include',
        body: JSON.stringify({ pin: setupPin.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Initial PIN setup failed.');
        return;
      }
      setSetupPin('');
      setSetupConfirmPin('');
      setStep('pin');
    } catch {
      setError('Failed to save initial Platform Access PIN.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStepPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/platform-admin/auth/step-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'EduOS-Platform' },
        credentials: 'include',
        body: JSON.stringify({ pin: pin.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'PIN verification failed.');
        return;
      }
      setChallengeToken(data.challengeToken);
      setPin('');
      setTotpSetupRequired(Boolean(data.totpSetupRequired));
      setQrCodeDataUrl(data.qrCodeDataUrl || null);
      setManualSecret(data.manualSecret || null);
      setEnrollmentRecoveryCodes(Array.isArray(data.recoveryCodes) ? data.recoveryCodes : []);
      setRecoveryCodesRemaining(
        typeof data.recoveryCodesRemaining === 'number' ? data.recoveryCodesRemaining : null
      );
      const isBroken = data.totpDecryptionHealthy === false;
      const recoveryReady = Boolean(data.controlledRecoveryAvailable);
      const hasEnvResetToken = Boolean(data.resetTokenConfigured);
      setTotpBrokenDetected(isBroken);
      setControlledRecoveryAvailable(recoveryReady);
      setResetTokenConfigured(hasEnvResetToken);
      setResetProofType(
        hasEnvResetToken && !(Number(data.recoveryCodesRemaining) > 0)
          ? 'reset_token'
          : 'recovery_code'
      );
      setRecoveryResetStage('none');
      setRecoveryCodesSavedAck(false);
      setUseRecoveryMode(false);
      setStep('totp');
    } catch {
      setError('Network error during Platform PIN verification.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStepTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (totpSetupRequired && enrollmentRecoveryCodes.length > 0 && !recoveryCodesSavedAck) {
      setError('Please confirm that you have copied or downloaded your 5 Recovery Codes.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = useRecoveryMode
        ? { recoveryCode: recoveryCodeInput.trim(), challengeToken }
        : { code: totpCode.trim(), challengeToken };

      const res = await fetch('/api/platform-admin/auth/step-totp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'EduOS-Platform' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.errorCode === 'TOTP_KEY_MISSING' || data.errorCode === 'TOTP_KEY_MISMATCH') {
          setTotpBrokenDetected(true);
          setControlledRecoveryAvailable(true);
        }
        setError(data.error || 'Authenticator verification failed.');
        if (res.status === 401 && String(data.error || '').includes('expired')) {
          restartSequence();
        }
        return;
      }
      setQrCodeDataUrl(null);
      setManualSecret(null);
      setEnrollmentRecoveryCodes([]);
      setChallengeToken('');
      setTotpCode('');
      setRecoveryCodeInput('');
      onAuthenticated({
        username: data.admin?.username || 'Platform Admin',
        token: data.token || null,
      });
    } catch {
      setError('Network error during Authenticator verification.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBeginControlledReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const body =
        resetProofType === 'reset_token'
          ? { challengeToken, recoveryToken: resetProofToken.trim() }
          : { challengeToken, recoveryCode: resetProofCode.trim() };

      const res = await fetch('/api/platform-admin/auth/totp-recovery/begin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'EduOS-Platform' },
        credentials: 'include',
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Controlled Authenticator reset authorization failed.');
        return;
      }
      setResetChallengeToken(data.resetChallengeToken);
      setQrCodeDataUrl(data.qrCodeDataUrl || null);
      setManualSecret(data.manualSecret || null);
      setEnrollmentRecoveryCodes(Array.isArray(data.recoveryCodes) ? data.recoveryCodes : []);
      setRecoveryCodesSavedAck(false);
      setResetProofCode('');
      setResetProofToken('');
      setResetVerifyCode('');
      setRecoveryResetStage('enroll');
    } catch {
      setError('Network error while initializing Authenticator recovery.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCommitControlledReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (enrollmentRecoveryCodes.length > 0 && !recoveryCodesSavedAck) {
      setError('Please confirm that you have copied or downloaded your 5 new Recovery Codes.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/platform-admin/auth/totp-recovery/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'EduOS-Platform' },
        credentials: 'include',
        body: JSON.stringify({
          challengeToken,
          resetChallengeToken,
          code: resetVerifyCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'New Authenticator verification failed.');
        return;
      }
      setQrCodeDataUrl(null);
      setManualSecret(null);
      setEnrollmentRecoveryCodes([]);
      setResetChallengeToken('');
      setResetVerifyCode('');
      setRecoveryResetStage('none');
      setTotpBrokenDetected(false);
      setControlledRecoveryAvailable(false);
      setChallengeToken('');
      onAuthenticated({
        username: data.admin?.username || 'Platform Admin',
        token: data.token || null,
      });
    } catch {
      setError('Network error while committing new Authenticator enrollment.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyManualSecret = () => {
    if (!manualSecret) return;
    navigator.clipboard?.writeText(manualSecret).catch(() => {});
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  const copyAllRecoveryCodes = () => {
    if (enrollmentRecoveryCodes.length === 0) return;
    navigator.clipboard?.writeText(enrollmentRecoveryCodes.join('\n')).catch(() => {});
    setCopiedRecovery(true);
    setTimeout(() => setCopiedRecovery(false), 2000);
  };

  const downloadRecoveryCodes = () => {
    if (enrollmentRecoveryCodes.length === 0) return;
    const text = [
      'EduOS Platform Admin — Single-Use Recovery Codes',
      `Generated: ${new Date().toISOString()}`,
      'Keep these codes offline in a secure password vault. Each code works once.',
      '',
      ...enrollmentRecoveryCodes.map((code, idx) => `${idx + 1}. ${code}`),
      '',
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eduos-platform-recovery-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentStepIndex = step === 'pin' ? 1 : step === 'totp' ? 2 : 0;

  return (
    <div className="min-h-screen bg-[#071729] text-slate-100 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="bg-[#0B2239] border border-white/10 rounded-2xl p-8 space-y-6 shadow-2xl">
          <div className="pb-3 border-b border-white/10">
            <EduOSLogo
              variant="gateway"
              darkSurface={true}
              subtitle="Private Platform Control Center"
            />
          </div>

          <div className="flex items-center gap-3.5 border-b border-white/10 pb-4">
            <div className="w-11 h-11 rounded-xl bg-[#0D9488]/20 text-[#2DD4BF] flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-white tracking-tight">
                Platform Admin Gate
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">
                {step === 'initial_setup'
                  ? 'First-Run PIN Provisioning'
                  : '2-Step PIN & Authenticator Verification'}
              </p>
            </div>
          </div>

          {currentStepIndex > 0 && (
            <div className="grid grid-cols-2 gap-2 text-[11px] font-semibold">
              {[
                { num: 1, label: 'Platform PIN' },
                { num: 2, label: 'Authenticator' },
              ].map((item) => {
                const done = currentStepIndex > item.num;
                const active = currentStepIndex === item.num;
                return (
                  <div
                    key={item.num}
                    className={`py-2 px-3 rounded-lg text-center border transition-colors ${
                      done
                        ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                        : active
                        ? 'bg-[#0D9488]/25 border-[#14B8A6] text-white'
                        : 'bg-[#071729]/60 border-white/10 text-slate-400'
                    }`}
                  >
                    0{item.num} · {item.label}
                  </div>
                );
              })}
            </div>
          )}

          {error && (
            <div className="p-3.5 bg-red-950/70 border border-red-800 text-red-200 rounded-xl text-xs font-semibold flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" />
              <span>{error}</span>
            </div>
          )}

          {step === 'loading' && (
            <div className="py-10 text-center space-y-3">
              <div className="w-8 h-8 border-2 border-[#14B8A6] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-slate-300">Verifying security state...</p>
            </div>
          )}

          {step === 'initial_setup' && (
            <form onSubmit={handleBootstrap} className="space-y-4">
              <div className="p-3 rounded-xl bg-[#071729] border border-teal-500/30 text-xs text-slate-300 leading-relaxed">
                No Platform Access PIN is configured in environment secrets yet. Set your master Platform Access PIN below (hashed on the server with scrypt; Authenticator QR enrollment &amp; 5 single-use recovery codes follow immediately in Step 2).
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">
                  Platform Access PIN (4–12 digits)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  minLength={4}
                  maxLength={12}
                  placeholder="Enter numeric access PIN"
                  value={setupPin}
                  onChange={(e) => setSetupPin(e.target.value.replace(/\D/g, ''))}
                  className="w-full px-3.5 py-2.5 bg-[#071729] border border-white/15 rounded-xl text-sm font-mono tracking-widest text-white outline-none focus:border-[#14B8A6]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">
                  Confirm Platform Access PIN
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  minLength={4}
                  maxLength={12}
                  placeholder="Re-enter numeric access PIN"
                  value={setupConfirmPin}
                  onChange={(e) => setSetupConfirmPin(e.target.value.replace(/\D/g, ''))}
                  className="w-full px-3.5 py-2.5 bg-[#071729] border border-white/15 rounded-xl text-sm font-mono tracking-widest text-white outline-none focus:border-[#14B8A6]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#0D9488] hover:bg-[#14B8A6] disabled:opacity-60 text-white rounded-xl text-sm font-bold transition-colors"
              >
                {submitting ? 'Provisioning Security Vault...' : 'Claim Platform Access PIN'}
              </button>
            </form>
          )}

          {step === 'pin' && (
            <form onSubmit={handleStepPin} className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#2DD4BF]">
                <KeyRound className="w-4 h-4" />
                <span>Step 1 of 2 · Platform Access PIN</span>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">
                  Enter Platform Access PIN
                </label>
                <div className="relative">
                  <input
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    required
                    autoFocus
                    placeholder="••••••"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    className="w-full px-3.5 py-2.5 pr-10 bg-[#071729] border border-white/15 rounded-xl text-sm font-mono tracking-widest text-white outline-none focus:border-[#14B8A6]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    aria-label="Toggle PIN visibility"
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#0D9488] hover:bg-[#14B8A6] disabled:opacity-60 text-white rounded-xl text-sm font-bold transition-colors"
              >
                {submitting ? 'Verifying PIN...' : 'Verify PIN & Continue'}
              </button>
            </form>
          )}

          {step === 'totp' && recoveryResetStage === 'none' && (
            <form onSubmit={handleStepTotp} className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#2DD4BF]">
                <span className="flex items-center gap-2">
                  {useRecoveryMode ? (
                    <LifeBuoy className="w-4 h-4" />
                  ) : (
                    <Smartphone className="w-4 h-4" />
                  )}
                  Step 2 of 2 · {useRecoveryMode ? 'Recovery Code' : 'Authenticator (TOTP)'}
                </span>
                <button
                  type="button"
                  onClick={restartSequence}
                  className="text-slate-400 hover:text-white flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              </div>

              {!totpSetupRequired && (totpBrokenDetected || controlledRecoveryAvailable) && (
                <div className="p-3.5 rounded-xl bg-amber-950/50 border border-amber-500/40 space-y-2.5">
                  <div className="flex items-start gap-2 text-xs text-amber-200 leading-relaxed">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                    <div>
                      <p className="font-bold text-amber-100">
                        {totpBrokenDetected
                          ? 'Stored Authenticator Key Mismatch Detected'
                          : 'Controlled Authenticator Reset Authorized'}
                      </p>
                      <p className="text-[11px] text-amber-200/90 mt-0.5">
                        Your Platform PIN, Attendance Hub tokens, institutions, and audit logs are preserved. Authorize a one-time reset below to enroll Google Authenticator cleanly.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setRecoveryResetStage('authorize');
                    }}
                    className="w-full py-2 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-100 text-xs font-bold transition-colors"
                  >
                    Begin Controlled Authenticator Reset
                  </button>
                </div>
              )}

              {totpSetupRequired && qrCodeDataUrl && (
                <div className="p-4 rounded-xl bg-[#071729] border border-teal-500/30 space-y-3.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <QrCode className="w-4 h-4 text-[#2DD4BF]" />
                    <span>First-Time Authenticator Enrollment</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Scan this QR code with <strong>Google Authenticator</strong>,{' '}
                    <strong>Microsoft Authenticator</strong>, or <strong>Authy</strong>. Your encrypted TOTP secret is protected with AES-256-GCM.
                  </p>
                  <div className="flex justify-center bg-white p-3 rounded-xl">
                    <img
                      src={qrCodeDataUrl}
                      alt="Authenticator TOTP QR Code"
                      className="w-44 h-44 object-contain"
                    />
                  </div>
                  {manualSecret && (
                    <div className="flex items-center justify-between gap-2 bg-[#0B2239] border border-white/10 rounded-lg px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-400 uppercase">Manual Setup Key</p>
                        <p className="font-mono text-xs text-teal-300 truncate">{manualSecret}</p>
                      </div>
                      <button
                        type="button"
                        onClick={copyManualSecret}
                        className="px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-xs font-semibold text-white flex items-center gap-1 shrink-0"
                      >
                        {copiedSecret ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedSecret ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  )}

                  {enrollmentRecoveryCodes.length > 0 && (
                    <div className="pt-3 border-t border-white/10 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-amber-300">
                          Save Your 5 Single-Use Recovery Codes
                        </p>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={copyAllRecoveryCodes}
                            className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white flex items-center gap-1"
                          >
                            {copiedRecovery ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedRecovery ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={downloadRecoveryCodes}
                            className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" />
                            <span>.txt</span>
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 bg-[#0B2239] p-2.5 rounded-lg border border-white/10">
                        {enrollmentRecoveryCodes.map((rc, i) => (
                          <div
                            key={rc}
                            className="flex items-center justify-between text-xs font-mono"
                          >
                            <span className="text-slate-400">#{i + 1}</span>
                            <span className="text-emerald-300 font-semibold">{rc}</span>
                          </div>
                        ))}
                      </div>
                      <label className="flex items-start gap-2 text-[11px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={recoveryCodesSavedAck}
                          onChange={(e) => setRecoveryCodesSavedAck(e.target.checked)}
                          className="mt-0.5 accent-[#0D9488]"
                        />
                        <span>
                          I have saved these 5 single-use recovery codes securely (they will not be shown again).
                        </span>
                      </label>
                    </div>
                  )}
                </div>
              )}

              {!useRecoveryMode ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-200 mb-1">
                    6-Digit Authenticator Code (Google / Microsoft / Authy)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    autoFocus
                    maxLength={6}
                    pattern="\d{6}"
                    placeholder="000000"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full px-3.5 py-3 bg-[#071729] border border-white/15 rounded-xl text-center text-lg font-mono tracking-[0.45em] text-white outline-none focus:border-[#14B8A6]"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-200 mb-1">
                    Enter Single-Use Recovery Code ({recoveryCodesRemaining ?? 'Unused'} available)
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="EDUOS-XXXX-XXXX"
                    value={recoveryCodeInput}
                    onChange={(e) => setRecoveryCodeInput(e.target.value.toUpperCase())}
                    className="w-full px-3.5 py-3 bg-[#071729] border border-white/15 rounded-xl text-center text-sm font-mono tracking-widest text-amber-200 outline-none focus:border-[#14B8A6]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={
                  submitting ||
                  (!useRecoveryMode && totpCode.length !== 6) ||
                  (useRecoveryMode && recoveryCodeInput.trim().length < 8)
                }
                className="w-full py-3 bg-[#0D9488] hover:bg-[#14B8A6] disabled:opacity-60 text-white rounded-xl text-sm font-bold transition-colors"
              >
                {submitting
                  ? 'Verifying...'
                  : useRecoveryMode
                  ? 'Verify Recovery Code & Unlock'
                  : 'Verify 6-Digit Code & Unlock'}
              </button>

              {!totpSetupRequired && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setUseRecoveryMode((prev) => !prev);
                      setError(null);
                    }}
                    className="text-xs font-semibold text-teal-300 hover:underline"
                  >
                    {useRecoveryMode
                      ? 'Use 6-digit Authenticator Code instead'
                      : 'Lost your authenticator? Use a Recovery Code'}
                  </button>
                </div>
              )}
            </form>
          )}

          {step === 'totp' && recoveryResetStage === 'authorize' && (
            <form onSubmit={handleBeginControlledReset} className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-amber-300">
                <span className="flex items-center gap-2">
                  <LifeBuoy className="w-4 h-4" />
                  Controlled Authenticator Reset · Owner Proof
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRecoveryResetStage('none');
                    setError(null);
                  }}
                  className="text-slate-400 hover:text-white flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> Back
                </button>
              </div>

              <div className="p-3 rounded-xl bg-[#071729] border border-white/10 text-[11px] text-slate-300 leading-relaxed">
                Platform PIN alone is not sufficient. Verify ownership using an unused{' '}
                <strong>Single-Use Recovery Code</strong> or your server-configured{' '}
                <strong>Owner Recovery Authorization Token</strong>. Existing security records remain intact until new 6-digit verification completes.
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setResetProofType('recovery_code');
                    setError(null);
                  }}
                  className={`py-2 px-3 rounded-lg border transition-colors ${
                    resetProofType === 'recovery_code'
                      ? 'bg-[#0D9488]/25 border-[#14B8A6] text-white'
                      : 'bg-[#071729] border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  Recovery Code
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetProofType('reset_token');
                    setError(null);
                  }}
                  className={`py-2 px-3 rounded-lg border transition-colors ${
                    resetProofType === 'reset_token'
                      ? 'bg-[#0D9488]/25 border-[#14B8A6] text-white'
                      : 'bg-[#071729] border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  Recovery Token
                </button>
              </div>

              {resetProofType === 'recovery_code' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-200 mb-1">
                    Single-Use Recovery Code ({recoveryCodesRemaining ?? 'Unused'} available)
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="EDUOS-XXXX-XXXX"
                    value={resetProofCode}
                    onChange={(e) => setResetProofCode(e.target.value.toUpperCase())}
                    className="w-full px-3.5 py-3 bg-[#071729] border border-white/15 rounded-xl text-center text-sm font-mono tracking-widest text-amber-200 outline-none focus:border-[#14B8A6]"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-200 mb-1">
                    Owner Recovery Authorization Token
                    {!resetTokenConfigured && (
                      <span className="block text-[10px] font-normal text-slate-400 mt-0.5">
                        Configure PLATFORM_ADMIN_TOTP_RESET_TOKEN in Settings &rarr; Secrets if not already set.
                      </span>
                    )}
                  </label>
                  <input
                    type="password"
                    required
                    autoFocus
                    minLength={16}
                    placeholder="Enter server-configured one-time reset token"
                    value={resetProofToken}
                    onChange={(e) => setResetProofToken(e.target.value)}
                    className="w-full px-3.5 py-3 bg-[#071729] border border-white/15 rounded-xl text-sm font-mono text-white outline-none focus:border-[#14B8A6]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={
                  submitting ||
                  (resetProofType === 'recovery_code' && resetProofCode.trim().length < 8) ||
                  (resetProofType === 'reset_token' && resetProofToken.trim().length < 16)
                }
                className="w-full py-3 bg-[#0D9488] hover:bg-[#14B8A6] disabled:opacity-60 text-white rounded-xl text-sm font-bold transition-colors"
              >
                {submitting ? 'Backing Up & Preparing QR...' : 'Back Up State & Generate New QR'}
              </button>
            </form>
          )}

          {step === 'totp' && recoveryResetStage === 'enroll' && (
            <form onSubmit={handleCommitControlledReset} className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#2DD4BF]">
                <span className="flex items-center gap-2">
                  <QrCode className="w-4 h-4" />
                  New Google Authenticator Enrollment
                </span>
                <button
                  type="button"
                  onClick={restartSequence}
                  className="text-slate-400 hover:text-white flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> Cancel
                </button>
              </div>

              {qrCodeDataUrl && (
                <div className="p-4 rounded-xl bg-[#071729] border border-teal-500/30 space-y-3.5">
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Security state backed up. Open <strong>Google Authenticator</strong>, tap{' '}
                    <strong>Add Account</strong>, scan this QR code, and enter the new 6-digit code below. Old recovery codes remain active until verified.
                  </p>
                  <div className="flex justify-center bg-white p-3 rounded-xl">
                    <img
                      src={qrCodeDataUrl}
                      alt="New Google Authenticator QR Code"
                      className="w-44 h-44 object-contain"
                    />
                  </div>
                  {manualSecret && (
                    <div className="flex items-center justify-between gap-2 bg-[#0B2239] border border-white/10 rounded-lg px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-400 uppercase">Manual Setup Key</p>
                        <p className="font-mono text-xs text-teal-300 truncate">{manualSecret}</p>
                      </div>
                      <button
                        type="button"
                        onClick={copyManualSecret}
                        className="px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-xs font-semibold text-white flex items-center gap-1 shrink-0"
                      >
                        {copiedSecret ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedSecret ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  )}

                  {enrollmentRecoveryCodes.length > 0 && (
                    <div className="pt-3 border-t border-white/10 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-amber-300">
                          Save Your 5 New Recovery Codes
                        </p>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={copyAllRecoveryCodes}
                            className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white flex items-center gap-1"
                          >
                            {copiedRecovery ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedRecovery ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={downloadRecoveryCodes}
                            className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" />
                            <span>.txt</span>
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 bg-[#0B2239] p-2.5 rounded-lg border border-white/10">
                        {enrollmentRecoveryCodes.map((rc, i) => (
                          <div
                            key={rc}
                            className="flex items-center justify-between text-xs font-mono"
                          >
                            <span className="text-slate-400">#{i + 1}</span>
                            <span className="text-emerald-300 font-semibold">{rc}</span>
                          </div>
                        ))}
                      </div>
                      <label className="flex items-start gap-2 text-[11px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={recoveryCodesSavedAck}
                          onChange={(e) => setRecoveryCodesSavedAck(e.target.checked)}
                          className="mt-0.5 accent-[#0D9488]"
                        />
                        <span>
                          I have saved these 5 new recovery codes securely (old codes will be invalidated upon verification).
                        </span>
                      </label>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1">
                  Enter New 6-Digit Google Authenticator Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  autoFocus
                  maxLength={6}
                  pattern="\d{6}"
                  placeholder="000000"
                  value={resetVerifyCode}
                  onChange={(e) => setResetVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full px-3.5 py-3 bg-[#071729] border border-white/15 rounded-xl text-center text-lg font-mono tracking-[0.45em] text-white outline-none focus:border-[#14B8A6]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || resetVerifyCode.length !== 6}
                className="w-full py-3 bg-[#0D9488] hover:bg-[#14B8A6] disabled:opacity-60 text-white rounded-xl text-sm font-bold transition-colors"
              >
                {submitting ? 'Verifying & Committing to Supabase...' : 'Verify 6-Digit Code & Commit Reset'}
              </button>
            </form>
          )}

          <p className="text-[11px] text-slate-400 pt-2 border-t border-white/10">
            All authentication steps and failed verification attempts are recorded by the Platform Security Monitor.
          </p>
        </div>
      </div>
    </div>
  );
};
