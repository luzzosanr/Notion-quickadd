/** Récupère le contenu mis de côté par le service worker lors d'un partage Android. */
export async function takeShared(): Promise<{ text: string; files: File[] } | null> {
  if (!('caches' in window)) return null;
  const cache = await caches.open('nqa-share');
  const meta = await cache.match('/shared/meta');
  if (!meta) return null;
  const { text, count } = (await meta.json()) as { text: string; count: number };
  const files: File[] = [];
  for (let i = 0; i < count; i++) {
    const r = await cache.match(`/shared/file/${i}`);
    if (!r) continue;
    const blob = await r.blob();
    const name = decodeURIComponent(r.headers.get('x-name') ?? `fichier-${i}`);
    files.push(new File([blob], name, { type: blob.type }));
  }
  await Promise.all((await cache.keys()).map((k) => cache.delete(k)));
  return { text, files };
}
