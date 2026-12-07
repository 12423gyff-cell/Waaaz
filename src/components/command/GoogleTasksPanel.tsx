import React, { useCallback, useEffect, useState } from 'react';
import { CheckSquare, LogOut, Plus, RefreshCw, Square, Trash2 } from 'lucide-react';
import {
  GoogleTaskItem,
  GoogleTaskList,
  createGoogleTask,
  deleteGoogleTask,
  fetchTaskLists,
  fetchTasksInList,
  getCachedTasksToken,
  initGoogleTasksAuth,
  isFirebaseAuthConfigured,
  signInWithGoogleTasks,
  signOutGoogleTasks,
  updateGoogleTaskStatus,
} from '../../utils/googleTasksAuth';

type PendingMutation =
  | { type: 'create'; title: string; notes?: string }
  | { type: 'toggle'; task: GoogleTaskItem; nextStatus: 'needsAction' | 'completed' }
  | { type: 'delete'; task: GoogleTaskItem };

const MISSION_TEMPLATES = [
  {
    title: 'Fortify Pinewood Gas Station Killbox',
    notes: 'Place Reinforced Concrete walls (400 HP) + Shock Wire + Auto Turret before Wave 5 Blood Moon.',
  },
  {
    title: 'Raid Police Outpost for Tactical Shotgun',
    notes: 'Bring Katana for parry ripostes against Sprinters and gather electronic scrap.',
  },
  {
    title: 'Unlock Unleashed Fury Capstone (Tier 4)',
    notes: 'Level up combat skills via Finishers and Perfect Parries.',
  },
];

export const GoogleTasksPanel: React.FC = () => {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(() => getCachedTasksToken());
  const [lists, setLists] = useState<GoogleTaskList[]>([]);
  const [activeListId, setActiveListId] = useState<string>('');
  const [tasks, setTasks] = useState<GoogleTaskItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [pendingAction, setPendingAction] = useState<PendingMutation | null>(null);

  const loadTasksForList = useCallback(async (token: string, listId: string) => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchTasksInList(token, listId);
      setTasks(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tasks.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAllLists = useCallback(
    async (token: string) => {
      setLoading(true);
      setError(null);
      try {
        const fetchedLists = await fetchTaskLists(token);
        setLists(fetchedLists);
        if (fetchedLists.length > 0) {
          const targetId = fetchedLists[0].id;
          setActiveListId(targetId);
          const items = await fetchTasksInList(token, targetId);
          setTasks(items);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch Google Task lists.');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    return initGoogleTasksAuth(
      (user, token) => {
        setUserEmail(user.email || user.displayName || 'Connected Account');
        setAccessToken(token);
        void loadAllLists(token);
      },
      () => {
        setUserEmail(null);
        setAccessToken(null);
      },
    );
  }, [loadAllLists]);

  const handleSignIn = async () => {
    setError(null);
    try {
      const { user, accessToken: token } = await signInWithGoogleTasks();
      setUserEmail(user.email || user.displayName || 'Connected Account');
      setAccessToken(token);
      await loadAllLists(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleTasks();
    setUserEmail(null);
    setAccessToken(null);
    setLists([]);
    setTasks([]);
    setActiveListId('');
  };

  // Executes ONLY after explicit user confirmation in the custom confirmation modal
  const confirmPendingMutation = async () => {
    if (!pendingAction || !accessToken || !activeListId) return;
    const action = pendingAction;
    setPendingAction(null);
    setLoading(true);
    setError(null);
    try {
      if (action.type === 'create') {
        await createGoogleTask(accessToken, activeListId, action.title, action.notes);
        setNewTitle('');
        setNewNotes('');
      } else if (action.type === 'toggle') {
        await updateGoogleTaskStatus(accessToken, activeListId, action.task, action.nextStatus);
      } else if (action.type === 'delete') {
        await deleteGoogleTask(accessToken, activeListId, action.task.id);
      }
      await loadTasksForList(accessToken, activeListId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Task mutation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#0b1019] border border-slate-800 p-4 flex flex-col gap-4 relative">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-black uppercase tracking-wider text-amber-400">
            Google Tasks Survival Mission Board
          </div>
          <div className="text-[11px] text-slate-400">
            Sync Killbox base checklists and Blood Moon objectives directly with Google Tasks
          </div>
        </div>

        {accessToken ? (
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-emerald-300">{userEmail}</span>
            <button
              type="button"
              onClick={() => activeListId && void loadTasksForList(accessToken, activeListId)}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-red-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        ) : (
          /* Official Google Sign-In Material Button */
          <button type="button" className="gsi-material-button" onClick={() => void handleSignIn()}>
            <div className="gsi-material-button-state" />
            <div className="gsi-material-button-content-wrapper">
              <div className="gsi-material-button-icon">
                <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              </div>
              <span className="gsi-material-button-contents">Sign in with Google</span>
            </div>
          </button>
        )}
      </div>

      {!isFirebaseAuthConfigured() && !accessToken && (
        <div className="px-3 py-2 bg-amber-950/50 border border-amber-500/40 text-xs text-amber-200">
          OAuth client is provisioned; sign in once your workspace OAuth config file is active.
        </div>
      )}

      {error && (
        <div className="px-3 py-2 bg-red-950/60 border border-red-500/60 text-xs text-red-200">
          {error}
        </div>
      )}

      {accessToken && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left 5 cols: Create Task + Quick Survival Templates */}
          <div className="lg:col-span-5 flex flex-col gap-2.5 bg-[#121926] border border-slate-800 p-3">
            <label className="text-[10px] font-bold uppercase text-slate-400">
              Active Google Task List
              <select
                value={activeListId}
                onChange={(e) => {
                  const id = e.target.value;
                  setActiveListId(id);
                  void loadTasksForList(accessToken, id);
                }}
                className="mt-1 w-full px-2.5 py-1.5 bg-[#0b1019] border border-slate-700 text-xs text-white"
              >
                {lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </label>

            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New mission objective title..."
              className="px-2.5 py-1.5 bg-[#0b1019] border border-slate-700 text-xs text-white"
            />
            <textarea
              rows={2}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Optional tactical notes..."
              className="px-2.5 py-1.5 bg-[#0b1019] border border-slate-700 text-xs text-white resize-none"
            />
            <button
              type="button"
              disabled={!newTitle.trim() || !activeListId || loading}
              onClick={() =>
                setPendingAction({
                  type: 'create',
                  title: newTitle.trim(),
                  notes: newNotes.trim() || undefined,
                })
              }
              className="py-2 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black uppercase text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add to Google Tasks
            </button>

            <div className="pt-2 border-t border-slate-800 flex flex-col gap-1.5">
              <div className="text-[10px] font-bold uppercase text-slate-400">
                Quick Voxel Fury Templates
              </div>
              {MISSION_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.title}
                  type="button"
                  disabled={!activeListId || loading}
                  onClick={() =>
                    setPendingAction({
                      type: 'create',
                      title: tpl.title,
                      notes: tpl.notes,
                    })
                  }
                  className="text-left px-2.5 py-1.5 bg-[#0b1019] hover:bg-slate-800 border border-slate-800 text-[11px] font-bold text-slate-200 cursor-pointer"
                >
                  + {tpl.title}
                </button>
              ))}
            </div>
          </div>

          {/* Right 7 cols: Task List */}
          <div className="lg:col-span-7 flex flex-col gap-2 max-h-[340px] overflow-y-auto pr-1">
            {loading && (
              <div className="text-xs text-slate-400 py-2">Syncing with Google Tasks...</div>
            )}
            {!loading && tasks.length === 0 && (
              <div className="p-4 bg-[#121926] border border-slate-800 text-xs text-slate-400 text-center">
                No tasks in this list yet. Add a Voxel Fury objective on the left.
              </div>
            )}
            {tasks.map((task) => {
              const done = task.status === 'completed';
              return (
                <div
                  key={task.id}
                  className="p-2.5 bg-[#121926] border border-slate-800 flex items-start justify-between gap-2.5"
                >
                  <button
                    type="button"
                    aria-label={done ? 'Mark incomplete' : 'Mark complete'}
                    onClick={() =>
                      setPendingAction({
                        type: 'toggle',
                        task,
                        nextStatus: done ? 'needsAction' : 'completed',
                      })
                    }
                    className="mt-0.5 text-amber-400 hover:text-amber-300 cursor-pointer shrink-0"
                  >
                    {done ? <CheckSquare className="w-4 h-4 text-emerald-400" /> : <Square className="w-4 h-4" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div
                      className={`text-xs font-bold ${
                        done ? 'line-through text-slate-500' : 'text-white'
                      }`}
                    >
                      {task.title}
                    </div>
                    {task.notes && (
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {task.notes}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Delete task"
                    onClick={() => setPendingAction({ type: 'delete', task })}
                    className="p-1 text-slate-400 hover:text-red-400 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Mandatory User Confirmation Dialog before every Google Tasks create/update/delete */}
      {pendingAction && (
        <div className="fixed inset-0 z-50 bg-[#06090f]/90 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#101622] border border-amber-500/70 p-5 shadow-2xl">
            <div className="text-xs font-black uppercase tracking-wider text-amber-400">
              Confirm Google Tasks Action
            </div>
            <p className="mt-2 text-xs text-slate-200 leading-relaxed">
              {pendingAction.type === 'create' &&
                `Create new Google Task "${pendingAction.title}" in your selected task list?`}
              {pendingAction.type === 'toggle' &&
                `Mark "${pendingAction.task.title}" as ${
                  pendingAction.nextStatus === 'completed' ? 'Completed' : 'Needs Action'
                } in Google Tasks?`}
              {pendingAction.type === 'delete' &&
                `Permanently delete "${pendingAction.task.title}" from your Google Tasks?`}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold uppercase cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmPendingMutation()}
                className={`px-3.5 py-1.5 text-xs font-black uppercase cursor-pointer ${
                  pendingAction.type === 'delete'
                    ? 'bg-red-600 hover:bg-red-500 text-white'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
