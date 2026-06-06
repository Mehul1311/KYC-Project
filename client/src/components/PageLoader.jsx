export default function PageLoader() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 px-4">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
      <div className="text-sm font-medium text-slate-700">Loading...</div>
    </div>
  );
}

