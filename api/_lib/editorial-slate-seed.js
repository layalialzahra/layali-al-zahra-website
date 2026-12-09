import { requireAdmin, sameOrigin } from "./auth.js";
import { EDITORIAL_SLATE_2026_12 } from "./editorial-slate-2026-12.js";

function sendError(res, status, message) {
  return res.status(status).json({ success: false, message });
}

/**
 * Admin-only loader for the December 2026 editorial slate.
 * POST /api/admin/content?action=seed-editorial-slate            loads the items
 * POST /api/admin/content?action=seed-editorial-slate&dryRun=1   reports what would load, writes nothing
 * Items whose publish date has passed load as published, later ones as scheduled.
 * Existing type + slug pairs are skipped, so running it twice is safe.
 */
export function createEditorialSlateSeedHandler(options = {}) {
  const slate = options.slate || EDITORIAL_SLATE_2026_12;
  return async function editorialSlateSeedHandler(req, res) {
    if (!(await requireAdmin(req, res))) return;
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return sendError(res, 405, "Method not allowed");
    }
    if (!sameOrigin(req)) return sendError(res, 403, "Forbidden");

    try {
      const dryRun = ["1", "true"].includes(String(req.query?.dryRun || "").toLowerCase());
      const { getDb } = await import("./mongodb.js");
      const { assertUniqueContentSlug, ensureContentIndexes, serializeContent, validateContentInput } = await import("./content.js");
      if (!dryRun) await ensureContentIndexes();
      const db = await getDb();
      const collection = db.collection("content");
      const now = new Date();
      const created = [];
      const skipped = [];

      for (const input of slate) {
        const publishDate = new Date(input.publishDate);
        const status = publishDate <= now ? "published" : "scheduled";
        const data = validateContentInput({ ...input, status, publishDate });
        const exists = await collection.findOne({ type: data.type, slug: data.slug }, { projection: { _id: 1 } });
        if (exists) {
          skipped.push(data.slug);
          continue;
        }
        if (dryRun) {
          created.push({ slug: data.slug, type: data.type, status: data.status, publishDate: data.publishDate.toISOString() });
          continue;
        }
        await assertUniqueContentSlug(collection, data.type, data.slug);
        const document = { ...data, createdAt: now, updatedAt: now };
        const result = await collection.insertOne(document);
        created.push(serializeContent({ ...document, _id: result.insertedId }));
      }

      return res.status(200).json({
        success: true,
        dryRun,
        created: created.length,
        skipped: skipped.length,
        skippedSlugs: skipped,
        items: created.map((item) => ({ slug: item.slug, type: item.type, status: item.status, publishDate: item.publishDate })),
      });
    } catch (error) {
      console.error("Editorial slate seed failed", error);
      const message = String(error?.message || "");
      if (error?.code === 11000) return sendError(res, 409, "A content item already exists with the same type and slug.");
      if (["Invalid content type", "Invalid content status", "Invalid publish date", "A valid slug is required"].includes(message) || message.startsWith("Title is required")) {
        return sendError(res, 400, message);
      }
      return sendError(res, 503, "The editorial slate could not be loaded. Check the deployment logs for the underlying error.");
    }
  };
}
