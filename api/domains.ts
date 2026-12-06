import { checkAuth, json, notionFailure } from './_lib/http.js';
import { getDomaines, getIdeaOptions } from './_lib/notion.js';

/** Options lues dans Notion : Domaine des tâches, Type et Statut des idées (sert aussi à vérifier le code). */
export async function GET(request: Request): Promise<Response> {
  const denied = checkAuth(request);
  if (denied) return denied;
  try {
    const [domaines, idea] = await Promise.all([getDomaines(), getIdeaOptions()]);
    return json({ domaines, ideaTypes: idea.types, ideaStatuses: idea.statuses });
  } catch (e) {
    return notionFailure(e);
  }
}
