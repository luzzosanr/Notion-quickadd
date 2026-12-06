import { IDEAS_DB } from './_lib/config.js';
import { checkAuth, error, json, notionFailure } from './_lib/http.js';
import { attachmentBlocks, readInput } from './_lib/input.js';
import { createPage, getIdeaOptions, paragraphs } from './_lib/notion.js';

/** Crée une idée dans Ideas & projects (Type et Statut choisis, par défaut App / Idea). */
export async function POST(request: Request): Promise<Response> {
  const denied = checkAuth(request);
  if (denied) return denied;
  const input = await readInput(request);
  if (!input) return error('Requête invalide', 400);
  const title = typeof input.fields.title === 'string' ? input.fields.title.trim() : '';
  if (!title) return error('Titre obligatoire', 400);
  const details = typeof input.fields.details === 'string' ? input.fields.details : '';
  const wantedType = typeof input.fields.type === 'string' && input.fields.type ? input.fields.type : 'App';
  const wantedStatus = typeof input.fields.status === 'string' && input.fields.status ? input.fields.status : 'Idea';
  try {
    // N'accepte que des options qui existent dans Notion (sinon : valeurs par défaut).
    const options = await getIdeaOptions();
    const type = options.types.includes(wantedType) ? wantedType : 'App';
    const status = options.statuses.includes(wantedStatus) ? wantedStatus : 'Idea';
    const files = await attachmentBlocks(input.files);
    const page = await createPage(
      IDEAS_DB,
      {
        Name: { title: [{ type: 'text', text: { content: title.slice(0, 2000) } }] },
        Type: { select: { name: type } },
        Status: { status: { name: status } },
      },
      [...(details.trim() ? paragraphs(details) : []), ...files.blocks],
    );
    return json({ ok: true, url: page.url, warnings: files.warnings });
  } catch (e) {
    return notionFailure(e);
  }
}
