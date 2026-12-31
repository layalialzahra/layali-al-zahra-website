import { getDb } from "./_lib/mongodb.js";
import { ensureContentIndexes, serializeContent } from "./_lib/content.js";
import { promoteDueScheduledContent } from "./_lib/content-status.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }
  try {
    const db = await getDb();
    const collection = db.collection("content");
    ensureContentIndexes().catch((error) => console.error("Content index initialization failed", error));
    const type = req.query?.type ? String(req.query.type).trim().toLowerCase() : null;
    const category = req.query?.category ? String(req.query.category).trim() : null;
    const slug = req.query?.slug ? String(req.query.slug).trim().toLowerCase() : null;
    const page = Math.min(500, Math.max(1, Number.parseInt(String(req.query?.page || "1"), 10) || 1));
    const limit = Math.min(24, Math.max(1, Number.parseInt(String(req.query?.limit || "12"), 10) || 12));
    const now = new Date();
    if (process.env.VERCEL_ENV !== "preview") await promoteDueScheduledContent(collection, now);

    if (slug) {
      const detailFilter = { $or: [{ status: "published" }, { status: "scheduled", publishDate: { $lte: now } }], slug };
      if (type) detailFilter.type = type;
      const item = await collection.findOne(detailFilter);
      if (!item) return res.status(404).json({ success: false, message: "Content not found" });
      if (item.publishDate) {
        const publishDate = item.publishDate instanceof Date ? item.publishDate : new Date(item.publishDate);
        if (Number.isNaN(publishDate.getTime()) || publishDate > new Date()) {
          return res.status(404).json({ success: false, message: "Content not found" });
        }
      }
      return res.status(200).json({ success: true, item: serializeContent(item, { publicOnly: true }) });
    }

    const filter = { $or: [{ status: "published", $or: [{ publishDate: null }, { publishDate: { $lte: now } }] }, { status: "scheduled", publishDate: { $lte: now } }] };
    if (type) filter.type = type;
    if (category) filter.category = category;
    const options = req.query?.summary === "1" ? { projection: { body: 0, tip1: 0, tip2: 0, tip3: 0, tip4: 0, tip5: 0 } } : {};
    const [items, total] = await Promise.all([
      collection.find(filter, options).sort({ publishDate: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
      collection.countDocuments(filter),
    ]);
    return res.status(200).json({ success: true, items: items.map((item) => serializeContent(item, { publicOnly: true })), page, limit, total, pages: Math.ceil(total / limit) });
  } catch (error) {
    console.error("Public content API failed", error);
    return res.status(503).json({ success: false, message: "Content service unavailable" });
  }
}
