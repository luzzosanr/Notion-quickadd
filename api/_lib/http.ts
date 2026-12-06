import { timingSafeEqual, createHash } from 'node:crypto';

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export function error(message: string, status: number): Response {
  return json({ error: message }, status);
}

function digest(s: string): Buffer {
  return createHash('sha256').update(s).digest();
}

/**
 * Vérifie le code d'accès (en-tête x-access-code) en temps constant.
 * Renvoie une réponse d'erreur si refusé, sinon null.
 */
export function checkAuth(request: Request): Response | null {
  const expected = process.env.ACCESS_CODE;
  const token = process.env.NOTION_TOKEN;
  if (!expected || expected.length < 12 || !token) return error('Serveur mal configuré', 500);
  const given = request.headers.get('x-access-code') ?? '';
  if (!timingSafeEqual(digest(given), digest(expected))) return error('Code d’accès invalide', 401);
  return null;
}

/** Erreur Notion → message court, sans détail interne ni clé. */
export function notionFailure(e: unknown): Response {
  const status = (e as { status?: number })?.status;
  console.error('Notion error', status, (e as Error)?.message);
  if (status === 401 || status === 403) return error('Notion refuse l’accès (clé ou partage de page)', 502);
  if (status === 404) return error('Page Notion introuvable (partage de la page avec l’intégration ?)', 502);
  return error('Notion indisponible, réessaie', 502);
}
