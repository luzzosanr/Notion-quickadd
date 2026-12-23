import { IDEAS_DB, NOTION_VERSION, TASKS_DB } from './config.js';
import { chunkText } from '../../src/shared/text.js';
import type { TaskRow } from '../../src/shared/widget.js';

const API = 'https://api.notion.com/v1';

export class NotionError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${process.env.NOTION_TOKEN}`);
  headers.set('Notion-Version', NOTION_VERSION);
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const res = await fetch(`${API}${path}`, { ...init, headers });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new NotionError(res.status, body.slice(0, 300));
  }
  return (await res.json()) as T;
}

type Block = Record<string, unknown>;

export function paragraphs(text: string): Block[] {
  return text
    .split('\n')
    .flatMap((line) => chunkText(line))
    .map((content) => ({
      object: 'block',
      type: 'paragraph',
      paragraph: { rich_text: content ? [{ type: 'text', text: { content } }] : [] },
    }));
}

export function calloutWarning(text: string): Block {
  return {
    object: 'block',
    type: 'callout',
    callout: { icon: { type: 'emoji', emoji: '⚠️' }, rich_text: [{ type: 'text', text: { content: text } }] },
  };
}

/** Envoie un fichier à Notion et renvoie le bloc qui l'affiche. */
export async function uploadFileBlock(file: File): Promise<Block> {
  const created = await call<{ id: string }>('/file_uploads', {
    method: 'POST',
    body: JSON.stringify({ filename: file.name || 'fichier', content_type: file.type || 'application/octet-stream' }),
  });
  const form = new FormData();
  form.append('file', file, file.name || 'fichier');
  await call(`/file_uploads/${created.id}/send`, { method: 'POST', body: form });
  const kind = file.type.startsWith('image/') ? 'image' : file.type.startsWith('audio/') ? 'audio' : 'file';
  return { object: 'block', type: kind, [kind]: { type: 'file_upload', file_upload: { id: created.id } } };
}

/** Ajoute des blocs à une page, par paquets de 100 (limite Notion). */
export async function appendBlocks(pageId: string, blocks: Block[]): Promise<void> {
  for (let i = 0; i < blocks.length; i += 100) {
    await call(`/blocks/${pageId}/children`, {
      method: 'PATCH',
      body: JSON.stringify({ children: blocks.slice(i, i + 100) }),
    });
  }
}

export async function createPage(databaseId: string, properties: Record<string, unknown>, blocks: Block[]) {
  const page = await call<{ id: string; url: string }>('/pages', {
    method: 'POST',
    body: JSON.stringify({ parent: { database_id: databaseId }, properties, children: blocks.slice(0, 100) }),
  });
  if (blocks.length > 100) await appendBlocks(page.id, blocks.slice(100));
  return page;
}

type DbSchema = {
  properties: Record<string, { type: string; select?: { options: { name: string }[] }; status?: { options: { name: string }[] } }>;
};

export async function getDomaines(): Promise<string[]> {
  const db = await call<DbSchema>(`/databases/${TASKS_DB}`);
  return db.properties.Domaine?.select?.options.map((o) => o.name) ?? [];
}

/** Types et statuts possibles d'une idée (lus dans Ideas & projects). */
export async function getIdeaOptions(): Promise<{ types: string[]; statuses: string[] }> {
  const db = await call<DbSchema>(`/databases/${IDEAS_DB}`);
  return {
    types: db.properties.Type?.select?.options.map((o) => o.name) ?? [],
    statuses: db.properties.Status?.status?.options.map((o) => o.name) ?? [],
  };
}

type NotionPage = {
  id: string;
  url: string;
  created_time: string;
  parent: { type: string; database_id?: string };
  properties: Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
};

function toRow(p: NotionPage): TaskRow {
  const pr = p.properties;
  return {
    id: p.id,
    url: p.url,
    title: (pr.Nom?.title ?? []).map((t: { plain_text: string }) => t.plain_text).join('') || 'Sans titre',
    urgent: Boolean(pr.Urgent?.checkbox),
    important: Boolean(pr.Important?.checkbox),
    aujourdhui: Boolean(pr["Aujourd'hui"]?.checkbox),
    fait: Boolean(pr.Fait?.checkbox),
    domaine: pr.Domaine?.select?.name ?? undefined,
    duree: typeof pr.Durée?.number === 'number' ? pr.Durée.number : undefined,
    deadline: pr.Deadline?.date?.start ?? undefined,
    apparait: pr['Apparaît le']?.date?.start ?? undefined,
    created: p.created_time,
  };
}

/** Toutes les tâches non faites (pagination incluse). */
export async function openTasks(): Promise<TaskRow[]> {
  const rows: TaskRow[] = [];
  let cursor: string | undefined;
  do {
    const res = await call<{ results: NotionPage[]; has_more: boolean; next_cursor: string | null }>(
      `/databases/${TASKS_DB}/query`,
      {
        method: 'POST',
        body: JSON.stringify({
          filter: { property: 'Fait', checkbox: { equals: false } },
          page_size: 100,
          ...(cursor ? { start_cursor: cursor } : {}),
        }),
      },
    );
    rows.push(...res.results.map(toRow));
    cursor = res.has_more ? (res.next_cursor ?? undefined) : undefined;
  } while (cursor);
  return rows;
}

const norm = (id: string) => id.replace(/-/g, '');

/** Met à jour une tâche, uniquement si elle appartient à la base Tâches. */
export async function updateTask(id: string, props: Record<string, unknown>): Promise<void> {
  const page = await call<NotionPage>(`/pages/${encodeURIComponent(id)}`);
  if (page.parent.type !== 'database_id' || norm(page.parent.database_id ?? '') !== norm(TASKS_DB)) {
    throw new NotionError(404, 'not a task');
  }
  await call(`/pages/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ properties: props }) });
}
