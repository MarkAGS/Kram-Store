import { Auth, getAuth } from 'firebase/auth';
import { app, isFirebaseConfigured } from './firebase';

export const auth: Auth | null = isFirebaseConfigured && app ? getAuth(app) : null;
