window.AnyenMusicStore = (function () {
  let p = null;
  const open = () =>
    p ||
    (p = new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error("no-idb"));
      const r = indexedDB.open("anyen-music", 1);
      r.onupgradeneeded = () =>
        r.result.createObjectStore("tracks", { keyPath: "id" });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
  const tx = (mode, fn) =>
    open().then(
      (db) =>
        new Promise((res, rej) => {
          const t = db.transaction("tracks", mode),
            rq = fn(t.objectStore("tracks"));
          t.oncomplete = () => res(rq && rq.result);
          t.onerror = () => rej(t.error);
          t.onabort = () => rej(t.error);
        }),
    );
  return {
    all: () => tx("readonly", (s) => s.getAll()),
    put: (r) => tx("readwrite", (s) => s.put(r)),
    del: (id) => tx("readwrite", (s) => s.delete(id)),
    clear: () => tx("readwrite", (s) => s.clear()),
  };
})();
