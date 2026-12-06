/** Accès à l'API serveur : code d'accès, envoi, file hors ligne. */

const CODE_KEY = 'nqa-code';
const QUEUE_KEY = 'nqa-queue';

export type Kind = 'task' | 'note' | 'idea';

export function getCode(): string | null {
  try {
    return localStorage.getItem(CODE_KEY);
  } catch {
    return null;
  }
}

export function setCode(code: string | null) {
  try {
    if (code) localStorage.setItem(CODE_KEY, code);
    else localStorage.removeItem(CODE_KEY);
  } catch {
    /* stockage indisponible */
  }
}

/** Code reçu par le QR code (…/#code=XXXX) : enregistré puis effacé de l'adresse. */
export function takeCodeFromUrl(): string | null {
  const m = /[#&]code=([^&]+)/.exec(location.hash);
  if (!m) return null;
  const code = decodeURIComponent(m[1]);
  history.replaceState(null, '', location.pathname + location.search);
  return code;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('x-access-code', getCode() ?? '');
  if (init.body && !(init.body instanceof FormData)) headers.set('content-type', 'application/json');
  const res = await fetch(path, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(res.status, data.error ?? `Erreur ${res.status}`);
  return data;
}

export interface Options {
  domaines: string[];
  ideaTypes: string[];
  ideaStatuses: string[];
}

export const fetchOptions = () => request<Options>('/api/domains');

export interface SendResult {
  ok: boolean;
  url?: string;
  destination?: 'inbox' | 'planifier';
  warnings?: string[];
}

export type Fields = Record<string, string | number | boolean | undefined>;

export async function send(kind: Kind, fields: Fields, files: File[] = []): Promise<SendResult> {
  let body: BodyInit;
  if (files.length) {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) if (v !== undefined) form.append(k, String(v));
    for (const f of files) form.append('files', f, f.name);
    body = form;
  } else {
    body = JSON.stringify(fields);
  }
  return request<SendResult>(`/api/${kind}`, { method: 'POST', body });
}

/* ---------- File hors ligne (texte seulement) ---------- */

interface Pending {
  kind: Kind;
  fields: Fields;
  at: number;
}

export function readQueue(): Pending[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]') as Pending[];
  } catch {
    return [];
  }
}

function writeQueue(q: Pending[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  } catch {
    /* plein */
  }
}

export function enqueue(kind: Kind, fields: Fields) {
  writeQueue([...readQueue(), { kind, fields, at: Date.now() }]);
}

/** Erreur réseau (pas de réponse) ou serveur indisponible → on garde pour plus tard. */
export function isRetryable(e: unknown): boolean {
  return !(e instanceof ApiError) || e.status >= 500;
}

let flushing = false;
/** Envoie la file dans l'ordre ; s'arrête au premier échec réseau. Renvoie le nombre restant. */
export async function flushQueue(): Promise<number> {
  if (flushing) return readQueue().length;
  flushing = true;
  try {
    let q = readQueue();
    while (q.length) {
      try {
        await send(q[0].kind, q[0].fields);
      } catch (e) {
        if (isRetryable(e)) break;
        // Refus définitif (ex. 400) : on l'écarte pour ne pas bloquer la file.
      }
      q = q.slice(1);
      writeQueue(q);
    }
    return q.length;
  } finally {
    flushing = false;
  }
}
