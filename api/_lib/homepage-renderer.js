import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT_MARKER = '<div id="root"></div>';

export function escapeAttribute(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/'/g, "&#39;");
}

function initialsFor(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.map((part) => Array.from(part)[0] || "").join("").toUpperCase() || "G";
}

async function loadPublishedHomeReviews() {
  const { getDb } = await import("./mongodb.js");
  const db = await getDb();
  const records = await db.collection("reviews")
    .find({ isPublished: true })
    .sort({ sortOrder: 1, sourceCreatedAt: -1, _id: 1 })
    .limit(12)
    .toArray();

  return records.map((record) => {
    const title = typeof record.authorName === "string" && record.authorName.trim()
      ? record.authorName.trim()
      : "Client";
    return {
      title,
      initials: initialsFor(title),
      description: typeof record.reviewText === "string" ? record.reviewText : "",
      rating: Number.isInteger(record.rating) ? record.rating : null,
      isPublished: true,
    };
  });
}

export function createHomepageRenderHandler(options = {}) {
  const readTemplate = options.readTemplate || (() => readFile(resolve(process.cwd(), "dist/index.html"), "utf8"));
  const getPublishedReviews = options.getPublishedReviews || loadPublishedHomeReviews;
  const getSuppressedReviewIds = options.getSuppressedReviewIds || (async () => []);
  const renderPage = options.renderPage || (async (pathname, reviews) => {
    const bundleUrl = pathToFileURL(resolve(process.cwd(), "server-dist/entry-server.js")).href;
    const serverEntry = await import(bundleUrl);
    return serverEntry.render(pathname, reviews);
  });
  const logger = options.logger || console;

  return async function homepageRenderHandler(req, res) {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.setHeader("Allow", "GET, HEAD");
      return res.status(405).send("Method not allowed");
    }

    let template;
    try {
      template = await readTemplate();
    } catch {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      return res.status(500).send("Homepage unavailable");
    }

    if (typeof template !== "string" || !template.includes(ROOT_MARKER)) {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      return res.status(500).send("Homepage template invalid");
    }

    let reviews;
    try {
      const loaded = await getPublishedReviews();
      if (Array.isArray(loaded)) {
        const suppressedIds = new Set(await getSuppressedReviewIds());
        reviews = loaded
          .filter((review) => review && review.isPublished === true && !suppressedIds.has(review.googleReviewId))
          .map(({ googleReviewId, ...review }) => review);
      }
    } catch (error) {
      logger.error?.("Homepage published-review lookup failed", error?.name || "Error");
      reviews = [];
    }

    try {
      const pathname = new URL(req.url || "/", "http://localhost").pathname;
      const renderPath = pathname === "/home" ? "/home" : "/";
      const markup = await renderPage(renderPath, reviews);
      const initialReviewsAttribute = Array.isArray(reviews)
        ? ` data-initial-reviews="${escapeAttribute(JSON.stringify(reviews))}"`
        : "";
      const root = `<div id="root" data-ssr="true"${initialReviewsAttribute}>${markup}</div>`;
      const hero = 'https://images.unsplash.com/photo-1633681926022-84c23e8cb2d6?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxzYWxvbiUyMGludGVyaW9yJTIwZWxlZ2FudHxlbnwxfHx8fDE3NjA1MjgwNDd8MA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral';
      const html = template.replace(ROOT_MARKER, () => root).replace("</head>", () => '<link rel="preload" as="image" fetchpriority="high" href="'+escapeAttribute(hero)+'" />\n</head>');
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).send(req.method === "HEAD" ? "" : html);
    } catch (error) {
      logger.error?.("Homepage server rendering failed", error?.name || "Error");
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      return res.status(500).send(req.method === "HEAD" ? "" : "Homepage unavailable");
    }
  };
}
