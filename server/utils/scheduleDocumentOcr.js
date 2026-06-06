const Document = require("../models/Document");
const { processDocument } = require("./ocrPipeline");
const { omitAadhaarFullName } = require("./sanitizeDocumentExtracted");

/**
 * Runs OCR in the background and updates the Document row (same lifecycle as upload).
 */
function scheduleDocumentOcr(documentId, fileUrl, type) {
  setImmediate(() => {
    const timeoutMs = Number(process.env.OCR_JOB_TIMEOUT_MS || 180000);
    const withTimeout = Promise.race([
      processDocument(fileUrl, type),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("OCR timed out")), timeoutMs)
      ),
    ]);

    withTimeout
      .then((extractedData) => {
        let data = extractedData;
        if (type === "aadhaar") {
          data = omitAadhaarFullName(data);
        }
        return Document.findByIdAndUpdate(
          documentId,
          {
            $set: {
              status: "verified",
              extractedData: data,
              processedAt: new Date(),
              failureReason: null,
            },
          },
          { returnDocument: "after" }
        );
      })
      .catch((err) => {
        const msg = err?.message || "Processing failed";
        console.error("[OCR] Background job failed for document", documentId, msg);
        return Document.findByIdAndUpdate(documentId, {
          $set: {
            status: "failed",
            failureReason: msg,
            processedAt: new Date(),
          },
        });
      });
  });
}

module.exports = { scheduleDocumentOcr };
