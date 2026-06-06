import { useMemo, useState } from "react";
import { Calendar, Hash, MapPin, User } from "lucide-react";

function Value({ value }) {
  if (value == null || String(value).trim() === "") {
    return <span className="italic text-slate-400">Could not extract</span>;
  }
  return <span className="text-slate-900">{String(value)}</span>;
}

function Row({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <Icon className="h-4 w-4 text-slate-500" />
        {label}
      </div>
      <div className="text-sm text-right">
        <Value value={value} />
      </div>
    </div>
  );
}

function maskAadhaar(aadhaar, showFull) {
  if (!aadhaar) return null;
  const digits = String(aadhaar).replace(/\D/g, "");
  if (digits.length !== 12) return aadhaar;
  const formatted = `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8, 12)}`;
  if (showFull) return formatted;
  return `XXXX XXXX ${digits.slice(8, 12)}`;
}

export default function ExtractedDataCard({ document }) {
  const [showFullAadhaar, setShowFullAadhaar] = useState(false);

  const status = document?.status;
  const extracted = document?.extractedData || null;
  const type = document?.type;

  const hasData = useMemo(() => extracted && Object.keys(extracted).length > 0, [extracted]);

  if (!document || status !== "verified" || !hasData) return null;

  if (type === "aadhaar") {
    const aadhaarNumber = extracted?.aadhaarNumber ?? null;
    const dob = extracted?.dob ?? null;
    const address = extracted?.address ?? {};

    return (
      <div className="rounded-xl border border-slate-100 bg-white p-6 shadow-sm border-l-4 border-green-500">
        <h3 className="text-lg font-semibold text-slate-800">Aadhaar extracted data</h3>
        <div className="mt-4 divide-y divide-slate-100">
          <div className="flex items-center justify-between gap-3 py-2">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <Hash className="h-4 w-4 text-slate-500" />
              Aadhaar Number
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Value value={maskAadhaar(aadhaarNumber, showFullAadhaar)} />
              {aadhaarNumber ? (
                <button
                  type="button"
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  onClick={() => setShowFullAadhaar((s) => !s)}
                >
                  {showFullAadhaar ? "Hide" : "Show"}
                </button>
              ) : null}
            </div>
          </div>
          <Row icon={Calendar} label="Date of Birth" value={dob} />
          <Row icon={MapPin} label="City" value={address?.city ?? null} />
          <Row icon={MapPin} label="State" value={address?.state ?? null} />
          <Row icon={MapPin} label="Pincode" value={address?.pincode ?? null} />
        </div>
      </div>
    );
  }

  if (type === "pan") {
    const panNumber = extracted?.panNumber ?? null;
    const fullName = extracted?.fullName ?? null;
    const dob = extracted?.dob ?? null;

    return (
      <div className="rounded-xl border border-slate-100 bg-white p-6 shadow-sm border-l-4 border-green-500">
        <h3 className="text-lg font-semibold text-slate-800">PAN extracted data</h3>
        <div className="mt-4 divide-y divide-slate-100">
          <Row icon={Hash} label="PAN Number" value={panNumber} />
          <Row icon={User} label="Full Name" value={fullName} />
          <Row icon={Calendar} label="Date of Birth" value={dob} />
        </div>
      </div>
    );
  }

  return null;
}

