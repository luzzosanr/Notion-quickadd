export const SHORT_TEXT_MAX = 80;
export const NOTION_TEXT_MAX = 2000;

/** Titre « vide » = rien ou seulement des espaces. */
export function isBlank(s: string | undefined | null): boolean {
  return !s || s.trim().length === 0;
}

/**
 * Texte partagé → titre + détails.
 * Court (≤ 80 caractères) : tout dans le titre.
 * Long : première ligne tronquée en titre, texte complet dans les détails.
 */
export function splitShared(text: string): { title: string; details?: string } {
  const t = text.trim();
  if (t.length <= SHORT_TEXT_MAX && !t.includes('\n')) return { title: t };
  const firstLine = t.split('\n')[0].trim();
  const title =
    firstLine.length <= SHORT_TEXT_MAX ? firstLine : firstLine.slice(0, SHORT_TEXT_MAX - 1).trimEnd() + '…';
  return { title, details: t };
}

/** Découpe un texte en morceaux ≤ 2000 caractères (limite Notion par bloc), sans rien perdre. */
export function chunkText(text: string, max = NOTION_TEXT_MAX): string[] {
  const chars = Array.from(text); // ne coupe pas un emoji en deux
  const out: string[] = [];
  for (let i = 0; i < chars.length; i += max) out.push(chars.slice(i, i + max).join(''));
  return out.length ? out : [''];
}
