import { FormEvent, useState } from 'react';
import { Check, Copy, Info, Lock, LogIn, MailCheck, ShieldAlert } from 'lucide-react';
import { isFirebaseConfigured } from '../../lib/firebase';
import {
  AuthState,
  DEMO_ADMIN_EMAIL,
  DEMO_ADMIN_PASS,
  isDemoLoginAllowed,
  loginAdmin,
  logoutAdmin,
  sendAdminPasswordReset,
} from '../../services/authService';

interface AdminLoginProps {
  authState: AuthState;
}

export function AdminLogin({ authState }: AdminLoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetNotice(null);
    setSubmitting(true);
    try {
      await loginAdmin(email, password);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar sesión. Verifica tu correo y contraseña.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    setError(null);
    setResetNotice(null);
    setSendingReset(true);
    try {
      await sendAdminPasswordReset(email);
      setResetNotice(
        'Si el correo corresponde a una cuenta registrada, recibirás un enlace para restablecer tu contraseña.'
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo enviar el enlace de recuperación.'
      );
    } finally {
      setSendingReset(false);
    }
  };

  const handleFillDemo = () => {
    setEmail(DEMO_ADMIN_EMAIL);
    setPassword(DEMO_ADMIN_PASS);
    setError(null);
  };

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

  if (isFirebaseConfigured && authState.uid && !authState.isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-2xl border border-amber-500/30 bg-[#13181F] p-6 shadow-2xl">
          <div className="flex items-center gap-3 text-amber-400">
            <ShieldAlert className="h-6 w-6" />
            <h1 className="font-display text-xl font-bold text-white">
              Cuenta sin permisos de administrador
            </h1>
          </div>
          <p className="mt-3 text-sm text-slate-300">
            Iniciaste sesión como <span className="font-semibold text-white">{authState.email}</span>, pero este usuario aún no está autorizado en Firestore.
          </p>
          <div className="mt-4 rounded-xl border border-white/10 bg-[#0B0E11] p-4 text-xs text-slate-300">
            <p className="font-semibold text-white">Pasos rápidos en Firebase Console:</p>
            <ol className="mt-2 list-inside list-decimal space-y-1">
              <li>Abre Firestore Database → colección <code className="text-emerald-400">admins</code>.</li>
              <li>Crea un documento con el siguiente <strong>Document ID</strong>:</li>
            </ol>
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#13181F] px-3 py-2 font-mono text-xs text-emerald-300">
              <span className="truncate">{authState.uid}</span>
              <button
                type="button"
                onClick={handleCopyUid}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[11px] font-sans font-semibold text-white hover:bg-white/20"
              >
                {copiedUid ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedUid ? 'Copiado' : 'Copiar UID'}</span>
              </button>
            </div>
            <p className="mt-2 text-slate-400">
              Agrega el campo <code>role</code> = <code>&quot;admin&quot;</code> y recarga esta página.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logoutAdmin()}
            className="mt-5 w-full rounded-xl border border-white/10 bg-[#181F29] py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12 sm:py-16">
      <div className="rounded-2xl border border-white/10 bg-[#13181F] p-6 shadow-2xl sm:p-7">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/30 bg-[#107C10]/20 text-emerald-400">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-white">Panel de Administración</h1>
            <p className="text-xs text-slate-400">
              {isFirebaseConfigured ? 'Autenticación segura con Firebase' : 'Modo Demo Local (solo desarrollo)'}
            </p>
          </div>
        </div>

        {isDemoLoginAllowed && (
          <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-100">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div className="space-y-1.5">
                <p className="font-semibold text-amber-200">
                  Modo Demo Local (solo pruebas en tu PC)
                </p>
                <p className="text-amber-100/80">
                  Al publicar la web, estas claves demo se desactivan automáticamente y solo funcionará tu usuario real de Firebase Auth.
                </p>
                <div className="rounded-lg bg-black/30 px-2.5 py-2 font-mono text-[11px] text-amber-200">
                  Correo: {DEMO_ADMIN_EMAIL}
                  <br />
                  Clave: {DEMO_ADMIN_PASS}
                </div>
                <button
                  type="button"
                  onClick={handleFillDemo}
                  className="inline-flex items-center rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 transition hover:bg-amber-400"
                >
                  Rellenar credenciales demo
                </button>
              </div>
            </div>
          </div>
        )}

        {!isFirebaseConfigured && !isDemoLoginAllowed && (
          <div className="mt-5 rounded-xl border border-red-500/35 bg-red-500/10 p-3.5 text-xs text-red-200">
            <p className="font-semibold">Firebase no está configurado en producción.</p>
            <p className="mt-1 text-red-200/80">
              Por seguridad, el acceso de prueba está deshabilitado. Agrega las variables{' '}
              <code>VITE_FIREBASE_*</code> en Vercel y vuelve a desplegar para iniciar sesión con tu cuenta real.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="admin-email" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Correo electrónico
            </label>
            <input
              id="admin-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu-correo@dominio.com"
              className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Contraseña
            </label>
            <input
              id="admin-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-300">
              {error}
            </div>
          )}

          {resetNotice && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-300">
              <MailCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{resetNotice}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || (!isFirebaseConfigured && !isDemoLoginAllowed)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#107C10] py-3 text-sm font-bold text-white shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-600 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            <span>{submitting ? 'Ingresando...' : 'Entrar al panel'}</span>
          </button>

          {isFirebaseConfigured && (
            <button
              type="button"
              disabled={sendingReset}
              onClick={() => void handlePasswordReset()}
              className="w-full text-center text-xs font-medium text-slate-400 underline-offset-2 transition hover:text-emerald-300 hover:underline disabled:opacity-60"
            >
              {sendingReset
                ? 'Enviando enlace de recuperación...'
                : '¿Olvidaste tu contraseña? Enviar enlace de recuperación'}
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
