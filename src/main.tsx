
import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App.tsx";
import type { Item } from "./components/ContentDetailPage";
import type { HomePageReview } from "./components/HomePage";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("The application root element is missing.");

function readInitialReviews(element: HTMLElement): HomePageReview[] | undefined {
  const serialized = element.dataset.initialReviews;
  if (!serialized) return undefined;
  try {
    const value: unknown = JSON.parse(serialized);
    return Array.isArray(value) ? value as HomePageReview[] : undefined;
  } catch {
    return undefined;
  }
}

function readInitialContent(element: HTMLElement): Item | undefined {
  try { return element.dataset.initialContent ? JSON.parse(element.dataset.initialContent) : undefined; } catch { return undefined; }
}

function readInitialList(element: HTMLElement) {
  try { return element.dataset.initialList ? JSON.parse(element.dataset.initialList) : undefined; } catch { return undefined; }
}

const isServerRendered = root.dataset.ssr === "true";
const app = (
  <App
    initialPathname={window.location.pathname}
    initialReviews={readInitialReviews(root)}
    initialContent={readInitialContent(root)}
    initialList={readInitialList(root)}
    initialSSR={isServerRendered}
  />
);

if (isServerRendered && root.hasChildNodes()) {
  hydrateRoot(root, app);
} else {
  createRoot(root).render(app);
}
  