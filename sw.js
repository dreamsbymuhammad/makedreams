const CACHE_NAME = "make-dreams-v4";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png"
];

// ১. ইনস্টল: মূল ফাইলগুলো সংরক্ষণ করা
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        APP_SHELL.map((url) => cache.add(url))
      );
    })
  );
  self.skipWaiting();
});

// ২. অ্যাক্টিভেট: পুরোনো ক্যাশ পরিষ্কার রাখা
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// ৩. ফেচ: অনলাইন থাকলে নতুন তথ্য, অফলাইনে থাকলে ক্যাশ থেকে দেখানো
self.addEventListener("fetch", (event) => {
  const req = event.request;

  // শুধু নিজের সাইটের GET ফাইল হ্যান্ডেল করবে
  // (Firebase, Auth, Firestore ও Google Translate সরাসরি ইন্টারনেট থেকে চলবে)
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // HTML পেজ: আগে ইন্টারনেট, না থাকলে সংরক্ষিত কপি
  if (
    req.mode === "navigate" ||
    url.pathname.endsWith(".html") ||
    url.pathname.endsWith("/")
  ) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
          }
          return res;
        })
        .catch(async () => {
          return (
            (await caches.match(req)) ||
            (await caches.match("./index.html")) ||
            (await caches.match("./"))
          );
        })
    );
    return;
  }

  // manifest.json ও আইকন: আগে ক্যাশ, না থাকলে ইন্টারনেট
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
