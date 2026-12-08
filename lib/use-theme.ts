"use client";

import { useEffect, useSyncExternalStore } from "react";

// The theme lives on <html data-theme>, set before first paint by the inline
// script in app/layout.tsx. This hook reads it for render (so a toggle can say
// "Dark mode" or "Light mode" and announce its state), and setTheme writes it.

export type Theme = "light" | "dark";

const STORAGE_KEY = "mv-theme";

function subscribe(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function read(): Theme {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

/** The current theme, or null on the server and during hydration. */
export function useTheme(): Theme | null {
  const theme = useSyncExternalStore(subscribe, read, () => null);

  // Follow the OS setting while the member has not picked one themselves.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    function onChange(event: MediaQueryListEvent) {
      if (!localStorage.getItem(STORAGE_KEY)) {
        document.documentElement.setAttribute("data-theme", event.matches ? "dark" : "light");
      }
    }
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return theme;
}

export function toggleTheme() {
  const next: Theme = read() === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  try {
    localStorage.setItem(STORAGE_KEY, next);
    localStorage.removeItem("tnm-theme");
  } catch {
    // storage blocked; the theme still changes for this page
  }
}
