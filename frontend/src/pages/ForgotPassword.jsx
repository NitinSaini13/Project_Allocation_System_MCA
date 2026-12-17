import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../services/authService";

function ForgotPassword() {
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = searchParams.get("mode") === "activation" ? "activation" : "reset";
  const isActivation = mode === "activation";

  const [identifier, setIdentifier] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const switchMode = (nextMode) => {
    setMessage("");
    setError("");
    setSearchParams(nextMode === "activation" ? { mode: "activation" } : {});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");
    setLoading(true);

    try {
      const endpoint = isActivation
        ? "/auth/request-activation-credentials"
        : "/auth/forgot-password";

      const response = await api.post(endpoint, {
        identifier: identifier.trim()
      });

      setMessage(
        response.data.message ||
          (isActivation
            ? "If an eligible account awaiting activation exists, fresh temporary credentials have been sent."
            : "If an eligible active account exists, password reset instructions have been sent.")
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to process your request. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#EEF2FB] px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-[#DCE2EE] bg-white p-8 shadow-lg">
        <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => switchMode("reset")}
            className={`rounded-lg py-2 transition ${
              !isActivation
                ? "bg-white text-[#0B1B5A] shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Forgot Password
          </button>
          <button
            type="button"
            onClick={() => switchMode("activation")}
            className={`rounded-lg py-2 transition ${
              isActivation
                ? "bg-white text-[#0B1B5A] shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Resend Activation
          </button>
        </div>

        <h1 className="text-2xl font-bold text-[#0B1B5A]">
          {isActivation ? "Request Activation Credentials" : "Forgot Password?"}
        </h1>

        <p className="mt-2 text-sm text-gray-500 leading-relaxed">
          {isActivation
            ? "Lost or expired temporary password? Enter your registered email or College ID to receive fresh temporary login credentials for first-time activation."
            : "Enter your registered email or College ID to receive password reset instructions (for activated accounts only)."}
        </p>

        <form onSubmit={handleSubmit} className="mt-7 space-y-5">
          <div>
            <label
              htmlFor="recovery-identifier"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Email or College ID
            </label>

            <input
              id="recovery-identifier"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Enter email or College ID"
              required
              className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-600"
            />
          </div>

          {message && (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
              {message}
            </p>
          )}

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#0A4FD8] py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {loading
              ? "Sending..."
              : isActivation
                ? "Send Fresh Credentials"
                : "Send Reset Link"}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-500">
          {isActivation ? (
            <>
              Already activated your account?{" "}
              <button
                type="button"
                onClick={() => switchMode("reset")}
                className="font-semibold text-blue-700 hover:underline"
              >
                Use Forgot Password
              </button>
            </>
          ) : (
            <>
              First time signing in with an expired or lost temporary password?{" "}
              <button
                type="button"
                onClick={() => switchMode("activation")}
                className="font-semibold text-blue-700 hover:underline"
              >
                Request fresh activation credentials
              </button>
            </>
          )}
        </p>

        <Link
          to="/"
          className="mt-5 block text-center text-sm font-medium text-blue-700 hover:underline"
        >
          Back to Login
        </Link>
      </div>
    </div>
  );
}

export default ForgotPassword;
