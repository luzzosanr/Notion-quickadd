import { checkAuth, json, notionFailure } from './_lib/http.js';
import { getDomaines } from './_lib/notion.js';

/** Options du Domaine, lues dans Notion (sert aussi à vérifier le code d'accès). */
export async function GET(request: Request): Promise<Response> {
  const denied = checkAuth(request);
  if (denied) return denied;
  try {
    return json({ domaines: await getDomaines() });
  } catch (e) {
    return notionFailure(e);
  }
}
