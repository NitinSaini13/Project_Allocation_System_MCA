import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import kietLogo from "../assets/logo.png";
import { useAuth } from "../context/AuthContext";
import { changePassword as changePasswordApi } from "../services/authService";
import formatStatusLabel from "../utils/formatLabel";
import { getDashboardPathByRole } from "../utils/roleRoutes";

const PASSWORD_RULES = [
  {
    id: "length",
    label: "8 to 72 characters long",
    test: (pw) => pw.length >= 8 && new TextEncoder().encode(pw).length <= 72,
  },
  {
    id: "upper",
    label: "At least one uppercase letter (A-Z)",
    test: (pw) => /[A-Z]/.test(pw),
  },
  {
    id: "lower",
    label: "At least one lowercase letter (a-z)",
    test: (pw) => /[a-z]/.test(pw),
  },
  {
    id: "digit",
    label: "At least one number (0-9)",
    test: (pw) => /[0-9]/.test(pw),
  },
  {
    id: "special",
    label: "At least one special character (@, #, $, %, !, etc.)",
    test: (pw) => /[^A-Za-z0-9]/.test(pw),
  },
];

function ChangePassword() {
  const { user, login, logout } = useAuth();
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const ruleResults = useMemo(
    () =>
      PASSWORD_RULES.map((rule) => ({
        ...rule,
        passed: rule.test(newPassword),
      })),
    [newPassword]
  );

  const allRulesPassed = ruleResults.every((rule) => rule.passed);
  const passwordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;

  const tempPasswordExpiresAt = user?.tempPasswordExpiresAt;
  const formattedExpiry = useMemo(() => {
    if (!tempPasswordExpiresAt) return null;
    const parsed = new Date(tempPasswordExpiresAt);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed.toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [tempPasswordExpiresAt]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!allRulesPassed) {
      setError("Please satisfy all password security requirements below.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password and confirmation password do not match.");
      return;
    }

    try {
      setSaving(true);
      const response = await changePasswordApi({
        newPassword,
        confirmPassword,
      });

      const activatedUser = response.user;
      login(activatedUser);

      const targetPath = getDashboardPathByRole(activatedUser?.role) || "/";
      navigate(targetPath, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to update password. Please check your input and try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logout();
    } catch {
      // Ignore logout error during redirect
    }
    navigate("/", { replace: true });
  };

  return (
    <main
      className="flex min-h-screen items-center justify-center bg-[#EEF2FB] px-4 py-8"
      style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      <div className="w-full max-w-lg rounded-3xl border border-[#DCE2EE] bg-white p-7 shadow-[0_20px_60px_rgba(11,27,90,0.08)] sm:p-9">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <img
            src={kietLogo}
            alt="KIET University"
            className="h-12 w-auto mix-blend-multiply"
          />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
            <KeyRound size={13} />
            Account Activation Required
          </span>
        </div>

        <div className="mt-6">
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1B5A]">
            Change Temporary Password
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Welcome, <span className="font-semibold text-slate-900">{user?.name}</span>.
            Before accessing your{" "}
            <span className="font-semibold text-slate-900">
              {formatStatusLabel(user?.role)}
            </span>{" "}
            dashboard, set a personal password to activate your account.
          </p>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-xs text-slate-600">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Signed in as{" "}
              <strong className="text-slate-900">{user?.email}</strong>
            </span>
            {formattedExpiry && (
              <span className="text-amber-700">
                Temp credentials expire: <strong>{formattedExpiry}</strong>
              </span>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label
              htmlFor="cp-new-password"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#0B1B5A]"
            >
              New Password
            </label>
            <div className="relative">
              <input
                id="cp-new-password"
                type={showNewPassword ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter a strong personal password"
                required
                minLength={8}
                maxLength={72}
                className="w-full rounded-xl border border-[#DCE2EE] bg-white px-4 py-3 pr-12 text-sm text-slate-900 outline-none transition focus:border-[#1463F3] focus:ring-4 focus:ring-blue-100"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#1463F3]"
              >
                {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="mb-2 text-xs font-semibold text-slate-700">
              Password Requirements
            </p>
            <ul className="space-y-1.5">
              {ruleResults.map((rule) => (
                <li
                  key={rule.id}
                  className={`flex items-center gap-2 text-xs ${
                    rule.passed ? "font-medium text-emerald-700" : "text-slate-500"
                  }`}
                >
                  {rule.passed ? (
                    <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
                  ) : (
                    <Circle size={14} className="shrink-0 text-slate-300" />
                  )}
                  <span>{rule.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <label
              htmlFor="cp-confirm-password"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#0B1B5A]"
            >
              Confirm New Password
            </label>
            <div className="relative">
              <input
                id="cp-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                required
                minLength={8}
                maxLength={72}
                className="w-full rounded-xl border border-[#DCE2EE] bg-white px-4 py-3 pr-12 text-sm text-slate-900 outline-none transition focus:border-[#1463F3] focus:ring-4 focus:ring-blue-100"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                }
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#1463F3]"
              >
                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {confirmPassword.length > 0 && (
              <p
                className={`mt-1.5 text-xs font-medium ${
                  passwordsMatch ? "text-emerald-700" : "text-red-600"
                }`}
              >
                {passwordsMatch ? "Passwords match." : "Passwords do not match."}
              </p>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving || !allRulesPassed || !passwordsMatch}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0A4FD8] text-sm font-semibold text-white shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShieldCheck size={17} />
            {saving ? "Activating Account..." : "Set Password & Activate Account"}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-center border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#1E3A8A]"
          >
            <LogOut size={14} />
            Sign out and return to Login
          </button>
        </div>
      </div>
    </main>
  );
}

export default ChangePassword;
