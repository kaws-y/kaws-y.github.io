---
layout: null
permalink: /sw.js
sitemap: false
---
{%- assign kg_v = site.time | date: "%Y%m%d%H%M" -%}
/* Knowledge Garden · service worker
 *  - HTML 页面：网络优先，失败时回退到缓存，再回退到离线页
 *  - 带 ?v= 版本号的 CSS/JS/JSON 以及图片、字体：缓存优先
 *  - 其余同源静态资源：先用缓存、后台更新（stale-while-revalidate）
 *  - 跨域请求、PDF 等大文件、非 GET 请求：不拦截
 */
'use strict';

const VERSION = '{{ kg_v }}';
const BASE = '{{ site.baseurl }}';
const PRECACHE = 'kg-precache-' + VERSION;
const ASSETS = 'kg-assets-v1';
const PAGES = 'kg-pages-v1';
const OFFLINE_URL = BASE + '/offline.html';
const LIMITS = { [ASSETS]: 160, [PAGES]: 60 };

const PRECACHE_URLS = [
  OFFLINE_URL,
  BASE + '/',
  BASE + '/assets/kg/css/tokens.css?v=' + VERSION,
  BASE + '/assets/kg/css/base.css?v=' + VERSION,
  BASE + '/assets/kg/css/components.css?v=' + VERSION,
  BASE + '/assets/kg/css/pages.css?v=' + VERSION,
  BASE + '/assets/kg/css/prose.css?v=' + VERSION,
  BASE + '/assets/kg/css/home.css?v=' + VERSION,
  BASE + '/assets/kg/js/kg.js?v=' + VERSION,
  BASE + '/img/logo-mark.png',
  BASE + '/img/favicon.ico'
];

const STATIC_EXT = /\.(?:css|js|mjs|json|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf)$/i;
const IMMUTABLE_EXT = /\.(?:png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf)$/i;
const SKIP_PATH = /^\/(?:files|docs\/[^/]+\/wiki)\/|\.(?:pdf|zip|mp4|webm|mp3)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(PRECACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([PRECACHE, ASSETS, PAGES]);
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => !keep.has(n)).map((n) => caches.delete(n)));
    if (self.registration.navigationPreload) {
      try { await self.registration.navigationPreload.enable(); } catch (e) { /* unsupported */ }
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const path = decodeURI(url.pathname);
  if (SKIP_PATH.test(path) || path.endsWith('/sw.js')) return;

  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(event));
  } else if (url.searchParams.has('v') || IMMUTABLE_EXT.test(path)) {
    event.respondWith(cacheFirst(req));
  } else if (STATIC_EXT.test(path)) {
    event.respondWith(staleWhileRevalidate(event));
  }
});

async function networkFirst(event) {
  const req = event.request;
  try {
    const preload = await event.preloadResponse;
    const res = preload || await fetch(req);
    if (res && res.ok && res.type === 'basic') put(PAGES, req, res.clone());
    return res;
  } catch (err) {
    const cached = await caches.match(req, { ignoreSearch: true });
    return cached || (await caches.match(OFFLINE_URL)) || Response.error();
  }
}

async function cacheFirst(req) {
  const cached = await caches.match(req);
  if (cached) return cached;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') put(ASSETS, req, res.clone());
  return res;
}

async function staleWhileRevalidate(event) {
  const req = event.request;
  const cached = await caches.match(req);
  const update = fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') return put(ASSETS, req, res.clone()).then(() => res);
    return res;
  });
  if (cached) {
    event.waitUntil(update.catch(() => {}));
    return cached;
  }
  return update;
}

async function put(name, req, res) {
  try {
    const cache = await caches.open(name);
    await cache.put(req, res);
    const limit = LIMITS[name];
    if (!limit) return;
    const keys = await cache.keys();
    // Cache keys come back in insertion order; drop the oldest beyond the limit.
    await Promise.all(keys.slice(0, Math.max(0, keys.length - limit)).map((k) => cache.delete(k)));
  } catch (e) { /* quota or opaque errors are non-fatal */ }
}
