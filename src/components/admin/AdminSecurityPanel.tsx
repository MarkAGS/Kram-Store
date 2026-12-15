import { FormEvent, useState } from 'react';
import { Check, CheckCircle2, Copy, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import {
  AuthState,
  changeAdminPassword,
  requestAdminEmailChange,
} from '../../services/authService';

interface AdminSecurityPanelProps {
  authState: AuthState;
  isFirebaseConfigured: boolean;
}

export function AdminSecurityPanel({
  authState,
  isFirebaseConfigured,
}: AdminSecurityPanelProps) {
  const [copiedUid, setCopiedUid] = useState(false);

  // Change password state
  const [pwdCurrent, setPwdCurrent] = useState('');
  const [pwdNew, setPwdNew] = useState('');
  const [pwdConfirm, setPwdConfirm] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);
  const [pwdError, setPwdError] = useState<string | null>(null);

  // Change email state
  const [emailCurrentPwd, setEmailCurrentPwd] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailSuccess, setEmailSuccess] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  const handleCopyUid = async () => {
    if (!authState.uid) return;
    try {
      await navigator.clipboard.writeText(authState.uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      setCopiedUid(false);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);

    if (pwdNew.length < 8) {
      setPwdError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (pwdNew !== pwdConfirm) {
      setPwdError('La confirmación no coincide con la nueva contraseña.');
      return;
    }

    setSavingPwd(true);
    try {
      await changeAdminPassword(pwdCurrent, pwdNew);
      setPwdCurrent('');
      setPwdNew('');
      setPwdConfirm('');
      setPwdSuccess('¡Contraseña actualizada correctamente en Firebase Auth!');
    } catch (err) {
      setPwdError(
        err instanceof Error ? err.message : 'No se pudo actualizar la contraseña.'
      );
    } finally {
      setSavingPwd(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setEmailSuccess(null);

    setSavingEmail(true);
    try {
      await requestAdminEmailChange(emailCurrentPwd, newEmail);
      setEmailCurrentPwd('');
      setNewEmail('');
      setEmailSuccess(
        'Enviamos un enlace de verificación a tu nuevo correo. Ábrelo para completar el cambio.'
      );
    } catch (err) {
      setEmailError(
        err instanceof Error ? err.message : 'No se pudo solicitar el cambio de correo.'
      );
    } finally {
      setSavingEmail(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/10 bg-[#13181F] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
              <h2 className="font-display text-lg font-bold text-white">
                Seguridad y Credenciales de Administrador
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              Tus credenciales reales viven cifradas en Firebase Authentication, nunca en el código fuente de la página.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <span
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                isFirebaseConfigured
                  ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border border-amber-500/40 bg-amber-500/15 text-amber-300'
              }`}
            >
              {isFirebaseConfigured ? 'Firebase Auth Activo' : 'Modo Demo Local'}
            </span>
            <span className="rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-300">
              Página privada (noindex)
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-[#0B0E11] p-3.5">
            <div className="text-[11px] text-slate-400">Correo administrador activo</div>
            <div className="mt-1 truncate font-display text-sm font-bold text-white">
              {authState.email || '—'}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0B0E11] p-3.5">
            <div className="text-[11px] text-slate-400">User UID autorizado en Firestore</div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="truncate font-mono text-xs font-semibold text-emerald-300">
                {authState.uid || '—'}
              </span>
              {authState.uid && (
                <button
                  type="button"
                  onClick={() => void handleCopyUid()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
                >
                  {copiedUid ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{copiedUid ? 'Copiado' : 'Copiar'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {!isFirebaseConfigured && (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
            Estás en <strong>Modo Demo Local</strong>. La contraseña de prueba (<code>admin123</code>) solo funciona en desarrollo local y se desactiva automáticamente al publicar en producción. Cuando conectes Firebase, podrás editar aquí tu correo y contraseña reales.
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handlePasswordSubmit}
          className="space-y-4 rounded-2xl border border-white/10 bg-[#13181F] p-5 sm:p-6"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-emerald-400" />
            <h3 className="font-display text-base font-bold text-white">Cambiar contraseña</h3>
          </div>

          <div>
            <label htmlFor="sec-pwd-current" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Contraseña actual *
            </label>
            <input
              id="sec-pwd-current"
              type="password"
              required
              disabled={!isFirebaseConfigured || savingPwd}
              value={pwdCurrent}
              onChange={(e) => setPwdCurrent(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none disabled:opacity-50"
            />
          </div>

          <div>
            <label htmlFor="sec-pwd-new" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Nueva contraseña (mínimo 8 caracteres) *
            </label>
            <input
              id="sec-pwd-new"
              type="password"
              required
              minLength={8}
              disabled={!isFirebaseConfigured || savingPwd}
              value={pwdNew}
              onChange={(e) => setPwdNew(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none disabled:opacity-50"
            />
          </div>

          <div>
            <label htmlFor="sec-pwd-confirm" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Confirmar nueva contraseña *
            </label>
            <input
              id="sec-pwd-confirm"
              type="password"
              required
              minLength={8}
              disabled={!isFirebaseConfigured || savingPwd}
              value={pwdConfirm}
              onChange={(e) => setPwdConfirm(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none disabled:opacity-50"
            />
          </div>

          {pwdError && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-300">
              {pwdError}
            </div>
          )}

          {pwdSuccess && (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              <span>{pwdSuccess}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!isFirebaseConfigured || savingPwd}
            className="inline-flex items-center gap-2 rounded-xl bg-[#107C10] px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-600 disabled:opacity-50"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>{savingPwd ? 'Actualizando...' : 'Actualizar contraseña'}</span>
          </button>
        </form>

        <form
          onSubmit={handleEmailSubmit}
          className="space-y-4 rounded-2xl border border-white/10 bg-[#13181F] p-5 sm:p-6"
        >
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-sky-400" />
            <h3 className="font-display text-base font-bold text-white">
              Cambiar correo de acceso
            </h3>
          </div>

          <p className="text-xs text-slate-400">
            Por seguridad, Firebase enviará un enlace de confirmación al nuevo correo antes de reemplazar el actual.
          </p>

          <div>
            <label htmlFor="sec-email-new" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Nuevo correo electrónico *
            </label>
            <input
              id="sec-email-new"
              type="email"
              required
              disabled={!isFirebaseConfigured || savingEmail}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="nuevo-admin@tudominio.com"
              className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400/60 focus:outline-none disabled:opacity-50"
            />
          </div>

          <div>
            <label htmlFor="sec-email-pwd" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Contraseña actual para confirmar *
            </label>
            <input
              id="sec-email-pwd"
              type="password"
              required
              disabled={!isFirebaseConfigured || savingEmail}
              value={emailCurrentPwd}
              onChange={(e) => setEmailCurrentPwd(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400/60 focus:outline-none disabled:opacity-50"
            />
          </div>

          {emailError && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-300">
              {emailError}
            </div>
          )}

          {emailSuccess && (
            <div className="inline-flex items-start gap-1.5 text-xs font-semibold text-emerald-400">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{emailSuccess}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!isFirebaseConfigured || savingEmail}
            className="inline-flex items-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/20 px-4 py-2.5 text-xs font-bold text-sky-100 transition hover:bg-sky-500/30 disabled:opacity-50"
          >
            <Mail className="h-3.5 w-3.5" />
            <span>{savingEmail ? 'Enviando verificación...' : 'Enviar enlace de cambio'}</span>
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#13181F] p-5 text-xs text-slate-300">
        <h3 className="font-display text-sm font-bold text-white">
          Cómo queda protegido tu panel al publicar
        </h3>
        <ul className="mt-2 list-inside list-disc space-y-1 text-slate-400">
          <li>
            La tienda pública (<code>/</code>) no incluye ningún enlace ni código del panel de administración.
          </li>
          <li>
            El acceso de prueba local (<code>admin123</code>) queda bloqueado automáticamente en producción.
          </li>
          <li>
            Aunque alguien entre a <code>/admin.html</code>, Firestore (<code>firestore.rules</code>) rechaza cualquier escritura salvo que el usuario haya iniciado sesión y su <code>UID</code> exista en <code>admins/&#123;uid&#125;</code>.
          </li>
        </ul>
      </div>
    </div>
  );
}
