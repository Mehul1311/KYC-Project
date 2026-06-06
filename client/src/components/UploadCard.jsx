import { useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Loader2, UploadCloud } from "lucide-react";

import api from "../api/axios";

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return "";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(2)} MB`;
  const kb = bytes / 1024;
  return `${kb.toFixed(0)} KB`;
}

function isStaleGraphicsMagickFailure(reason) {
  return /GraphicsMagick|ImageMagick/i.test(String(reason || ""));
}

function StatusBadge({ status }) {
  if (!status) return null;
  const map = {
    pending: { label: "Pending", cls: "bg-yellow-50 text-yellow-700 border-yellow-200" },
    processing: { label: "Processing...", cls: "bg-blue-50 text-blue-700 border-blue-200" },
    verified: { label: "Verified", cls: "bg-green-50 text-green-700 border-green-200" },
    failed: { label: "Failed", cls: "bg-red-50 text-red-700 border-red-200" },
  };
  const item = map[status] || { label: status, cls: "bg-slate-50 text-slate-700 border-slate-200" };

  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${item.cls}`}>
      {status === "processing" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
      {item.label}
    </span>
  );
}

export default function UploadCard({
  type,
  label,
  icon: Icon,
  existingDocument,
  onUploadSuccess,
}) {
  const inputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);

  const status = existingDocument?.status || null;
  const canReupload = status === "failed" || status === "verified";

  const containerAccent = useMemo(() => {
    if (status === "verified") return "border-l-4 border-green-500";
    if (status === "failed") return "border-l-4 border-red-500";
    if (status === "processing") return "border-l-4 border-blue-500 animate-pulse";
    return "";
  }, [status]);

  function openFilePicker() {
    inputRef.current?.click();
  }

  function validateAndSetFile(file) {
    if (!file) return;
    const isPdf =
      file.type === "application/pdf" ||
      /\.pdf$/i.test(String(file.name || ""));
    if (!isPdf) {
      toast.error("Only PDF files are allowed");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File must be <= 5MB");
      return;
    }
    setSelectedFile(file);
  }

  function onInputChange(e) {
    const file = e.target.files?.[0];
    validateAndSetFile(file);
  }

  function onDrop(e) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    validateAndSetFile(file);
  }

  async function retryOcr() {
    setRetrying(true);
    try {
      await api.post(`/api/documents/retry-ocr?type=${encodeURIComponent(type)}`);
      toast.success("OCR started again using the current engine");
      onUploadSuccess?.();
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Could not retry OCR. Try Re-upload.";
      toast.error(msg);
    } finally {
      setRetrying(false);
    }
  }

  async function uploadNow() {
    if (!selectedFile) return;
    setUploading(true);
    setProgress(0);
    try {
      const formData = new FormData();
      formData.append("document", selectedFile);

      await api.post(`/api/documents/upload?type=${type}`, formData, {
        onUploadProgress: (evt) => {
          const total = evt.total || 0;
          const loaded = evt.loaded || 0;
          if (total > 0) setProgress(Math.round((loaded / total) * 100));
        },
      });

      toast.success("Document uploaded. Processing started...");
      setSelectedFile(null);
      setProgress(0);
      if (inputRef.current) inputRef.current.value = "";
      onUploadSuccess?.();
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Upload failed. Please try again.";
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className={`rounded-xl border border-slate-100 bg-white p-6 shadow-sm ${containerAccent}`}>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={onInputChange}
      />

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-50 text-slate-700">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-800">{label}</h3>
            <p className="text-sm text-slate-500">PDF only · max 5MB</p>
          </div>
        </div>
        <StatusBadge status={status} />
      </div>

      {existingDocument ? (
        <div className="mt-4 space-y-3">
          {status === "failed" && existingDocument?.failureReason ? (
            <div className="rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-700">
              {isStaleGraphicsMagickFailure(existingDocument.failureReason) ? (
                <p>
                  This error is from an old server build that needed GraphicsMagick. Your file is
                  still on the server — tap <strong>Retry OCR</strong> to process it with the
                  current engine.
                </p>
              ) : (
                <p className="whitespace-pre-wrap">{existingDocument.failureReason}</p>
              )}
            </div>
          ) : null}

          {canReupload ? (
            <div className="flex flex-wrap gap-2">
              {status === "failed" && existingDocument?.fileUrl ? (
                <button
                  type="button"
                  disabled={retrying}
                  onClick={retryOcr}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {retrying ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Retrying…
                    </span>
                  ) : (
                    "Retry OCR"
                  )}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  openFilePicker();
                }}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Re-upload
              </button>
            </div>
          ) : (
            <p className="text-sm text-slate-600">
              {status === "processing"
                ? "We’re extracting details from your PDF. This may take a moment."
                : "Your document is saved."}
            </p>
          )}

          {selectedFile ? (
            <div className="mt-4 space-y-3">
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm text-slate-700">
                <div className="flex items-center justify-between gap-3">
                  <div className="truncate">
                    <span className="font-medium">{selectedFile.name}</span>{" "}
                    <span className="text-slate-500">({formatBytes(selectedFile.size)})</span>
                  </div>
                  <button
                    type="button"
                    className="text-sm font-medium text-slate-600 hover:text-slate-900"
                    onClick={() => setSelectedFile(null)}
                  >
                    Remove
                  </button>
                </div>
                {uploading ? (
                  <div className="mt-3">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-2 rounded-full bg-indigo-600 transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <div className="mt-1 text-xs text-slate-500">{progress}%</div>
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                disabled={uploading}
                onClick={uploadNow}
                className="inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {uploading ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Uploading...
                  </span>
                ) : (
                  "Upload new PDF"
                )}
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-5">
          <div
            role="button"
            tabIndex={0}
            onClick={openFilePicker}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " " ? openFilePicker() : null)}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={[
              "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed bg-white px-4 py-8 text-center transition",
              dragOver ? "border-indigo-400" : "border-slate-200 hover:border-indigo-400",
            ].join(" ")}
          >
            <UploadCloud className="h-6 w-6 text-slate-500" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              Click to upload or drag and drop
            </p>
            <p className="mt-1 text-xs text-slate-500">PDF only, max 5MB</p>
          </div>

          {selectedFile ? (
            <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm text-slate-700">
              <div className="flex items-center justify-between gap-3">
                <div className="truncate">
                  <span className="font-medium">{selectedFile.name}</span>{" "}
                  <span className="text-slate-500">({formatBytes(selectedFile.size)})</span>
                </div>
                <button
                  type="button"
                  className="text-sm font-medium text-slate-600 hover:text-slate-900"
                  onClick={() => setSelectedFile(null)}
                >
                  Remove
                </button>
              </div>

              {uploading ? (
                <div className="mt-3">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-2 rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="mt-1 text-xs text-slate-500">{progress}%</div>
                </div>
              ) : null}
            </div>
          ) : null}

          <button
            type="button"
            disabled={!selectedFile || uploading}
            onClick={uploadNow}
            className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {uploading ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading...
              </span>
            ) : (
              "Upload"
            )}
          </button>
        </div>
      )}
    </div>
  );
}

