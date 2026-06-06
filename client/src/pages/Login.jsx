import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Eye, EyeOff } from "lucide-react";

import api from "../api/axios";
import {
  auth,
  loginUser,
  loginWithGoogle,
  createPhoneRecaptcha,
  sendPhoneSignInCode,
} from "../firebase";
import { useAuth } from "../context/AuthContext";

const emailSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

function prettyFirebaseError(code) {
  if (!code) return "Login failed. Please try again.";
  const map = {
    "auth/invalid-credential": "Incorrect email or password.",
    "auth/user-not-found": "No account found for this email.",
    "auth/wrong-password": "Incorrect password.",
    "auth/too-many-requests":
      "Too many attempts. Please wait a bit and try again.",
    "auth/invalid-email": "Invalid email address.",
    "auth/invalid-phone-number": "Invalid phone number.",
    "auth/missing-phone-number": "Enter your phone number.",
    "auth/invalid-verification-code": "Invalid or expired OTP. Try again.",
    "auth/code-expired": "OTP expired. Request a new code.",
    "auth/captcha-check-failed":
      "reCAPTCHA check failed. Refresh and try again.",
  };
  return map[code] || "Login failed. Please try again.";
}

function toE164(raw) {
  const s = String(raw || "")
    .trim()
    .replace(/[\s-]/g, "");
  if (!s) throw new Error("Enter your phone number");
  if (s.startsWith("+")) return s;
  if (/^\d{10}$/.test(s)) return `+91${s}`;
  throw new Error(
    "Include country code (e.g. +919876543210) or enter 10 digits for India.",
  );
}

export default function Login() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const [googleLoading, setGoogleLoading] = useState(false);

  const [loginMode, setLoginMode] = useState("email");
  const [showPassword, setShowPassword] = useState(false);

  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [phoneStep, setPhoneStep] = useState("enter");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState(null);
  const verifierRef = useRef(null);

  function clearVerifier() {
    try {
      verifierRef.current?.clear();
    } catch (_) {
      /** ignore */
    }
    verifierRef.current = null;
  }

  useEffect(() => () => clearVerifier(), []);

  useEffect(() => {
    if (loginMode === "email") {
      setPhoneStep("enter");
      setConfirmationResult(null);
      setOtp("");
      clearVerifier();
    }
  }, [loginMode]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: "", password: "" },
  });

  const submitLabel = useMemo(
    () => (isSubmitting ? "Signing in..." : "Login"),
    [isSubmitting],
  );

  async function syncBackendUser() {
    const user = auth.currentUser;
    if (!user) return;
    try {
      await api.post(
        "/api/auth/sync",
        {
          name: user.displayName || user.email || user.phoneNumber || "User",
          email: user.email || undefined,
          phone: user.phoneNumber || undefined,
          uid: user.uid,
        },
        { skipAuthLogout: true },
      );
    } catch (_) {
      // best-effort; do not block login redirect
    }
  }

  async function onSubmitEmail(values) {
    try {
      await loginUser(values.email, values.password);
      await syncBackendUser();
      const label =
        auth.currentUser?.email || auth.currentUser?.phoneNumber || "there";
      toast.success(`Welcome back, ${label}!`);
      navigate("/dashboard");
    } catch (err) {
      toast.error(prettyFirebaseError(err?.code));
    }
  }

  async function onGoogle() {
    try {
      setGoogleLoading(true);
      await loginWithGoogle();
      await syncBackendUser();
      navigate("/dashboard");
    } catch (err) {
      toast.error(prettyFirebaseError(err?.code) || "Google sign-in failed.");
    } finally {
      setGoogleLoading(false);
    }
  }

  async function onSendOtp() {
    setSendingOtp(true);
    clearVerifier();
    try {
      const e164 = toE164(phone);
      const v = createPhoneRecaptcha("sign-in-recaptcha");
      verifierRef.current = v;
      const confirmation = await sendPhoneSignInCode(e164, v);
      setConfirmationResult(confirmation);
      setPhoneStep("otp");
      toast.success("OTP sent. Check your SMS.");
    } catch (err) {
      clearVerifier();
      const msg =
        err?.code &&
        prettyFirebaseError(err.code) !== "Login failed. Please try again."
          ? prettyFirebaseError(err.code)
          : err?.message || "Could not send OTP.";
      toast.error(msg);
    } finally {
      setSendingOtp(false);
    }
  }

  async function onVerifyOtp() {
    if (!confirmationResult) return;
    setVerifyingOtp(true);
    try {
      await confirmationResult.confirm(otp.trim());
      await syncBackendUser();
      clearVerifier();
      const label = auth.currentUser?.phoneNumber || "there";
      toast.success(`Welcome back, ${label}!`);
      navigate("/dashboard");
    } catch (err) {
      toast.error(prettyFirebaseError(err?.code));
    } finally {
      setVerifyingOtp(false);
    }
  }

  return (
    <div className="auth-shell page-fade">
      <div className="auth-bg" aria-hidden="true" />
      <div className="auth-card">
        <h1 className="auth-title">Welcome back</h1>
        <p className="auth-subtitle">
          Sign in with email and password, phone OTP, or Google.
        </p>

        <div className="auth-seg">
          <button
            type="button"
            onClick={() => setLoginMode("email")}
            className={`auth-seg-btn ${
              loginMode === "email"
                ? "auth-seg-btn-active"
                : "auth-seg-btn-inactive"
            }`}
          >
            Email
          </button>
          <button
            type="button"
            onClick={() => setLoginMode("phone")}
            className={`auth-seg-btn ${
              loginMode === "phone"
                ? "auth-seg-btn-active"
                : "auth-seg-btn-inactive"
            }`}
          >
            Phone
          </button>
        </div>

        {loginMode === "email" ? (
          <form
            onSubmit={handleSubmit(onSubmitEmail)}
            className="mt-6 space-y-4"
          >
            <div>
              <label className="auth-label">Email</label>
              <input
                type="email"
                className={`auth-input ${errors.email ? "auth-input-error" : ""}`}
                placeholder="you@example.com"
                {...register("email")}
              />
              {errors.email ? (
                <p className="auth-error">{errors.email.message}</p>
              ) : null}
            </div>

            <div>
              <label className="auth-label">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  className={`auth-input pr-11 ${
                    errors.password ? "auth-input-error" : ""
                  }`}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-700 focus:outline-none focus:ring-4 focus:ring-slate-100"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.password ? (
                <p className="auth-error">{errors.password.message}</p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="auth-primary-btn"
            >
              {isSubmitting ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  {submitLabel}
                </span>
              ) : (
                submitLabel
              )}
            </button>
          </form>
        ) : (
          <div className="relative mt-6 space-y-4">
            <div
              id="sign-in-recaptcha"
              className="pointer-events-none absolute left-0 top-0 h-px w-px overflow-hidden opacity-0"
              aria-hidden="true"
            />

            {phoneStep === "enter" ? (
              <>
                <div>
                  <label className="auth-label">Phone number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="auth-input"
                    placeholder="+91XXXXXXXXXX"
                    autoComplete="tel"
                  />
                  <p className="auth-help">
                    Use E.164 with country code, or 10 digits for India (+91
                    added automatically).
                  </p>
                </div>
                <button
                  type="button"
                  disabled={sendingOtp || !phone.trim()}
                  onClick={onSendOtp}
                  className="auth-primary-btn"
                >
                  {sendingOtp ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Sending OTP…
                    </span>
                  ) : (
                    "Send OTP"
                  )}
                </button>
              </>
            ) : (
              <>
                <div>
                  <label className="auth-label">Enter OTP</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={otp}
                    onChange={(e) =>
                      setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))
                    }
                    className="auth-input tracking-[0.28em]"
                    placeholder="6-digit code"
                    autoComplete="one-time-code"
                  />
                </div>
                <button
                  type="button"
                  disabled={verifyingOtp || otp.trim().length < 4}
                  onClick={onVerifyOtp}
                  className="auth-primary-btn"
                >
                  {verifyingOtp ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Verifying…
                    </span>
                  ) : (
                    "Verify & sign in"
                  )}
                </button>
                <button
                  type="button"
                  className="w-full text-center text-sm font-semibold text-indigo-600 hover:text-indigo-700"
                  onClick={() => {
                    setPhoneStep("enter");
                    setConfirmationResult(null);
                    setOtp("");
                    clearVerifier();
                  }}
                >
                  Use a different number
                </button>
              </>
            )}
          </div>
        )}

        <div className="relative py-2">
          <div className="h-px bg-slate-100" />
          <div className="absolute inset-x-0 -top-2 flex justify-center">
            <span className="bg-white px-2 text-xs text-slate-500">or</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onGoogle}
          disabled={googleLoading || isSubmitting || sendingOtp || verifyingOtp}
          className="auth-secondary-btn"
        >
          {googleLoading ? (
            <span className="inline-flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" />
              Continuing...
            </span>
          ) : (
            "Continue with Google"
          )}
        </button>

        <p className="mt-5 text-center text-sm text-slate-600">
          Don&apos;t have an account?{" "}
          <Link
            to="/register"
            className="font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}
