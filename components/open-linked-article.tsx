"use client";

import { useEffect } from "react";

// Knowledge Base articles are collapsed. A link to one (#article-<id>, as in
// reminder emails) opens it and scrolls to it.

export function OpenLinkedArticle() {
  useEffect(() => {
    function open() {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id.startsWith("article-")) return;
      const el = document.getElementById(id);
      if (el instanceof HTMLDetailsElement) {
        el.open = true;
        el.scrollIntoView({ block: "start" });
      }
    }
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}
