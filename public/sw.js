const CACHE_NAME = "space-shooter-v3";
const CORE_ASSETS = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg"];

function isAudioOrRangeRequest(request, url) {
  if (request.headers.has("range")) return true;
  if (request.destination === "audio" || request.destination === "video") return true;
  const path = url.pathname.toLowerCase();
  return path.includes("/audio/") || path.endsWith(".mp3") || path.endsWith(".ogg") || path.endsWith(".wav");
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (isAudioOrRangeRequest(event.request, url)) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok && response.status === 200 && response.type === "basic") {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
