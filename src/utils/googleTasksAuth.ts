import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  Auth,
} from 'firebase/auth';

// Safely load firebase-applet-config.json if provisioned by AI Studio OAuth setup
const configModules = import.meta.glob('/firebase-applet-config.json', { eager: true }) as Record<
  string,
  { default?: Record<string, string> }
>;
const firebaseConfig = configModules['/firebase-applet-config.json']?.default ?? null;

export const GOOGLE_TASKS_SCOPES = ['https://www.googleapis.com/auth/tasks'];

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let provider: GoogleAuthProvider | null = null;

// In-memory access token cache (never stored in localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

function ensureAuth(): { auth: Auth; provider: GoogleAuthProvider } | null {
  if (!firebaseConfig) return null;
  if (!app) {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    provider = new GoogleAuthProvider();
    for (const scope of GOOGLE_TASKS_SCOPES) {
      provider.addScope(scope);
    }
  }
  return auth && provider ? { auth, provider } : null;
}

export function isFirebaseAuthConfigured(): boolean {
  return Boolean(firebaseConfig);
}

export function initGoogleTasksAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void,
): () => void {
  const ctx = ensureAuth();
  if (!ctx) {
    onAuthFailure?.();
    return () => {};
  }
  return onAuthStateChanged(ctx.auth, (user) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInWithGoogleTasks(): Promise<{
  user: User;
  accessToken: string;
}> {
  const ctx = ensureAuth();
  if (!ctx) {
    throw new Error(
      'Google Tasks OAuth configuration (firebase-applet-config.json) is not provisioned yet.',
    );
  }
  try {
    isSigningIn = true;
    const result = await signInWithPopup(ctx.auth, ctx.provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to obtain Google Tasks access token.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getCachedTasksToken(): string | null {
  return cachedAccessToken;
}

export async function signOutGoogleTasks(): Promise<void> {
  cachedAccessToken = null;
  if (auth) {
    await auth.signOut();
  }
}

export interface GoogleTaskList {
  id: string;
  title: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
}

export async function fetchTaskLists(token: string): Promise<GoogleTaskList[]> {
  const res = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Google Tasks API error (${res.status})`);
  const data = (await res.json()) as { items?: GoogleTaskList[] };
  return data.items ?? [];
}

export async function fetchTasksInList(
  token: string,
  listId: string,
): Promise<GoogleTaskItem[]> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks?showCompleted=true&showHidden=true`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) throw new Error(`Failed to fetch tasks (${res.status})`);
  const data = (await res.json()) as { items?: GoogleTaskItem[] };
  return data.items ?? [];
}

export async function createGoogleTask(
  token: string,
  listId: string,
  title: string,
  notes?: string,
): Promise<GoogleTaskItem> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title, notes }),
    },
  );
  if (!res.ok) throw new Error(`Failed to create task (${res.status})`);
  return (await res.json()) as GoogleTaskItem;
}

export async function updateGoogleTaskStatus(
  token: string,
  listId: string,
  task: GoogleTaskItem,
  status: 'needsAction' | 'completed',
): Promise<GoogleTaskItem> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(task.id)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status }),
    },
  );
  if (!res.ok) throw new Error(`Failed to update task (${res.status})`);
  return (await res.json()) as GoogleTaskItem;
}

export async function deleteGoogleTask(
  token: string,
  listId: string,
  taskId: string,
): Promise<void> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!res.ok) throw new Error(`Failed to delete task (${res.status})`);
}
