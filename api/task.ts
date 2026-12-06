import { TASKS_DB } from './_lib/config';
import { checkAuth, error, json, notionFailure } from './_lib/http';
import { attachmentBlocks, readInput } from './_lib/input';
import { createPage, getDomaines, paragraphs } from './_lib/notion';
import { destinationOf, parseTaskInput, taskProperties } from '../src/shared/task';

/** Crée une tâche dans la base Tâches. */
export async function POST(request: Request): Promise<Response> {
  const denied = checkAuth(request);
  if (denied) return denied;
  const input = await readInput(request);
  if (!input) return error('Requête invalide', 400);
  const task = parseTaskInput(input.fields);
  if (typeof task === 'string') return error(task, 400);
  try {
    const domaines = task.domaine ? await getDomaines() : undefined;
    const { properties, droppedDomaine } = taskProperties(task, domaines);
    const files = await attachmentBlocks(input.files);
    const blocks = [...(task.details ? paragraphs(task.details) : []), ...files.blocks];
    const page = await createPage(TASKS_DB, properties, blocks);
    const warnings = [...files.warnings];
    if (droppedDomaine) warnings.push(`Domaine « ${task.domaine} » introuvable : tâche envoyée sans domaine`);
    const destination = destinationOf({ ...task, domaine: droppedDomaine ? undefined : task.domaine });
    return json({ ok: true, url: page.url, destination, warnings });
  } catch (e) {
    return notionFailure(e);
  }
}
