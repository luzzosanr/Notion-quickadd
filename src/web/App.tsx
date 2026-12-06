import { useCallback, useEffect, useRef, useState } from 'react';
import { noteStamp } from '../shared/dates';
import { isBlank, splitShared } from '../shared/text';
import { emptyTask, type TaskInput } from '../shared/task';
import {
  ApiError,
  enqueue,
  fetchOptions,
  flushQueue,
  getCode,
  isRetryable,
  readQueue,
  send,
  setCode,
  takeCodeFromUrl,
  type Fields,
  type Kind,
} from './client';
import { IdeaForm, NoteForm, TaskForm, emptyIdea, taskButtonLabel } from './forms';
import { takeShared } from './shared';
import { closePopup, isPopup, nativeShared, shareCodeWithNative } from './native';
import { Files, inputClass } from './ui';

const TAB_KEY = 'nqa-tab';
const TABS: { id: Kind; label: string }[] = [
  { id: 'task', label: 'Tâche' },
  { id: 'note', label: 'Note' },
  { id: 'idea', label: 'Idée' },
];

function initialTab(): Kind {
  const q = new URLSearchParams(location.search).get('tab');
  if (q === 'task' || q === 'note' || q === 'idea') return q;
  const saved = localStorage.getItem(TAB_KEY);
  return saved === 'note' || saved === 'idea' ? saved : 'task';
}

export function App() {
  const [code, setCodeState] = useState<string | null>(() => {
    const fromUrl = takeCodeFromUrl();
    if (fromUrl) setCode(fromUrl);
    const code = getCode();
    if (code) shareCodeWithNative(code);
    return code;
  });
  if (!code) return <CodeGate onDone={setCodeState} />;
  return <Capture onLogout={() => (setCode(null), setCodeState(null))} />;
}

function CodeGate(props: { onDone: (c: string) => void }) {
  const [value, setValue] = useState('');
  return (
    <form
      className="p-6 space-y-4 max-w-md mx-auto pt-24"
      onSubmit={(e) => {
        e.preventDefault();
        if (isBlank(value)) return;
        setCode(value.trim());
        shareCodeWithNative(value.trim());
        props.onDone(value.trim());
      }}
    >
      <h1 className="text-xl font-semibold">Notion Quick Add</h1>
      <p className="text-sm text-zinc-400">Scanne le QR code de configuration, ou tape le code d'accès.</p>
      <input className={inputClass} type="password" autoFocus value={value} onChange={(e) => setValue(e.target.value)} />
      <button className="w-full rounded-xl bg-zinc-100 text-zinc-900 py-3 font-semibold">Valider</button>
    </form>
  );
}

function Capture(props: { onLogout: () => void }) {
  const [tab, setTab] = useState<Kind>(initialTab);
  const [task, setTask] = useState<TaskInput>(emptyTask);
  const [note, setNote] = useState('');
  const [idea, setIdea] = useState(emptyIdea);
  const [files, setFiles] = useState<File[]>([]);
  const [options, setOptions] = useState<{ domaines: string[]; ideaTypes: string[]; ideaStatuses: string[] }>(() => ({
    domaines: [],
    ideaTypes: ['App', 'Jeu', 'Autres'],
    ideaStatuses: ['Idea', 'Todo'],
    ...JSON.parse(localStorage.getItem('nqa-options') ?? '{}'),
  }));
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(null);
  const [pending, setPending] = useState(readQueue().length);
  const [formKey, setFormKey] = useState(0);
  const toastTimer = useRef<number>(undefined);
  const logoutRef = useRef(props.onLogout);
  logoutRef.current = props.onLogout;

  const showToast = useCallback((text: string, bad = false) => {
    setToast({ text, bad });
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), bad ? 5000 : 2000);
  }, []);

  useEffect(() => {
    localStorage.setItem(TAB_KEY, tab);
  }, [tab]);

  // Domaines (vérifie aussi le code), file d'attente, partage.
  useEffect(() => {
    fetchOptions()
      .then((o) => {
        setOptions(o);
        localStorage.setItem('nqa-options', JSON.stringify(o));
      })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) {
          logoutRef.current();
        }
      });
    const flush = () => flushQueue().then(setPending);
    flush();
    window.addEventListener('online', flush);
    const fromNative = nativeShared();
    const shared = fromNative
      ? Promise.resolve(fromNative)
      : new URLSearchParams(location.search).get('shared')
        ? takeShared()
        : null;
    if (shared) {
      shared.then((s) => {
        if (!s) return;
        setFiles(s.files);
        const kind = initialTab();
        if (kind === 'note') setNote(s.text);
        else if (s.text) {
          const { title, details } = splitShared(s.text);
          if (kind === 'task') setTask((t) => ({ ...t, title, details }));
          else setIdea({ ...emptyIdea(), title, details: details ?? '' });
        }
        history.replaceState(null, '', location.pathname + '?tab=' + kind + (isPopup() ? '&popup=1' : ''));
      });
    }
    return () => window.removeEventListener('online', flush);
  }, []);

  const fields = (): Fields | null => {
    if (tab === 'task') {
      if (isBlank(task.title)) return null;
      return { ...task };
    }
    if (tab === 'note') {
      if (isBlank(note) && !files.length) return null;
      return { text: note, stamp: noteStamp(new Date()) };
    }
    if (isBlank(idea.title)) return null;
    return { ...idea };
  };

  const reset = () => {
    if (tab === 'task') setTask(emptyTask());
    if (tab === 'note') setNote('');
    if (tab === 'idea') setIdea(emptyIdea());
    setFiles([]);
    setFormKey((k) => k + 1);
  };

  const submit = async () => {
    const f = fields();
    if (!f || sending) return;
    setSending(true);
    try {
      const r = await send(tab, f, files);
      reset();
      if (isPopup() && !r.warnings?.length) return closePopup();
      showToast(r.warnings?.length ? `Envoyé, mais : ${r.warnings.join(' · ')}` : 'Envoyé ✓', Boolean(r.warnings?.length));
    } catch (e) {
      if (isRetryable(e) && !files.length) {
        enqueue(tab, f);
        setPending(readQueue().length);
        reset();
        showToast('Pas de réseau : gardé, envoi automatique plus tard');
        if (isPopup()) setTimeout(closePopup, 1500);
      } else {
        showToast(e instanceof Error ? e.message : 'Erreur', true);
        if (e instanceof ApiError && e.status === 401) props.onLogout();
      }
    } finally {
      setSending(false);
    }
  };

  const canSend = fields() !== null && !sending;
  const label = sending ? 'Envoi…' : tab === 'task' ? taskButtonLabel(task) : 'Envoyer';

  return (
    <div className="h-full flex flex-col max-w-xl mx-auto">
      <header className="flex items-center gap-1 p-3 pb-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold ${
              tab === t.id ? 'bg-zinc-100 text-zinc-900' : 'text-zinc-400 bg-zinc-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </header>
      {pending > 0 && <div className="px-4 text-xs text-amber-400">En attente ({pending})</div>}

      <main key={`${tab}-${formKey}`} className="flex-1 overflow-y-auto p-4 space-y-5">
        {tab === 'task' && <TaskForm value={task} onChange={setTask} domaines={options.domaines} />}
        {tab === 'note' && <NoteForm value={note} onChange={setNote} />}
        {tab === 'idea' && <IdeaForm value={idea} onChange={setIdea} types={options.ideaTypes} statuses={options.ideaStatuses} />}
        <Files files={files} onRemove={(i) => setFiles(files.filter((_, j) => j !== i))} />
      </main>

      <footer className="p-3 pt-2 sticky bottom-0 bg-[#0f1115]">
        {toast && (
          <div className={`mb-2 text-center text-sm ${toast.bad ? 'text-red-400' : 'text-emerald-400'}`}>{toast.text}</div>
        )}
        <button
          disabled={!canSend}
          onClick={submit}
          className="w-full rounded-2xl py-4 font-semibold bg-zinc-100 text-zinc-900 disabled:opacity-40"
        >
          {label}
        </button>
        <div className="mt-1 text-center text-[10px] text-zinc-600">v{__APP_VERSION__}</div>
      </footer>
    </div>
  );
}
