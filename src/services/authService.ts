import {
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  verifyBeforeUpdateEmail,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { auth } from '../lib/firebaseAuth';

export interface AuthState {
  uid: string | null;
  email: string | null;
  isAdmin: boolean;
  loading: boolean;
}

const DEMO_SESSION_KEY = 'catalogo_demo_admin_session';
const DEMO_AUTH_EVENT = 'catalogo:demo-auth-updated';
export const DEMO_ADMIN_EMAIL = 'admin@catalogo.local';
export const DEMO_ADMIN_PASS = 'admin123';

// Demo login only runs in local development when Firebase env vars are not configured.
// Production builds never expose or accept demo credentials.
export const isDemoLoginAllowed = !isFirebaseConfigured && import.meta.env.DEV;

const BOOTSTRAP_OWNER_UID =
  import.meta.env.VITE_FIREBASE_OWNER_UID?.trim() || 'fpxwV364pLMU7tsHbbGZkHMIEEf2';

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Correo o contraseña incorrectos.';
    case 'auth/invalid-email':
      return 'El formato del correo electrónico no es válido.';
    case 'auth/weak-password':
      return 'La contraseña debe tener al menos 8 caracteres.';
    case 'auth/email-already-in-use':
      return 'Ese correo ya está registrado en otra cuenta.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos seguidos. Espera unos minutos antes de intentar de nuevo.';
    case 'auth/requires-recent-login':
      return 'Por seguridad, vuelve a iniciar sesión antes de modificar tus credenciales.';
    default:
      return err instanceof Error ? err.message : 'Error de autenticación en Firebase.';
  }
}

function readDemoAuthState(): AuthState {
  if (!isDemoLoginAllowed) {
    return { uid: null, email: null, isAdmin: false, loading: false };
  }
  try {
    const raw = sessionStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) {
      return { uid: null, email: null, isAdmin: false, loading: false };
    }
    const parsed = JSON.parse(raw) as { email?: string };
    return {
      uid: 'demo-admin',
      email: parsed.email ?? DEMO_ADMIN_EMAIL,
      isAdmin: true,
      loading: false,
    };
  } catch {
    return { uid: null, email: null, isAdmin: false, loading: false };
  }
}

export function subscribeAuth(onChange: (state: AuthState) => void): () => void {
  if (isFirebaseConfigured && auth && db) {
    const firestoreDb = db;
    return onAuthStateChanged(auth, async (user) => {
      if (!user) {
        onChange({ uid: null, email: null, isAdmin: false, loading: false });
        return;
      }

      const isBootstrapOwner = user.uid === BOOTSTRAP_OWNER_UID;
      const adminRef = doc(firestoreDb, 'admins', user.uid);

      try {
        const adminSnap = await getDoc(adminRef);
        let isAdmin = isBootstrapOwner || adminSnap.exists();

        if (isBootstrapOwner && !adminSnap.exists()) {
          try {
            await setDoc(adminRef, {
              role: 'owner',
              email: user.email ?? '',
              createdAt: Date.now(),
            });
            isAdmin = true;
          } catch {
            // Transient write failure does not block the bootstrap owner session.
          }
        }

        onChange({
          uid: user.uid,
          email: user.email,
          isAdmin,
          loading: false,
        });
      } catch {
        onChange({
          uid: user.uid,
          email: user.email,
          isAdmin: isBootstrapOwner,
          loading: false,
        });
      }
    });
  }

  onChange(readDemoAuthState());
  const handler = () => onChange(readDemoAuthState());
  window.addEventListener(DEMO_AUTH_EVENT, handler);
  return () => window.removeEventListener(DEMO_AUTH_EVENT, handler);
}

export async function loginAdmin(email: string, password: string): Promise<void> {
  if (isFirebaseConfigured && auth) {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      return;
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }

  if (!isDemoLoginAllowed) {
    throw new Error(
      'El acceso de administrador requiere configurar Firebase en las variables de entorno.'
    );
  }

  if (email.trim().toLowerCase() === DEMO_ADMIN_EMAIL && password === DEMO_ADMIN_PASS) {
    sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({ email: DEMO_ADMIN_EMAIL }));
    window.dispatchEvent(new CustomEvent(DEMO_AUTH_EVENT));
    return;
  }

  throw new Error('Credenciales demo inválidas. Usa admin@catalogo.local / admin123.');
}

export async function logoutAdmin(): Promise<void> {
  if (isFirebaseConfigured && auth) {
    await signOut(auth);
    return;
  }

  sessionStorage.removeItem(DEMO_SESSION_KEY);
  window.dispatchEvent(new CustomEvent(DEMO_AUTH_EVENT));
}

export async function changeAdminPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (!isFirebaseConfigured || !auth?.currentUser?.email) {
    throw new Error('El cambio de contraseña requiere tener Firebase Auth conectado.');
  }

  if (newPassword.length < 8) {
    throw new Error('La nueva contraseña debe tener al menos 8 caracteres.');
  }

  const user = auth.currentUser;
  const credential = EmailAuthProvider.credential(user.email!, currentPassword);

  try {
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function requestAdminEmailChange(
  currentPassword: string,
  newEmail: string
): Promise<void> {
  if (!isFirebaseConfigured || !auth?.currentUser?.email) {
    throw new Error('El cambio de correo requiere tener Firebase Auth conectado.');
  }

  const cleanEmail = newEmail.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Ingresa un correo electrónico válido.');
  }

  const user = auth.currentUser;
  if (cleanEmail.toLowerCase() === user.email!.toLowerCase()) {
    throw new Error('El nuevo correo debe ser diferente al correo actual.');
  }

  const credential = EmailAuthProvider.credential(user.email!, currentPassword);

  try {
    await reauthenticateWithCredential(user, credential);
    await verifyBeforeUpdateEmail(user, cleanEmail);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function sendAdminPasswordReset(email: string): Promise<void> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error('El restablecimiento por correo requiere Firebase Auth conectado.');
  }

  const cleanEmail = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Escribe primero tu correo de administrador arriba para enviar el enlace.');
  }

  try {
    await sendPasswordResetEmail(auth, cleanEmail);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}
