import { NOTES_PAGE } from './_lib/config.js';
import { checkAuth, error, json, notionFailure } from './_lib/http.js';
import { attachmentBlocks, readInput } from './_lib/input.js';
import { appendBlocks, paragraphs } from './_lib/notion.js';
import { noteStamp } from '../src/shared/dates.js';

/** Ajoute une note en bas de la page Notes. */
export async function POST(request: Request): Promise<Response> {
  const denied = checkAuth(request);
  if (denied) return denied;
  const input = await readInput(request);
  if (!input) return error('Requête invalide', 400);
  const text = typeof input.fields.text === 'string' ? input.fields.text.trim() : '';
  if (!text && input.files.length === 0) return error('Note vide', 400);
  // Horodatage calculé par l'appareil (son fuseau), sinon par le serveur.
  const stamp = typeof input.fields.stamp === 'string' && /^\d\d\/\d\d \d\d:\d\d$/.test(input.fields.stamp)
    ? input.fields.stamp
    : noteStamp(new Date());
  try {
    const files = await attachmentBlocks(input.files);
    await appendBlocks(NOTES_PAGE, [...paragraphs(`${stamp} — ${text}`), ...files.blocks]);
    return json({ ok: true, warnings: files.warnings });
  } catch (e) {
    return notionFailure(e);
  }
}
