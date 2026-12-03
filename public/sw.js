// Service Worker：把页面本身（HTML / CSS / JS / 图标）缓存起来，断网时也能打开。
// 比赛数据不走这里，由 app.js 存进 IndexedDB。
const CACHE = "lmu-shell-v1";
const SHELL = [
  "./",
  "index.html",
  "style.css",
  "app.js",
  "vendor/chart.umd.min.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// 在线时优先用最新的文件（顺便更新缓存），断网时用缓存
self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;

  // 换了网络时电脑地址可能半天连不上，3 秒没响应就直接用缓存
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3000));
  event.respondWith(
    Promise.race([fetch(req), timeout])
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(async () => (await caches.match(req, { ignoreSearch: true })) ?? (await caches.match("index.html"))),
  );
});
