import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

try {
  const tg = (window as { Telegram?: { WebApp?: { ready?: () => void; disableVerticalSwipes?: () => void } } }).Telegram?.WebApp;
  if (tg) {
    try { if (typeof tg.ready === "function") tg.ready(); } catch { /* ignore */ }
    try { if (typeof tg.disableVerticalSwipes === "function") tg.disableVerticalSwipes(); } catch { /* ignore */ }
  }
} catch { /* ignore */ }

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
