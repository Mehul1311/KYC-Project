import { Link } from "react-router-dom";
import {
  Lock,
  Sparkles,
  Zap,
  UserPlus,
  Upload,
  ShieldCheck,
} from "lucide-react";

export default function Landing() {
  return (
    <div className="bg-gradient-to-b from-slate-50 to-indigo-50">
      <div className="mx-auto max-w-6xl px-4">
        {/* Hero */}
        <section className="py-14">
          <div className="rounded-2xl border border-slate-100 bg-white/70 p-8 shadow-sm backdrop-blur">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Verify Your Identity in Minutes
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
              Securely upload your Aadhaar and PAN documents. Our AI-powered OCR
              extracts and verifies your details instantly.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Get Started
              </Link>
              <Link
                to="/login"
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Sign In
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
                <Lock className="h-4 w-4 text-slate-500" />
                Secure
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
                <Sparkles className="h-4 w-4 text-slate-500" />
                AI-Powered
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
                <Zap className="h-4 w-4 text-slate-500" />
                Instant Verification
              </span>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="pb-14">
          <h2 className="text-lg font-semibold text-slate-800">How it works</h2>
          <div className="relative mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* dashed connector (desktop) */}
            <div className="pointer-events-none absolute left-0 right-0 top-7 hidden md:block">
              <div className="mx-auto h-px max-w-5xl border-t border-dashed border-slate-200" />
            </div>

            {[
              {
                n: 1,
                Icon: UserPlus,
                title: "Create Account",
                desc: "Sign up securely with Firebase Authentication.",
              },
              {
                n: 2,
                Icon: Upload,
                title: "Upload Documents",
                desc: "Upload Aadhaar and PAN PDFs (max 5MB).",
              },
              {
                n: 3,
                Icon: ShieldCheck,
                title: "Get Verified",
                desc: "OCR extracts details and updates your status.",
              },
            ].map(({ n, Icon, title, desc }) => (
              <div
                key={title}
                className="relative rounded-xl border border-slate-100 bg-white p-6 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-indigo-600 text-sm font-semibold text-white">
                    {n}
                  </div>
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-50 text-slate-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900">
                      {title}
                    </div>
                    <div className="mt-1 text-sm text-slate-600">{desc}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section className="pb-10">
          <h2 className="text-lg font-semibold text-slate-800">Features</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                Icon: Sparkles,
                title: "AI-Powered OCR",
                desc: "Extracts data from any PDF automatically.",
              },
              {
                Icon: Lock,
                title: "Bank-Grade Security",
                desc: "Firebase Authentication + Cloudinary encryption.",
              },
              {
                Icon: Zap,
                title: "Instant Processing",
                desc: "Results in seconds after upload.",
              },
            ].map(({ Icon, title, desc }) => (
              <div
                key={title}
                className="rounded-xl border border-slate-100 bg-white p-6 shadow-sm"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-50 text-slate-700">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="mt-3 text-sm font-semibold text-slate-900">
                  {title}
                </div>
                <div className="mt-1 text-sm text-slate-600">{desc}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-slate-100 py-8">
          <div className="text-sm text-slate-600">
            © 2024 KYC Verify. Built for secure identity verification.
          </div>
        </footer>
      </div>
    </div>
  );
}

