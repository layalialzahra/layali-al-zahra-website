import { useState } from "react";

type ImportResult = {
  created: number;
  skippedSlugs: string[];
  items: Array<{ slug: string; status: string; publishDate: string }>;
};

const endpoint = "/api/admin/content?action=seed-editorial-slate";
const dubaiDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dubai",
});

export default function EditorialSlateImport({ onImport }: { onImport: () => void }) {
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function run(dryRun: boolean) {
    setBusy(true);
    setPreview(null);
    setMessage(dryRun ? "Checking the December articles…" : "Importing the December articles…");
    try {
      const response = await fetch(dryRun ? endpoint + "&dryRun=1" : endpoint, { method: "POST" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "The import request failed.");

      if (dryRun) {
        setPreview(result);
        setMessage(`${result.created} ready to import. ${result.skippedSlugs.length} already exist.`);
      } else {
        setMessage(`${result.created} imported. ${result.skippedSlugs.length} already exist.`);
        onImport();
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The import request failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details>
      <summary className="cms-secondary-button">December article import</summary>
      <button type="button" className="cms-secondary-button" disabled={busy} onClick={() => void run(true)}>
        Preview nine articles
      </button>
      <div role="status">{message}</div>
      {preview && (
        <>
          <ul>
            {preview.items.map(({ slug, status, publishDate }) => (
              <li key={slug}>{slug} · {status} · {dubaiDate.format(new Date(publishDate))} Dubai</li>
            ))}
            {preview.skippedSlugs.map(slug => <li key={slug}>{slug} · already exists</li>)}
          </ul>
          {preview.created > 0 && (
            <button type="button" className="cms-primary-button" onClick={() => void run(false)}>
              Import {preview.created} {preview.created === 1 ? "article" : "articles"}
            </button>
          )}
        </>
      )}
    </details>
  );
}
