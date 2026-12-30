/* FOOTGOAL service worker — simple app-shell cache.
   Live scores always come from the network; only same-origin static
   assets and the app shell are cached so the installed app opens fast. */
const CACHE = "footgoal-v21";
const SHELL = ["/", "/manifest.webmanifest?v=3", "/favicon-32.png", "/icon-192.png", "/icon-512.png", "/icon-maskable-512.png", "/apple-touch-icon.png", "/logo.svg?v=2"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Never cache live data / APIs / cross-origin requests.
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    // Network-first for pages so updates show immediately; fall back to shell offline.
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put("/", copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match("/")),
    );
    return;
  }

  // Cache-first for static assets, refreshing in the background.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});

/* Web Push: the push-sender Edge Function sends encrypted pushes via
   VAPID; they arrive here even when FOOTGOAL is fully closed and are
   shown in the phone notification panel like WhatsApp. Tapping opens
   the relevant match page (hash route). In-page alerts while open also
   use showNotification and share the click handler below. */
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data ? event.data.text() : "" }; }
  const title = data.title || "FOOTGOAL";
  const options = {
    body: data.body || "",
    icon: data.icon || "/icon-192.png",
    badge: "/icon-192.png",
    tag: data.tag || "footgoal",
    renotify: true,
    vibrate: [120, 60, 120],
    data: { url: data.url || "/" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener("pushsubscriptionchange", (event) => {
  // Browser rotated the subscription: re-subscribe with the same key;
  // the page re-saves it to Supabase on next sign-in/open.
  event.waitUntil(
    self.registration.pushManager
      .subscribe(event.oldSubscription ? { userVisibleOnly: true, applicationServerKey: event.oldSubscription.options.applicationServerKey } : { userVisibleOnly: true })
      .catch(() => {}),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          if (url && url !== "/" && "navigate" in client) {
            return client.navigate(url).then((c) => (c || client).focus()).catch(() => client.focus());
          }
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
