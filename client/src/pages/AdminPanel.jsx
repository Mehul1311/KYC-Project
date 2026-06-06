import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Users,
  FileCheck,
  FileWarning,
} from "lucide-react";

import api from "../api/axios";
import ExtractedDataCard from "../components/ExtractedDataCard";

function StatCard({ icon: Icon, label, value, tone }) {
  const toneCls =
    tone === "green"
      ? "border-green-100 bg-green-50 text-green-900"
      : tone === "amber"
        ? "border-amber-100 bg-amber-50 text-amber-900"
        : "border-slate-100 bg-slate-50 text-slate-900";

  return (
    <div className={`rounded-xl border p-4 shadow-sm ${toneCls}`}>
      <div className="flex items-center gap-2 text-sm font-medium opacity-90">
        <Icon className="h-4 w-4 shrink-0" />
        {label}
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function DocRow({ doc, onReprocessed }) {
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function removeDoc() {
    if (!doc?._id) return;
    const ok =
      typeof window !== "undefined"
        ? window.confirm(
            "Delete this upload and OCR data permanently? This removes the file from storage and cannot be undone."
          )
        : false;
    if (!ok) return;
    setDeleting(true);
    try {
      await api.delete(`/api/admin/documents/${doc._id}`);
      toast.success("Document deleted");
      onReprocessed?.();
    } catch (err) {
      const msg =
        err?.response?.data?.message || err?.message || "Could not delete document";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  }

  async function reprocess() {
    if (!doc?._id) return;
    setBusy(true);
    try {
      await api.post(`/api/admin/documents/${doc._id}/reprocess`);
      toast.success("OCR reprocessing started");
      onReprocessed?.();
    } catch (err) {
      const msg =
        err?.response?.data?.message || err?.message || "Could not start reprocess";
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  const status = doc?.status;

  const statusCls = useMemo(() => {
    if (status === "verified") return "bg-green-50 text-green-800 border-green-200";
    if (status === "failed") return "bg-red-50 text-red-800 border-red-200";
    if (status === "processing") return "bg-blue-50 text-blue-800 border-blue-200";
    return "bg-slate-50 text-slate-700 border-slate-200";
  }, [status]);

  return (
    <div className="rounded-lg border border-slate-100 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold capitalize text-slate-800">
            {doc?.type === "aadhaar" ? "Aadhaar" : doc?.type === "pan" ? "PAN" : doc?.type}
          </span>
          <span
            className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${statusCls}`}
          >
            {status || "unknown"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={deleting}
            onClick={() => removeDoc()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            {deleting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            Delete
          </button>
          {doc?.fileUrl && (status === "failed" || status === "verified") ? (
            <button
              type="button"
              disabled={busy || status === "processing"}
              onClick={reprocess}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Re-run OCR
            </button>
          ) : null}
        </div>
      </div>

      {status === "failed" && doc?.failureReason ? (
        <p className="mt-3 text-xs text-red-700 line-clamp-3" title={doc.failureReason}>
          {doc.failureReason}
        </p>
      ) : null}

      <div className="mt-4">
        <ExtractedDataCard document={doc} />
        {status === "verified" && (!doc?.extractedData || Object.keys(doc.extractedData).length === 0) ? (
          <p className="text-sm text-slate-500">
            Verified, but no fields were extracted (check PDF quality).
          </p>
        ) : null}
      </div>
    </div>
  );
}

export default function AdminPanel() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const pollingRef = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const anyProcessing = useMemo(
    () => users.some((u) => u.documents?.some((d) => d.status === "processing")),
    [users]
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, usersRes] = await Promise.all([
        api.get("/api/admin/stats"),
        api.get("/api/admin/users", {
          params: { page, search: debouncedSearch },
        }),
      ]);
      setStats(statsRes?.data?.data?.stats ?? null);
      setUsers(usersRes?.data?.data?.users ?? []);
      setTotalCount(usersRes?.data?.data?.totalCount ?? 0);
      setTotalPages(usersRes?.data?.data?.totalPages ?? 1);
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || "Could not load admin data";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
    if (!anyProcessing) return;
    pollingRef.current = setInterval(() => {
      refresh();
    }, 5000);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
      pollingRef.current = null;
    };
  }, [anyProcessing, refresh]);

  const s = stats || {};

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-slate-900">
            <Shield className="h-7 w-7 text-indigo-600" />
            Admin panel
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Users, document status, and OCR fields (all submissions).
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => refresh()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Refresh
        </button>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Users} label="Total users" value={s.totalUsers ?? "—"} />
        <StatCard icon={FileCheck} label="Documents" value={s.totalDocuments ?? "—"} />
        <StatCard icon={FileCheck} label="Verified" value={s.verifiedDocuments ?? "—"} tone="green" />
        <StatCard
          icon={FileWarning}
          label="Failed · in queue"
          value={`${s.failedDocuments ?? "—"} · ${s.pendingDocuments ?? "—"}`}
          tone="amber"
        />
      </div>

      <div className="mt-10 rounded-xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Users & documents</h2>
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              placeholder="Search by name, email, or phone…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none ring-indigo-500/30 focus:border-indigo-400 focus:ring-2"
            />
          </div>
        </div>

        {anyProcessing ? (
          <p className="mt-4 text-xs text-slate-500">
            OCR in progress… this list refreshes every 5 seconds.
          </p>
        ) : null}

        {loading ? (
          <div className="mt-10 flex justify-center py-16">
            <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
          </div>
        ) : users.length === 0 ? (
          <p className="mt-8 text-center text-sm text-slate-600">No users match your search.</p>
        ) : (
          <div className="mt-8 space-y-8">
            {users.map((u) => (
              <div
                key={u._id}
                className="rounded-xl border border-slate-100 bg-slate-50/50 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">{u.name}</div>
                    <div className="text-sm text-slate-600">
                      {u.email || u.phone || "—"}
                    </div>
                  </div>
                  <span className="text-xs text-slate-400">
                    {u.documents?.length ? `${u.documents.length} document(s)` : "No uploads yet"}
                  </span>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {!u.documents?.length ? (
                    <p className="text-sm text-slate-500 md:col-span-2">
                      No KYC uploads for this user.
                    </p>
                  ) : (
                    u.documents.map((doc) => (
                      <DocRow key={doc._id} doc={doc} onReprocessed={() => refresh()} />
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 ? (
          <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
            <p className="text-sm text-slate-600">
              Page {page} of {totalPages} · {totalCount} users
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-50 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
