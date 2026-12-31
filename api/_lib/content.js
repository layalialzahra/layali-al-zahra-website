import { ObjectId } from "mongodb";
import { getDb } from "./mongodb.js";
import sanitizeHtml from "sanitize-html";

const CONTENT_TYPES = new Set(["blog", "tip", "news"]);
const DEFAULT_CATEGORIES = [
  "Hair Care", "Hair Treatments", "Hair Colour", "Hair Extensions",
  "Skincare", "Nails", "Brows & Lashes", "Waxing",
  "Dubai Beauty", "UAE Beauty", "Seasonal", "Events",
  "News", "Offers", "Announcements",
];

let indexesPromise;
export function normalizeSlug(value) {
  return String(value || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 160);
}
export function normalizeTags(value) {
  const source = Array.isArray(value) ? value : String(value || "").split(",");
  return [...new Set(source.map((tag) => String(tag).trim().toLowerCase()).filter(Boolean))].slice(0, 30);
}
const SANITIZE_OPTIONS = {
  allowedTags: [...new Set([...sanitizeHtml.defaults.allowedTags, "img", "h2", "h3", "h4", "span", "div", "small", "figure", "figcaption"])],
  allowedAttributes: {
    a: ["href", "name", "target", "rel"],
    img: ["src", "alt", "title", "width", "height", "loading"],
    "*": ["class"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  disallowedTagsMode: "discard",
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attributes) => ({
      tagName,
      attribs: attributes.target === "_blank"
        ? { ...attributes, rel: "noopener noreferrer" }
        : attributes,
    }),
  },
};

export function sanitizeBody(value, editorialDisplay = false) {
  // Transform visible text only, not hrefs, source citations, attributes or stored CMS content.
  const options = editorialDisplay ? {...SANITIZE_OPTIONS, textFilter:text=>text.replace(/(\d)\s*[—–]\s*(?=\d)/g, '$1 to ').replace(/\s*[—–]\s*/g, ': ')} : SANITIZE_OPTIONS;
  return sanitizeHtml(String(value || ""), options);
}

export async function ensureContentIndexes() {
  if (!indexesPromise) {
    indexesPromise = (async () => {
      const db = await getDb();
      const collection = db.collection("content");
      const indexes = [
        [{ type: 1, slug: 1 }, { unique: true, name: "type_slug_unique" }],
        [{ type: 1, status: 1, publishDate: -1 }, { name: "published_feed" }],
        [{ category: 1, status: 1, publishDate: -1 }, { name: "category_feed" }],
        [{ updatedAt: -1 }, { name: "updated_at" }],
      ];
      for (const [keys, options] of indexes) {
        try {
          await collection.createIndex(keys, options);
        } catch (error) {
          console.error("Content index initialization warning", { name: options.name, code: error?.code, message: error?.message });
        }
      }
    })().catch((error) => {
      indexesPromise = undefined;
      throw error;
    });
  }
  await indexesPromise;
}
export async function assertUniqueContentSlug(collection, type, slug, excludeId = null) {
  const filter = { type, slug };
  if (excludeId) filter._id = { $ne: excludeId };
  const existing = await collection.findOne(filter, { projection: { _id: 1 } });
  if (existing) throw Object.assign(new Error("A content item with this type and slug already exists"), { code: 11000 });
}
export function validateContentInput(input, partial = false) {
  const data = input || {};
  const result = {};
  if (!partial || data.type !== undefined) {
    const type = String(data.type || "").trim().toLowerCase();
    if (!CONTENT_TYPES.has(type)) throw new Error("Invalid content type");
    result.type = type;
  }
  if (!partial || data.title !== undefined) {
    const title = String(data.title || "").trim();
    if (!title || title.length > 180) throw new Error("Title is required and must be 180 characters or fewer");
    result.title = title;
  }
  if (!partial || data.slug !== undefined) {
    const slug = normalizeSlug(data.slug || data.title);
    if (!slug) throw new Error("A valid slug is required");
    result.slug = slug;
  }
  for (const field of ["excerpt", "altText", "author", "relatedService", "seoTitle", "metaDescription", "socialImage", "seoPrimaryKeyword"]) {
    if (data[field] !== undefined) result[field] = String(data[field] || "").trim().slice(0, field === "metaDescription" ? 320 : 500);
  }
  if (data.body !== undefined) result.body = sanitizeBody(data.body);
  if (data.featuredImage !== undefined) result.featuredImage = String(data.featuredImage || "").trim().slice(0, 2000);
  if (data.category !== undefined) result.category = String(data.category || "").trim().slice(0, 100);
  if (data.tags !== undefined) result.tags = normalizeTags(data.tags);
  if (data.seoSecondaryKeywords !== undefined) result.seoSecondaryKeywords = normalizeTags(data.seoSecondaryKeywords).slice(0, 20);
  if (data.status !== undefined) {
    const status = String(data.status).trim().toLowerCase();
    if (!["draft", "scheduled", "published"].includes(status)) throw new Error("Invalid content status");
    result.status = status;
  }
  if (data.publishDate !== undefined) {
    if (data.publishDate === null || data.publishDate === "") result.publishDate = null;
    else {
      const date = new Date(data.publishDate);
      if (Number.isNaN(date.getTime())) throw new Error("Invalid publish date");
      result.publishDate = date;
    }
  }
  for (let i = 1; i <= 5; i += 1) {
    const field = `tip${i}`;
    if (data[field] !== undefined) result[field] = String(data[field] || "").trim().slice(0, 1000);
  }
  return result;
}
const CONTENT_PUBLIC_FIELDS = [
  "_id", "type", "title", "slug", "excerpt", "body", "featuredImage", "altText",
  "category", "tags", "author", "relatedService", "seoTitle", "metaDescription",
  "socialImage", "publishDate", "tip1", "tip2", "tip3", "tip4", "tip5",
];
const CONTENT_ADMIN_FIELDS = [...CONTENT_PUBLIC_FIELDS, "seoPrimaryKeyword", "seoSecondaryKeywords", "status", "createdAt", "updatedAt"];

export function serializeContent(doc, { publicOnly = false } = {}) {
  const output = {};
  for (const field of (publicOnly ? CONTENT_PUBLIC_FIELDS : CONTENT_ADMIN_FIELDS)) {
    if (!Object.hasOwn(doc, field)) continue;
    const value = doc[field];
    if (field === "body") output.body = sanitizeBody(value, publicOnly);
    else if (["createdAt", "updatedAt", "publishDate"].includes(field)) {
      output[field] = value?.toISOString?.() || value || null;
    } else output[field] = value;
  }
  output._id = String(doc._id);
  return output;
}
export function toObjectId(value) {
  return ObjectId.isValid(String(value)) ? new ObjectId(String(value)) : null;
}
export { CONTENT_TYPES, DEFAULT_CATEGORIES };
