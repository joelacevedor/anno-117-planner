/** Tema de la pantalla (claro / oscuro / sistema). Preferencia de este dispositivo: no va en la partida. */
export type Theme = "light" | "dark" | "auto";
const KEY = "anno117-theme";
const BG = { light: "#E8E9EC", dark: "#1B1615" };

export function readTheme(): Theme {
  try { const v = localStorage.getItem(KEY); return v === "dark" || v === "auto" || v === "light" ? v : "light"; } catch { return "light"; }
}

const mq = () => (typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null);

export function applyTheme(theme: Theme) {
  const resolved = theme === "auto" ? (mq()?.matches ? "dark" : "light") : theme;
  document.documentElement.dataset.theme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BG[resolved]);
}

export function setTheme(theme: Theme) {
  try { localStorage.setItem(KEY, theme); } catch { /* opcional */ }
  applyTheme(theme);
}

export function initTheme() {
  applyTheme(readTheme());
  mq()?.addEventListener?.("change", () => { if (readTheme() === "auto") applyTheme("auto"); });
}
