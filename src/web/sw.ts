/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';

declare const self: ServiceWorkerGlobalScope;

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
self.skipWaiting();
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const SHARE_CACHE = 'nqa-share';

/**
 * Partage Android (Web Share Target) : POST /share/<note|task|idea>.
 * Le contenu est mis de côté dans un cache, puis on redirige vers l'écran de saisie.
 */
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const m = /^\/share\/(note|task|idea)\/?$/.exec(url.pathname);
  if (event.request.method !== 'POST' || !m) return;
  event.respondWith(
    (async () => {
      const form = await event.request.formData();
      const cache = await caches.open(SHARE_CACHE);
      await Promise.all((await cache.keys()).map((k) => cache.delete(k)));
      const text = ['title', 'text', 'url']
        .map((k) => form.get(k))
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .join('\n');
      const files = form.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
      await cache.put('/shared/meta', new Response(JSON.stringify({ text, count: files.length })));
      await Promise.all(
        files.map((f, i) =>
          cache.put(
            `/shared/file/${i}`,
            new Response(f, { headers: { 'content-type': f.type, 'x-name': encodeURIComponent(f.name) } }),
          ),
        ),
      );
      return Response.redirect(`/?tab=${m[1]}&shared=1`, 303);
    })(),
  );
});
