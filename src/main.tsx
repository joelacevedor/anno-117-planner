import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./ui/App";
import "@fontsource-variable/public-sans/index.css";
import "@fontsource/marcellus/latin-400.css";
import "./ui/styles.css";
import { initTheme } from "./ui/theme";

initTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
