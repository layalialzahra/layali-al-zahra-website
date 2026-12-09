// Scheduled content goes live on the public site as soon as its publish date passes,
// but nothing used to update the stored status, so the admin kept showing "Scheduled".
// This promotes due items whenever content is read. It only changes the status field:
// publishDate, updatedAt and every other field stay as they were.
export async function promoteDueScheduledContent(collection, now = new Date()) {
  try {
    const result = await collection.updateMany(
      { status: "scheduled", publishDate: { $lte: now } },
      { $set: { status: "published" } }
    );
    return result?.modifiedCount || 0;
  } catch (error) {
    console.error("Scheduled content promotion failed", error);
    return 0;
  }
}
