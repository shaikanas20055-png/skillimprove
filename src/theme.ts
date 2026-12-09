import { useEffect, useState } from "react";

export type Theme = "light" | "dark";

export function getSystemTheme(): Theme {
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

export function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const body = document.body;
  if (theme === "dark") {
    root.classList.add("dark");
    body?.classList.add("dark");
    root.setAttribute("data-theme", "dark");
  } else {
    root.classList.remove("dark");
    body?.classList.remove("dark");
    root.setAttribute("data-theme", "light");
  }
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(getSystemTheme);

  useEffect(() => {
    try {
      localStorage.removeItem("skillimprove-theme");
    } catch {
      // ignore
    }

    const syncTheme = () => {
      const next = getSystemTheme();
      setThemeState(next);
      applyTheme(next);
    };

    syncTheme();

    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event: MediaQueryListEvent) => {
      const next: Theme = event.matches ? "dark" : "light";
      setThemeState(next);
      applyTheme(next);
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        syncTheme();
      }
    };

    window.addEventListener("focus", syncTheme);
    document.addEventListener("visibilitychange", handleVisibility);

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => {
        mediaQuery.removeEventListener("change", handleChange);
        window.removeEventListener("focus", syncTheme);
        document.removeEventListener("visibilitychange", handleVisibility);
      };
    }

    mediaQuery.addListener(handleChange);
    return () => {
      mediaQuery.removeListener(handleChange);
      window.removeEventListener("focus", syncTheme);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  return {
    theme,
    isDark: theme === "dark",
  };
}
