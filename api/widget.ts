import { PLANIFIER_PAGE } from './_lib/config.js';
import { checkAuth, error, json, notionFailure } from './_lib/http.js';
import { openTasks, updateTask } from './_lib/notion.js';
import { buildWidgetData } from '../src/shared/widget.js';

/** « Aujourd'hui » vu depuis Paris (le serveur Vercel tourne en UTC). */
function parisNow(): Date {
  const s = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Paris' });
  return new Date(s.replace(' ', 'T'));
}

/** Données des 2 faces du widget. */
export async function GET(request: Request): Promise<Response> {
  const denied = checkAuth(request);
  if (denied) return denied;
  try {
    const data = buildWidgetData(await openTasks(), parisNow());
    return json({ ...data, planifierUrl: `https://www.notion.so/${PLANIFIER_PAGE}` });
  } catch (e) {
    return notionFailure(e);
  }
}

/** Actions du widget : { id, fait }, { id, aujourdhui } ou { id, urgent, important }. */
export async function POST(request: Request): Promise<Response> {
  const denied = checkAuth(request);
  if (denied) return denied;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return error('Requête invalide', 400);
  }
  const id = typeof body.id === 'string' ? body.id : '';
  if (!/^[0-9a-f-]{32,36}$/i.test(id)) return error('Identifiant invalide', 400);
  const props: Record<string, unknown> = {};
  if (typeof body.fait === 'boolean') props.Fait = { checkbox: body.fait };
  if (typeof body.aujourdhui === 'boolean') {
    props["Aujourd'hui"] = { checkbox: body.aujourdhui };
    // Retirer d'Aujourd'hui retire aussi un rappel arrivé, sinon il y resterait.
    if (!body.aujourdhui) props['Apparaît le'] = { date: null };
  }
  if (typeof body.urgent === 'boolean') props.Urgent = { checkbox: body.urgent };
  if (typeof body.important === 'boolean') props.Important = { checkbox: body.important };
  if (Object.keys(props).length === 0) return error('Rien à modifier', 400);
  try {
    await updateTask(id, props);
    return json({ ok: true });
  } catch (e) {
    return notionFailure(e);
  }
}
