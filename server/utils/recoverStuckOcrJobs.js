const Document = require("../models/Document");
const { scheduleDocumentOcr } = require("./scheduleDocumentOcr");

/**
 * If the server restarts while OCR is running, documents can remain "processing" forever.
 * This recovery re-queues recent stuck jobs on boot so the dashboard resumes quickly.
 */
async function recoverStuckOcrJobs() {
  const stuckAfterMs = Number(process.env.OCR_STUCK_AFTER_MS || 90000); // 1.5 min
  const maxRequeue = Number(process.env.OCR_RECOVER_LIMIT || 8);

  const cutoff = new Date(Date.now() - stuckAfterMs);

  const stuck = await Document.find({
    status: "processing",
    processedAt: { $in: [null, undefined] },
    uploadedAt: { $lt: cutoff },
    fileUrl: { $exists: true, $ne: "" },
    type: { $in: ["aadhaar", "pan"] },
  })
    .sort({ uploadedAt: 1 })
    .limit(maxRequeue)
    .lean();

  if (!stuck.length) return { requeued: 0 };

  for (const doc of stuck) {
    try {
      await Document.updateOne(
        { _id: doc._id },
        {
          $set: {
            status: "processing",
            failureReason: null,
            processedAt: null,
            extractedData: {},
          },
        }
      );
      scheduleDocumentOcr(doc._id, doc.fileUrl, doc.type);
    } catch (e) {
      // best-effort: don't block boot
      console.warn(
        "[OCR]",
        "Recover job skipped:",
        doc?._id,
        e?.message || e
      );
    }
  }

  console.log("[OCR]", `Recovered ${stuck.length} stuck OCR job(s)`);
  return { requeued: stuck.length };
}

module.exports = { recoverStuckOcrJobs };

