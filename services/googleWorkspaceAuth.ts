import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User as FirebaseUser,
  Auth,
} from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/chat.spaces',
  'https://www.googleapis.com/auth/chat.spaces.create',
  'https://www.googleapis.com/auth/chat.messages',
  'https://www.googleapis.com/auth/chat.messages.create',
  'https://www.googleapis.com/auth/chat.memberships',
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/classroom.courses',
  'https://www.googleapis.com/auth/classroom.coursework.students',
  'https://www.googleapis.com/auth/classroom.coursework.me',
  'https://www.googleapis.com/auth/classroom.courseworkmaterials',
  'https://www.googleapis.com/auth/classroom.announcements',
  'https://www.googleapis.com/auth/classroom.rosters.readonly',
  'https://www.googleapis.com/auth/meetings.space.created',
  'https://www.googleapis.com/auth/meetings.space.readonly',
  'https://www.googleapis.com/auth/meetings.space.settings',
] as const;

let app: FirebaseApp;
let auth: Auth;

const ensureFirebaseAuth = () => {
  if (!app) {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
  }
  return auth;
};

// Strictly in-memory OAuth access token cache scoped per institutionId (NEVER localStorage/sessionStorage)
const accessTokensByInstitution: Record<string, string | null> = {};
const connectedEmailByInstitution: Record<string, string | null> = {};
let isSigningIn = false;

export interface WorkspaceAuthState {
  connected: boolean;
  email: string | null;
  displayName: string | null;
  projectId: string;
}

export const initWorkspaceAuth = (
  institutionId: string,
  onAuthSuccess?: (user: FirebaseUser, token: string) => void,
  onAuthFailure?: () => void
) => {
  const firebaseAuth = ensureFirebaseAuth();
  return onAuthStateChanged(firebaseAuth, (user: FirebaseUser | null) => {
    const token = accessTokensByInstitution[institutionId] || null;
    if (user && token) {
      connectedEmailByInstitution[institutionId] = user.email;
      onAuthSuccess?.(user, token);
    } else if (!user) {
      Object.keys(accessTokensByInstitution).forEach((k) => {
        accessTokensByInstitution[k] = null;
        connectedEmailByInstitution[k] = null;
      });
      if (!isSigningIn) {
        onAuthFailure?.();
      }
    } else if (!isSigningIn) {
      accessTokensByInstitution[institutionId] = null;
      onAuthFailure?.();
    }
  });
};

export const signInWorkspaceForInstitution = async (
  institutionId: string
): Promise<{ user: FirebaseUser; accessToken: string }> => {
  const firebaseAuth = ensureFirebaseAuth();
  const provider = new GoogleAuthProvider();
  WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));
  provider.setCustomParameters({ prompt: 'select_account consent' });

  try {
    isSigningIn = true;
    const result = await signInWithPopup(firebaseAuth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google Workspace access token was not returned by sign-in.');
    }
    accessTokensByInstitution[institutionId] = credential.accessToken;
    connectedEmailByInstitution[institutionId] = result.user.email;
    return { user: result.user, accessToken: credential.accessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getWorkspaceAccessToken = (institutionId: string): string | null => {
  return accessTokensByInstitution[institutionId] || null;
};

export const getWorkspaceConnectionInfo = (institutionId: string): WorkspaceAuthState => {
  const firebaseAuth = ensureFirebaseAuth();
  const token = accessTokensByInstitution[institutionId];
  return {
    connected: Boolean(token),
    email: token ? connectedEmailByInstitution[institutionId] || firebaseAuth.currentUser?.email || null : null,
    displayName: token ? firebaseAuth.currentUser?.displayName || null : null,
    projectId: firebaseConfig.projectId,
  };
};

export const disconnectWorkspaceForInstitution = async (institutionId: string): Promise<void> => {
  accessTokensByInstitution[institutionId] = null;
  connectedEmailByInstitution[institutionId] = null;
  const anyConnected = Object.values(accessTokensByInstitution).some(Boolean);
  if (!anyConnected) {
    const firebaseAuth = ensureFirebaseAuth();
    await firebaseAuth.signOut();
  }
};
