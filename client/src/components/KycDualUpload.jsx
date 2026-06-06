import { useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { FileText, Loader2, UploadCloud } from "lucide-react";

import api from "../api/axios";

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return "";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(2)} MB`;
  const kb = bytes / 1024;
  return `${kb.toFixed(0)} KB`;
}

function StatusBadge({ status }) {
  if (!status) return null;
  const map = {
    pending: {
      label: "Pending",
      cls: "bg-yellow-50 text-yellow-700 border-yellow-200",
    },
    processing: {
      label: "Processing...",
      cls: "bg-blue-50 text-blue-700 border-blue-200",
    },
    verified: {
      label: "Verified",
      cls: "bg-green-50 text-green-700 border-green-200",
    },
    failed: { label: "Failed", cls: "bg-red-50 text-red-700 border-red-200" },
  };
  const item = map[status] || {
    label: status,
    cls: "bg-slate-50 text-slate-700 border-slate-200",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${item.cls}`}
    >
      {status === "processing" ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : null}
      {item.label}
    </span>
  );
}

function canPickNewFile(doc) {
  if (!doc) return true;
  if (doc.status === "processing" || doc.status === "pending") return false;
  return doc.status === "failed" || doc.status === "verified";
}

function validatePdf(file) {
  if (!file) return "No file selected";
  const isPdf =
    file.type === "application/pdf" || /\.pdf$/i.test(String(file.name || ""));
  if (!isPdf) return "Only PDF files are allowed";
  if (file.size > 5 * 1024 * 1024) return "Each file must be 5MB or smaller";
  return null;
}

function DocSlot({
  title,
  need,
  file,
  onPick,
  onClear,
  dragOver,
  onDragOver,
  onDragLeave,
  onDrop,
  disabled,
  inputRef,
  onInputChange,
}) {
  if (!need) {
    return (
      <section className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
        <h4 className="text-sm font-semibold text-slate-800">{title}</h4>
        <p className="mt-2 text-xs text-slate-500">
          No upload needed for this document right now.
        </p>
      </section>
    );
  }

  return (
    <section
      className={[
        "rounded-xl border-2 border-dashed p-4 transition",
        dragOver
          ? "border-indigo-400 bg-indigo-50/30"
          : "border-slate-200 bg-white",
      ].join(" ")}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        disabled={disabled}
        onChange={onInputChange}
      />
      <div className="flex items-start justify-between gap-2">
        <h4 className="text-sm font-semibold text-slate-800">{title}</h4>
        <UploadCloud className="h-4 w-4 shrink-0 text-slate-400" />
      </div>
      <p className="mt-1 text-xs text-slate-500">
        PDF only, max 5 MB. Choose file here; upload starts only when you press
        the button below.
      </p>

      {file ? (
        <div className="mt-3 flex items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
          <div className="flex min-w-0 items-start gap-2">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-800">
                {file.name}
              </p>
              <p className="text-xs text-slate-500">{formatBytes(file.size)}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={onClear}
            className="shrink-0 text-xs font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
          >
            Remove
          </button>
        </div>
      ) : null}

      <button
        type="button"
        disabled={disabled}
        onClick={onPick}
        className="mt-3 w-full rounded-lg border border-slate-200 bg-white py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
      >
        {file ? `Change ${title} PDF` : `Choose ${title} PDF`}
      </button>
    </section>
  );
}

export default function KycDualUpload({ aadhaarDoc, panDoc, onUploadSuccess }) {
  const aadhaarInputRef = useRef(null);
  const panInputRef = useRef(null);

  const [aadhaarFile, setAadhaarFile] = useState(null);
  const [panFile, setPanFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragAadhaar, setDragAadhaar] = useState(false);
  const [dragPan, setDragPan] = useState(false);
  const [retrying, setRetrying] = useState({ aadhaar: false, pan: false });

  const needAadhaar = canPickNewFile(aadhaarDoc);
  const needPan = canPickNewFile(panDoc);

  const slotsNeeded = useMemo(() => {
    const s = [];
    if (needAadhaar) s.push("aadhaar");
    if (needPan) s.push("pan");
    return s;
  }, [needAadhaar, needPan]);

  const readyToUpload =
    (!needAadhaar || aadhaarFile) &&
    (!needPan || panFile) &&
    slotsNeeded.length > 0;

  const accent = useMemo(() => {
    const st = [aadhaarDoc?.status, panDoc?.status].filter(Boolean);
    if (st.includes("failed")) return "border-l-4 border-red-500";
    if (st.every((x) => x === "verified")) return "border-l-4 border-green-500";
    if (st.includes("processing"))
      return "border-l-4 border-blue-500 animate-pulse";
    return "";
  }, [aadhaarDoc, panDoc]);

  function setFileForType(type, file) {
    const err = validatePdf(file);
    if (err) {
      toast.error(err);
      return;
    }
    if (type === "aadhaar") setAadhaarFile(file);
    else setPanFile(file);
  }

  function onSlotInputChange(type, e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) setFileForType(type, f);
  }

  function bindDrop(type, setDrag) {
    return (e) => {
      e.preventDefault();
      setDrag(false);
      const f = e.dataTransfer?.files?.[0];
      if (f) setFileForType(type, f);
    };
  }

  async function uploadStaged() {
    if (!slotsNeeded.length) {
      toast.error("Nothing to upload right now");
      return;
    }
    if (!readyToUpload) {
      toast.error(
        slotsNeeded.length === 2
          ? "Please choose both Aadhaar and PAN PDFs."
          : "Please choose the PDF for the document that is still required.",
      );
      return;
    }

    setUploading(true);
    try {
      for (const type of slotsNeeded) {
        const file = type === "aadhaar" ? aadhaarFile : panFile;
        const formData = new FormData();
        formData.append("document", file);
        await api.post(
          `/api/documents/upload?type=${encodeURIComponent(type)}`,
          formData,
        );
      }
      toast.success("Upload complete. OCR processing has started.");
      setAadhaarFile(null);
      setPanFile(null);
      onUploadSuccess?.();
    } catch (e) {
      toast.error(e?.response?.data?.message || e?.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function retryOcr(type) {
    setRetrying((r) => ({ ...r, [type]: true }));
    try {
      await api.post(
        `/api/documents/retry-ocr?type=${encodeURIComponent(type)}`,
      );
      toast.success("OCR restarted");
      onUploadSuccess?.();
    } catch (err) {
      toast.error(
        err?.response?.data?.message || err?.message || "Retry failed",
      );
    } finally {
      setRetrying((r) => ({ ...r, [type]: false }));
    }
  }

  if (!slotsNeeded.length) {
    const busy = [aadhaarDoc, panDoc].some(
      (d) => d && (d.status === "processing" || d.status === "pending"),
    );

    if (busy) {
      const rows = [
        { label: "Aadhaar", doc: aadhaarDoc },
        { label: "PAN", doc: panDoc },
      ].filter((r) => r.doc);

      return (
        <div
          className={`rounded-xl border border-indigo-100 bg-gradient-to-b from-indigo-50/80 to-white p-6 shadow-sm ring-1 ring-indigo-100 ${accent}`}
        >
          <div className="flex flex-col items-center text-center sm:flex-row sm:items-start sm:text-left sm:gap-5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
              <Loader2 className="h-8 w-8 animate-spin" aria-hidden />
            </div>
            <div className="mt-4 min-w-0 flex-1 sm:mt-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                OCR in progress
              </p>
              <h3 className="mt-1 text-lg font-semibold text-slate-900">
                Processing your documents…
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Text is being read from your PDFs. This usually takes a short
                while — the page refreshes automatically; extracted data will
                appear in the status panel when each document is verified.
              </p>
            </div>
          </div>

          {rows.length ? (
            <ul className="mt-6 space-y-2 border-t border-indigo-100/80 pt-4">
              {rows.map(({ label, doc }) => {
                const st = doc?.status;
                const spinning =
                  st === "processing" || st === "pending" || st === undefined;
                return (
                  <li
                    key={label}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-white/90 px-3 py-2.5 text-sm"
                  >
                    <span className="font-medium text-slate-800">{label}</span>
                    <span className="flex items-center gap-2 text-slate-600">
                      {spinning ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-600" />
                      ) : null}
                      {doc?.status ? (
                        <StatusBadge status={doc.status} />
                      ) : (
                        <span className="text-xs text-slate-500">
                          Queued…
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : null}

          <p className="mt-4 text-center text-xs text-slate-500 sm:text-left">
            You can upload again after each file shows{" "}
            <strong>Verified</strong> or <strong>Failed</strong>.
          </p>
        </div>
      );
    }

    return (
      <div
        className={`rounded-xl border border-slate-100 bg-white p-6 text-sm text-slate-600 shadow-sm ${accent}`}
      >
        <h3 className="text-lg font-semibold text-slate-800">Aadhaar & PAN</h3>
        <p className="mt-2">
          Both documents are on file. Use Re-upload from the admin tools or wait
          until a document fails if you need new files.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border border-slate-100 bg-white p-6 shadow-sm ${accent}`}
    >
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-slate-800">
          Upload Aadhaar & PAN
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Pehle dono jagah apni PDFs chuno, phir neeche{" "}
          <strong>Upload &amp; start OCR</strong> dabao — tab processing chalegi
          aur data refresh hoga.
        </p>
      </div>

      {(aadhaarDoc?.status === "failed" && aadhaarDoc?.failureReason) ||
      (panDoc?.status === "failed" && panDoc?.failureReason) ? (
        <div className="mb-4 space-y-2">
          {aadhaarDoc?.status === "failed" && aadhaarDoc?.failureReason ? (
            <div className="rounded-lg border border-red-100 bg-red-50 p-3 text-xs text-red-800">
              <strong>Aadhaar:</strong> {aadhaarDoc.failureReason}
            </div>
          ) : null}
          {panDoc?.status === "failed" && panDoc?.failureReason ? (
            <div className="rounded-lg border border-red-100 bg-red-50 p-3 text-xs text-red-800">
              <strong>PAN:</strong> {panDoc.failureReason}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Aadhaar
            </span>
            {aadhaarDoc?.status ? (
              <StatusBadge status={aadhaarDoc.status} />
            ) : null}
          </div>
          <DocSlot
            title="Aadhaar"
            need={needAadhaar}
            file={aadhaarFile}
            disabled={uploading}
            dragOver={dragAadhaar}
            onDragOver={(e) => {
              e.preventDefault();
              if (!uploading && needAadhaar) setDragAadhaar(true);
            }}
            onDragLeave={() => setDragAadhaar(false)}
            onDrop={
              needAadhaar ? bindDrop("aadhaar", setDragAadhaar) : undefined
            }
            inputRef={aadhaarInputRef}
            onPick={() => aadhaarInputRef.current?.click()}
            onClear={() => setAadhaarFile(null)}
            onInputChange={(e) => onSlotInputChange("aadhaar", e)}
          />
          {aadhaarDoc?.status === "failed" && aadhaarDoc?.fileUrl ? (
            <button
              type="button"
              disabled={retrying.aadhaar}
              onClick={() => retryOcr("aadhaar")}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {retrying.aadhaar ? "Retrying…" : "Retry Aadhaar OCR"}
            </button>
          ) : null}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              PAN
            </span>
            {panDoc?.status ? <StatusBadge status={panDoc.status} /> : null}
          </div>
          <DocSlot
            title="PAN"
            need={needPan}
            file={panFile}
            disabled={uploading}
            dragOver={dragPan}
            onDragOver={(e) => {
              e.preventDefault();
              if (!uploading && needPan) setDragPan(true);
            }}
            onDragLeave={() => setDragPan(false)}
            onDrop={needPan ? bindDrop("pan", setDragPan) : undefined}
            inputRef={panInputRef}
            onPick={() => panInputRef.current?.click()}
            onClear={() => setPanFile(null)}
            onInputChange={(e) => onSlotInputChange("pan", e)}
          />
          {panDoc?.status === "failed" && panDoc?.fileUrl ? (
            <button
              type="button"
              disabled={retrying.pan}
              onClick={() => retryOcr("pan")}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {retrying.pan ? "Retrying…" : "Retry PAN OCR"}
            </button>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        disabled={uploading || !readyToUpload}
        onClick={() => void uploadStaged()}
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-55"
      >
        {uploading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Uploading &amp; starting OCR…
          </>
        ) : (
          <>
            <UploadCloud className="h-4 w-4" />
            {slotsNeeded.length === 2
              ? "Upload both & start OCR"
              : "Upload & start OCR"}
          </>
        )}
      </button>

      {!readyToUpload && !uploading ? (
        <p className="mt-2 text-center text-xs text-slate-500">
          {slotsNeeded.length === 2
            ? "Dono PDFs select karo — tab hi button active hoga."
            : "Jo document bacha hai uski PDF select karo."}
        </p>
      ) : null}
    </div>
  );
}
