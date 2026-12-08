"use client";

import { Moon, Sun } from "lucide-react";
import { toggleTheme, useTheme } from "@/lib/use-theme";

// Light and dark mode from every workspace screen: a labelled row in the
// desktop sidebar and the phone More sheet, an icon button in the phone bar.
// Each is an action button named for what a press switches to ("Dark mode"
// while light), so the visible label and the spoken name always match.

function labelFor(theme: ReturnType<typeof useTheme>) {
  return theme === "dark" ? "Light mode" : "Dark mode";
}

export function ThemeToggleRow({ className = "" }: { className?: string }) {
  const theme = useTheme();
  const Icon = theme === "dark" ? Sun : Moon;
  return (
    <button type="button" onClick={toggleTheme} className={`ws-theme-row ${className}`}>
      <Icon size={18} strokeWidth={2} aria-hidden="true" />
      {labelFor(theme)}
    </button>
  );
}

export function ThemeToggleIcon() {
  const theme = useTheme();
  const Icon = theme === "dark" ? Sun : Moon;
  return (
    <button type="button" onClick={toggleTheme} aria-label={`Switch to ${labelFor(theme).toLowerCase()}`} className="ws-icon-button">
      <Icon size={20} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}
