import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import toast from "react-hot-toast";

import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import KycDualUpload from "../components/KycDualUpload";
import ExtractedDataCard from "../components/ExtractedDataCard";

export default function Dashboard() {
  const { userProfile, isAdmin } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);

  const pollingRef = useRef(null);
  const lastStatusRef = useRef({ aadhaar: null, pan: null });

  const aadhaarDoc = useMemo(
    () => documents.find((d) => d.type === "aadhaar") || null,
    [documents],
  );
  const panDoc = useMemo(
    () => documents.find((d) => d.type === "pan") || null,
    [documents],
  );

  const anyProcessing = useMemo(
    () =>
      documents.some(
        (d) => d.status === "processing" || d.status === "pending",
      ),
    [documents],
  );

  const bothVerified = useMemo(
    () => aadhaarDoc?.status === "verified" && panDoc?.status === "verified",
    [aadhaarDoc, panDoc],
  );

  const stepText = useMemo(() => {
    if (!aadhaarDoc && !panDoc)
      return "Upload both PDFs in one step (Aadhaar first, then PAN).";
    if (!aadhaarDoc || !panDoc)
      return "Upload the remaining PDF using the same picker (order: Aadhaar, then PAN).";
    return "Documents submitted — check status on the right.";
  }, [aadhaarDoc, panDoc]);

  async function fetchMyDocuments({ silent = false } = {}) {
    if (!silent) setLoading(true);
    try {
      const res = await api.get("/api/documents/my-documents");
      const nextDocs = res?.data?.data?.documents ?? [];

      // Toast when a document transitions to verified (usually via polling)
      for (const doc of nextDocs) {
        if (!doc?.type) continue;
        const prev = lastStatusRef.current[doc.type];
        if (prev && prev !== "verified" && doc.status === "verified") {
          toast.success("Document verified successfully!");
        }
        lastStatusRef.current[doc.type] = doc.status;
      }

      setDocuments(nextDocs);
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    fetchMyDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }

    if (!anyProcessing) return;

    pollingRef.current = setInterval(() => {
      fetchMyDocuments({ silent: true });
    }, 5000);

    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
      pollingRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anyProcessing]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">
              Welcome back, {userProfile?.name || "there"}
            </h1>
            <p className="mt-1 text-sm text-slate-600">{stepText}</p>
          </div>

          {anyProcessing ? (
            <div className="text-sm font-medium text-indigo-800">
              OCR running — auto-refresh every 5s
            </div>
          ) : null}
        </div>

        {bothVerified ? (
          <div className="mt-2 inline-flex items-center gap-2 rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
            <CheckCircle2 className="h-5 w-5" />
            KYC Verification Complete ✓
          </div>
        ) : null}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">
            Upload documents
          </h2>
          <div className="mt-4">
            <KycDualUpload
              aadhaarDoc={aadhaarDoc}
              panDoc={panDoc}
              onUploadSuccess={() => fetchMyDocuments({ silent: true })}
            />
          </div>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-slate-800">
            {isAdmin ? "Status & extracted data" : "Status"}
          </h2>

          {loading ? (
            <div className="mt-4 rounded-xl border border-slate-100 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600" />
                <div className="text-sm text-slate-600">
                  Loading your documents…
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-6">
              {anyProcessing ? (
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-4 text-sm text-slate-700 shadow-sm">
                  OCR processing… data will appear here after verification.
                </div>
              ) : null}

              {isAdmin ? (
                <>
                  <ExtractedDataCard document={aadhaarDoc} />
                  <ExtractedDataCard document={panDoc} />
                </>
              ) : (
                <div className="rounded-xl border border-slate-100 bg-white p-6 text-sm text-slate-600 shadow-sm">
                  {anyProcessing
                    ? "Extracted fields appear below for admins only; you will see verification status on the left."
                    : "Extracted details from your documents are visible only to admins."}
                </div>
              )}

              {!aadhaarDoc && !panDoc ? (
                <div className="rounded-xl border border-slate-100 bg-white p-6 text-sm text-slate-600 shadow-sm">
                  Use the upload card on the left: pick your Aadhaar PDF first
                  and your PAN PDF second, then upload both in one go.
                </div>
              ) : null}

              {!isAdmin &&
              ((aadhaarDoc && aadhaarDoc.status !== "verified") ||
                (panDoc && panDoc.status !== "verified")) ? (
                <div className="rounded-xl border border-slate-100 bg-white p-6 text-sm text-slate-600 shadow-sm">
                  Verified documents will show extracted details here.
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
