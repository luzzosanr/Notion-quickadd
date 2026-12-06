import { IDEAS_DB } from './_lib/config.js';
import { checkAuth, error, json, notionFailure } from './_lib/http.js';
import { attachmentBlocks, readInput } from './_lib/input.js';
import { createPage, paragraphs } from './_lib/notion.js';

/** Crée une idée d'appli dans Ideas & projects (Type App, Status Idea). */
export async function POST(request: Request): Promise<Response> {
  const denied = checkAuth(request);
  if (denied) return denied;
  const input = await readInput(request);
  if (!input) return error('Requête invalide', 400);
  const title = typeof input.fields.title === 'string' ? input.fields.title.trim() : '';
  if (!title) return error('Titre obligatoire', 400);
  const details = typeof input.fields.details === 'string' ? input.fields.details : '';
  try {
    const files = await attachmentBlocks(input.files);
    const page = await createPage(
      IDEAS_DB,
      {
        Name: { title: [{ type: 'text', text: { content: title.slice(0, 2000) } }] },
        Type: { select: { name: 'App' } },
        Status: { status: { name: 'Idea' } },
      },
      [...(details.trim() ? paragraphs(details) : []), ...files.blocks],
    );
    return json({ ok: true, url: page.url, warnings: files.warnings });
  } catch (e) {
    return notionFailure(e);
  }
}
