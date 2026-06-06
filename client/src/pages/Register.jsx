import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Eye, EyeOff } from "lucide-react";

import api from "../api/axios";
import { registerUser } from "../firebase";

const schema = z
  .object({
    name: z.string().min(2, "Full name must be at least 2 characters"),
    email: z.string().email("Enter a valid email"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string().min(6, "Confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

function prettyFirebaseError(code) {
  if (!code) return "Registration failed. Please try again.";
  const map = {
    "auth/email-already-in-use": "This email is already registered.",
    "auth/invalid-email": "Invalid email address.",
    "auth/weak-password": "Password is too weak. Use at least 6 characters.",
  };
  return map[code] || "Registration failed. Please try again.";
}

export default function Register() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const submitLabel = useMemo(
    () => (isSubmitting ? "Creating account..." : "Register"),
    [isSubmitting]
  );

  async function onSubmit(values) {
    try {
      const cred = await registerUser(values.email, values.password);
      const user = cred.user;
      await api.post("/api/auth/sync", {
        name: values.name,
        email: values.email,
        uid: user.uid,
      });

      toast.success("Account created successfully!");
      navigate("/dashboard");
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        prettyFirebaseError(err?.code) ||
        "Registration failed.";
      toast.error(msg);
    }
  }

  return (
    <div className="auth-shell page-fade">
      <div className="auth-bg" aria-hidden="true" />
      <div className="auth-card">
        <h1 className="auth-title">Create account</h1>
        <p className="auth-subtitle">Create your account to start KYC verification.</p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="auth-label">Full name</label>
            <input
              type="text"
              className={`auth-input ${errors.name ? "auth-input-error" : ""}`}
              placeholder="Your name"
              {...register("name")}
            />
            {errors.name ? (
              <p className="auth-error">{errors.name.message}</p>
            ) : null}
          </div>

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
                autoComplete="new-password"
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

          <div>
            <label className="auth-label">Confirm password</label>
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                className={`auth-input pr-11 ${
                  errors.confirmPassword ? "auth-input-error" : ""
                }`}
                placeholder="••••••••"
                autoComplete="new-password"
                {...register("confirmPassword")}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-700 focus:outline-none focus:ring-4 focus:ring-slate-100"
                aria-label={
                  showConfirmPassword
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.confirmPassword ? (
              <p className="auth-error">{errors.confirmPassword.message}</p>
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

        <p className="mt-5 text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}

