"use client";

/** Keeps linked devices in step: syncs on load, when the app comes back to the front or goes away, after a
 *  finished game and every 90 s while visible. If the very first sync brings news before the visitor touched
 *  anything, the page reloads once so every game shows the shared progress. */
import { useEffect, useState } from "react";
import { syncMeta, syncNow } from "@/lib/sync";

export function SyncAgent() {
  const [linked, setLinked] = useState(false);
  useEffect(() => {
    // linking or unlinking on /spielstand switches the agent on or off without a reload
    const check = () => setLinked(!!syncMeta()?.key);
    check();
    window.addEventListener("kt-sync", check);
    return () => window.removeEventListener("kt-sync", check);
  }, []);

  useEffect(() => {
    if (!linked) return;
    let touched = false;
    let ownEvent = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const loadedAt = Date.now();
    const mark = () => (touched = true);
    const run = () =>
      syncNow()
        .then((changed) => {
          if (!changed.length) return;
          ownEvent = true;
          setTimeout(() => (ownEvent = false), 500);
          const fresh = !touched && Date.now() - loadedAt < 8000;
          let reloaded = false;
          try {
            reloaded = sessionStorage.getItem("kt-sync-reload") === location.pathname;
          } catch {}
          if (fresh && !reloaded) {
            try {
              sessionStorage.setItem("kt-sync-reload", location.pathname);
            } catch {}
            location.reload();
          }
        })
        .catch(() => {});
    const later = () => {
      if (ownEvent) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(run, 2500);
    };
    const onVis = () => run();
    run();
    const iv = setInterval(() => document.visibilityState === "visible" && run(), 90_000);
    window.addEventListener("geografik-store", later);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onVis);
    window.addEventListener("pointerdown", mark, { once: true });
    window.addEventListener("keydown", mark, { once: true });
    return () => {
      clearInterval(iv);
      if (timer) clearTimeout(timer);
      window.removeEventListener("geografik-store", later);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onVis);
      window.removeEventListener("pointerdown", mark);
      window.removeEventListener("keydown", mark);
    };
  }, [linked]);
  return null;
}
