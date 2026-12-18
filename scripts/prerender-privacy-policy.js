import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { render } from "../server-dist/entry-server.js";

const pathname = "/privacy-policy";
const url = "https://www.layalialzahra.com" + pathname;
const title = "Privacy Policy | Layali Al Zahra Beauty Lounge";
const description = "Read the Privacy Policy for Layali Al Zahra Beauty Lounge in Al Barsha, Dubai.";
const rootMarker = '<div id="root"></div>';
const template = await readFile("dist/index.html", "utf8");
assert.ok(template.includes(rootMarker), "The Vite template must contain the application root");

const markup = render(pathname);
assert.match(markup, /<h1[^>]*>Privacy Policy<\/h1>/, "The policy must be present in the initial HTML");

const html = template
  .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
  .replace(/(<link rel="canonical" href=")[^"]*/, `$1${url}`)
  .replace(/(<meta property="og:url" content=")[^"]*/, `$1${url}`)
  .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g, `$1${title}`)
  .replace(/(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*/g, `$1${description}`)
  .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/g, "")
  .replace(rootMarker, () => `<div id="root" data-ssr="true">${markup}</div>`);

await writeFile("dist/privacy-policy.html", html);
