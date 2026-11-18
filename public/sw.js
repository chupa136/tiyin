// Service Worker Тыйын (TZ 8). Без библиотек, только то, что нужно:
// - статика Next (/_next/static, иконки) — из кэша, она неизменна (в имени файла хэш);
// - страницы — сначала сеть, без сети последняя сохранённая копия (её же видит офлайн-мастер);
// - API, фото, POST — никогда не кэшируем: данные кассы только свежие, фото приватные.
// Кэш страниц чистится при входе и выходе (src/lib/outbox.ts → clearPageCache).

const STATIC_CACHE = "bk-static-v1";
const PAGES_CACHE = "bk-pages-v1"; // то же имя в src/lib/outbox.ts

// Язык в Service Worker неизвестен (cookie ему не видна) — короткий текст сразу на трёх языках.
const OFFLINE_HTML = `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Нет интернета · Интернет жок · No internet</title>
<style>body{font-family:system-ui,sans-serif;margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;background:#f2f2f7;color:#18181b}
@media (prefers-color-scheme:dark){body{background:#0b0b0e;color:#f4f4f5}}
main{max-width:360px;text-align:center}p{margin:6px 0}a{display:inline-block;margin-top:16px;padding:12px 20px;border-radius:16px;background:#0f766e;color:#fff;text-decoration:none;font-weight:600}</style>
</head><body><main><h1>Нет интернета</h1><p>Эта страница ещё не открывалась на телефоне. Форма нового отчёта работает и без сети.</p>
<p lang="ky">Интернет жок. Бул бет телефондо азырынча ачыла элек. Жаңы отчёттун формасы интернетсиз да иштейт.</p>
<p lang="en">No internet. This page has not been opened on this phone yet. The new report form works offline.</p>
<a href="/report/new">Новый отчёт · Жаңы отчёт · New report</a></main></body></html>`;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = [STATIC_CACHE, PAGES_CACHE];
      for (const key of await caches.keys()) if (!keep.includes(key)) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

function isStatic(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname === "/manifest.webmanifest";
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) await cache.put(request, res.clone());
  return res;
}

async function networkFirstPage(event, url) {
  const cache = await caches.open(PAGES_CACHE);
  try {
    const res = await fetch(event.request);
    // Не кэшируем вход, ошибки и перенаправления (там может быть чужой экран)
    if (res.ok && !res.redirected && url.pathname !== "/login") {
      event.waitUntil(cache.put(event.request, res.clone()));
    }
    return res;
  } catch {
    // Открыли приложение без сети: главная — это перенаправление по роли, её не сохранить.
    // Ведём туда, что точно работает без сети, — в форму нового отчёта.
    if (url.pathname === "/" && (await cache.match("/report/new", { ignoreVary: true }))) {
      return Response.redirect(new URL("/report/new", self.location.origin).href, 302);
    }
    return (
      (await cache.match(event.request, { ignoreVary: true })) ??
      (await cache.match(url.pathname, { ignoreSearch: true, ignoreVary: true })) ??
      new Response(OFFLINE_HTML, { headers: { "Content-Type": "text/html; charset=utf-8" } })
    );
  }
}

// Страница просит заранее сохранить основные экраны, чтобы без сети они открывались с любой вкладки.
// Редиректы (нет входа, смена пароля) не сохраняем — там мог бы оказаться чужой экран.
self.addEventListener("message", (event) => {
  if (!event.data || event.data.type !== "precache" || !Array.isArray(event.data.urls)) return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PAGES_CACHE);
      for (const path of event.data.urls) {
        if (typeof path !== "string" || !path.startsWith("/")) continue;
        try {
          const res = await fetch(path, { credentials: "same-origin" });
          if (res.ok && !res.redirected) await cache.put(path, res);
        } catch {
          // нет сети — попробуем при следующем открытии
        }
      }
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (isStatic(url)) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(event, url));
  }
  // Остальное (RSC-запросы переходов и т.п.) — как обычно, через сеть; без сети Next ждёт её сам (useOffline).
});
