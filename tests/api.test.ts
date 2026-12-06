import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as postTask } from '../api/task';
import { POST as postNote } from '../api/note';
import { POST as postWidget } from '../api/widget';
import { POST as postIdea } from '../api/idea';

const calls: { url: string; init: RequestInit }[] = [];

beforeEach(() => {
  process.env.ACCESS_CODE = 'code-de-test-123';
  process.env.NOTION_TOKEN = 'secret_token_test';
  calls.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      if (url.includes('/databases/') && !url.endsWith('/query')) {
        return new Response(
          JSON.stringify({
            properties: {
              Domaine: { type: 'select', select: { options: [{ name: 'Admin' }] } },
              Type: { type: 'select', select: { options: [{ name: 'App' }, { name: 'Jeu' }] } },
              Status: { type: 'status', status: { options: [{ name: 'Idea' }, { name: 'Todo' }] } },
            },
          }),
        );
      }
      if (url.includes('/pages/') && (!init.method || init.method === 'GET')) {
        return new Response(JSON.stringify({ id: 'x', parent: { type: 'database_id', database_id: 'aaaaaaaa-0000-0000-0000-000000000000' } }));
      }
      return new Response(JSON.stringify({ id: 'p1', url: 'https://www.notion.so/p1' }));
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const req = (path: string, body: unknown, code = 'code-de-test-123') =>
  new Request(`https://x${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-access-code': code },
    body: JSON.stringify(body),
  });

describe('API', () => {
  it('refuse sans le bon code, sans appeler Notion', async () => {
    const r = await postTask(req('/api/task', { title: 'a' }, 'mauvais'));
    expect(r.status).toBe(401);
    expect(calls.length).toBe(0);
  });

  it('refuse si le serveur n’a pas de code configuré', async () => {
    delete process.env.ACCESS_CODE;
    const r = await postTask(req('/api/task', { title: 'a' }));
    expect(r.status).toBe(500);
  });

  it('crée une tâche avec ses propriétés, la clé ne sort jamais', async () => {
    const r = await postTask(
      req('/api/task', { title: 'Relancer', urgent: true, important: false, domaine: 'Admin', duree: 30, deadline: '2026-12-07', aujourdhui: false }),
    );
    const body = await r.json();
    expect(r.status).toBe(200);
    expect(body.destination).toBe('planifier');
    expect(JSON.stringify(body)).not.toContain('secret_token_test');
    const create = calls.find((c) => c.url.endsWith('/pages'))!;
    const sent = JSON.parse(String(create.init.body));
    expect(sent.properties.Durée).toEqual({ number: 30 });
    expect(sent.properties.Domaine).toEqual({ select: { name: 'Admin' } });
    expect(sent.properties.Urgent).toEqual({ checkbox: true });
  });

  it('note : horodatage + texte', async () => {
    const r = await postNote(req('/api/note', { text: 'mail: a@b.fr', stamp: '06/12 02:00' }));
    expect(r.status).toBe(200);
    const append = calls.find((c) => c.url.includes('/children'))!;
    expect(String(append.init.body)).toContain('06/12 02:00 — mail: a@b.fr');
  });

  it('widget : refuse de modifier une page hors de la base Tâches', async () => {
    const r = await postWidget(req('/api/widget', { id: '0123456789abcdef0123456789abcdef', fait: true }));
    expect(r.status).toBe(502);
    expect(calls.some((c) => c.init.method === 'PATCH')).toBe(false);
  });

  it('idée : type et statut choisis, option inconnue → valeur par défaut', async () => {
    await postIdea(req('/api/idea', { title: 'Jeu de cartes', type: 'Jeu', status: 'Todo' }));
    let sent = JSON.parse(String(calls.find((c) => c.url.endsWith('/pages'))!.init.body));
    expect(sent.properties.Type).toEqual({ select: { name: 'Jeu' } });
    expect(sent.properties.Status).toEqual({ status: { name: 'Todo' } });
    calls.length = 0;
    await postIdea(req('/api/idea', { title: 'x', type: 'Inventé', status: 'Bidon' }));
    sent = JSON.parse(String(calls.find((c) => c.url.endsWith('/pages'))!.init.body));
    expect(sent.properties.Type).toEqual({ select: { name: 'App' } });
    expect(sent.properties.Status).toEqual({ status: { name: 'Idea' } });
  });
});
