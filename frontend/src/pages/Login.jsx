import { useState } from "react";
import {
  Eye,
  EyeOff,
  Lightbulb,
  Users,
  Code2,
} from "lucide-react";

import kietLogo from "../assets/logo.png";
import kietCampus from "../assets/campus.png";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { loginUser } from "../services/authService";
import { getDashboardPathByRole } from "../utils/roleRoutes";
import { Link } from "react-router-dom";

const BLUE = "#1463F3";

// Decorative background at the top
function TopDesign() {
  return (
    <svg
      className="absolute right-0 top-0 w-full pointer-events-none"
      viewBox="0 0 830 260"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="topBlue" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#CFE5FF" />
          <stop offset="100%" stopColor="#1E6BF5" />
        </linearGradient>
      </defs>

      <path d="M470 0 C600 30 760 90 830 235 L830 0 Z" fill="#CFE5FF" />

      <path d="M540 0 C650 30 780 80 830 200 L830 0 Z" fill="url(#topBlue)" />
    </svg>
  );
}

// Decorative blue shape at the bottom
function BottomDesign() {
  return (
    <svg
      className="absolute bottom-0 right-0 w-[28%] pointer-events-none"
      viewBox="0 0 230 130"
    >
      <path d="M230 20 C190 30 130 70 100 130 L230 130 Z" fill="#0A4FD8" />

      <path
        d="M230 0 C170 10 110 50 70 130 L100 130 C130 70 190 30 230 20 Z"
        fill="#8EC1FF"
      />
    </svg>
  );
}

// Laptop and paper-plane illustration
function ProjectIllustration() {
  return (
    <svg
      className="absolute right-[3%] top-[26%] hidden w-[27%] max-w-[230px] pointer-events-none xl:block"
      viewBox="0 0 230 230"
      fill="none"
    >
      <path
        d="M10 205 C5 140 40 90 105 55"
        stroke="#8DB8FF"
        strokeWidth="1.6"
        strokeDasharray="4 5"
      />

      <path d="M112 38 L168 8 L150 62 L132 48 Z" fill="white" />

      <g transform="rotate(-6 150 140)">
        <path d="M72 78 H188 V168 H72 Z" stroke="white" strokeWidth="3" />

        <path d="M48 178 H208 L196 192 H34 Z" stroke="white" strokeWidth="3" />

        <path
          d="M112 106 L94 123 L112 140 M148 106 L166 123 L148 140 M138 100 L122 146"
          stroke="white"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

// Track feature icon
function TrackIcon() {
  return (
    <svg viewBox="0 0 42 42" className="h-full w-auto" fill="none">
      <g stroke="#16A34A" strokeWidth="2.8">
        <rect x="3" y="26" width="7" height="12" rx="1" />
        <rect x="13" y="18" width="7" height="20" rx="1" />
        <rect x="23" y="22" width="7" height="16" rx="1" />
        <rect x="32" y="4" width="7" height="34" rx="1" />
      </g>
    </svg>
  );
}

// Reusable feature card
function FeatureCard({ icon, title, subtitle }) {
  return (
    <div className="flex h-[clamp(72px,10.5vh,118px)] w-[clamp(92px,9vw,138px)] flex-col items-center justify-center rounded-2xl bg-white/75 px-2 text-center shadow-lg ring-1 ring-white/80 backdrop-blur">
      <div className="mb-2 flex h-[clamp(24px,4vh,38px)] items-center">
        {icon}
      </div>

      <p className="text-[clamp(10px,1.55vh,14px)] font-semibold leading-tight text-[#0B1B5A]">
        {title}
      </p>

      <p className="text-[clamp(9px,1.4vh,12px)] leading-tight text-[#5B6478]">
        {subtitle}
      </p>
    </div>
  );
}

// Left side of the login page
function LeftPanel() {
  return (
    <div
      className="relative flex h-full flex-col overflow-hidden"
      style={{
        background:
          "linear-gradient(135deg, #FFFFFF 0%, #EAF3FF 45%, #CFE4FF 80%, #B5D5FF 100%)",
      }}
    >
      <TopDesign />
      <ProjectIllustration />

      <div className="relative z-10 pl-[8%] pr-[5%] pt-[2.4vh]">
        <img
          src={kietLogo}
          alt="KIET University"
          className="h-[clamp(60px,11.5vh,115px)] w-auto mix-blend-multiply"
        />

        <div className="mt-4 inline-flex items-center overflow-hidden rounded-full bg-[#DCEBFF]/80 shadow-sm ring-1 ring-white/70">
          <span className="flex h-10 w-12 items-center justify-center bg-[#3B8BFF] text-white">
            <Code2 className="h-5" />
          </span>

          <span className="px-4 text-sm font-bold text-[#0B1B5A]">
            Department of Computer Application
          </span>
        </div>

        <h1 className="mt-7 text-[clamp(26px,3vw,52px)] font-extrabold leading-none tracking-tight text-[#0B1B5A]">
          Project Allocation
          <span className="relative mt-1 block w-fit text-[#1463F3]">
            System
            <svg
              className="absolute -bottom-3 left-0 w-[85%]"
              viewBox="0 0 290 14"
              fill="none"
            >
              <path
                d="M3 10 C70 3 190 2 287 5"
                stroke={BLUE}
                strokeWidth="5"
                strokeLinecap="round"
              />
            </svg>
          </span>
        </h1>

        <p className="mt-8 max-w-[470px] text-[clamp(12px,1.05vw,16px)] leading-snug text-[#3A4561]">
          A unified platform for MCA students, faculty, and alumni to share,
          discover, and work on impactful project ideas.
        </p>

        <div className="mt-6 flex gap-[2vw]">
          <FeatureCard
            icon={
              <Lightbulb
                className="h-full w-auto"
                color="#2F7BFF"
                strokeWidth={1.8}
              />
            }
            title="Share Ideas"
            subtitle="(Alumni & Faculty)"
          />

          <FeatureCard
            icon={
              <Users
                className="h-full w-auto"
                color="#8B5CF6"
                strokeWidth={1.8}
              />
            }
            title="Select & Assign"
            subtitle="Projects"
          />

          <FeatureCard
            icon={<TrackIcon />}
            title="Track"
            subtitle="Allocations"
          />
        </div>
      </div>

      {/* Campus photograph */}
      <div className="relative z-0 mt-auto w-full">
        <img
          src={kietCampus}
          alt="KIET University campus"
          className="block max-h-[40vh] w-full object-cover object-top"
        />

        <BottomDesign />
      </div>
    </div>
  );
}

// Login input styles
const inputStyle =
  "h-[clamp(46px,7.2vh,66px)] w-full rounded-2xl border bg-white px-6 text-[clamp(14px,2.2vh,18px)] text-slate-800 outline-none transition focus:border-[#1463F3] focus:ring-4 focus:ring-blue-100";

// Main login page
function Login() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();

  const [error, setError] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);
      setError("");
      setErrorCode("");

      const response = await loginUser(identifier, password);
      login(response.user);

      if (response.requiresPasswordChange || response.user?.mustChangePassword) {
        navigate("/change-password");
        return;
      }

      const targetPath = getDashboardPathByRole(response.user?.role);
      if (targetPath) {
        navigate(targetPath);
      } else {
        setError("Invalid user role.");
      }
    } catch (error) {
      setErrorCode(error.response?.data?.code || "");
      setError(
        error.response?.data?.message || "Unable to login. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      className="grid min-h-screen grid-cols-1 lg:h-screen lg:grid-cols-[53%_47%] lg:overflow-hidden"
      style={{
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
      }}
    >
      {/* Left branding section */}
      <section className="hidden h-full lg:block">
        <LeftPanel />
      </section>

      {/* Right login section */}
      <section
        className="flex h-full items-center justify-center px-5 py-6 sm:px-8 lg:overflow-hidden"
        style={{
          background:
            "radial-gradient(1200px 600px at 50% 100%, #F6F8FE 0%, transparent 70%), #EEF2FB",
        }}
      >
        <div className="w-full max-w-[680px]">
          {/* Show logo on smaller screens */}
          <img
            src={kietLogo}
            alt="KIET University"
            className="mx-auto mb-6 h-24 w-auto mix-blend-multiply lg:hidden"
          />

          <div className="rounded-[30px] bg-white px-6 pb-8 pt-8 shadow-[0_20px_60px_rgba(40,70,140,0.10)] sm:px-10">
            <h2 className="text-center text-4xl font-extrabold tracking-tight text-[#0B1B5A]">
              Welcome Back
            </h2>

            <p className="mt-2 text-center text-lg font-medium text-[#667085]">
              Sign in
            </p>

            <form onSubmit={handleLogin} className="mt-8">
              {/* Email or College ID */}
              <label
                htmlFor="identifier"
                className="mb-2 block text-sm font-bold text-[#0B1B5A]"
              >
                Email / College ID
              </label>

              <input
                id="identifier"
                type="text"
                autoComplete="username"
                placeholder="Enter your college email or ID"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className={inputStyle}
                style={{ borderColor: "#DCE2EE" }}
                required
              />

              {/* Password */}
              <label
                htmlFor="password"
                className="mb-2 mt-6 block text-sm font-bold text-[#0B1B5A]"
              >
                Password
              </label>

              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputStyle} pr-14`}
                  style={{ borderColor: "#DCE2EE" }}
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-5 top-1/2 -translate-y-1/2 text-[#4B5567] hover:text-[#1463F3]"
                >
                  {showPassword ? <EyeOff size={22} /> : <Eye size={22} />}
                </button>
              </div>

              {/* Remember me and Forgot Password */}
              <div className="mt-6 flex items-center justify-between">
                <label className="flex cursor-pointer items-center gap-3 text-sm text-[#4B5567]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-5 w-5 cursor-pointer accent-[#1463F3]"
                  />
                  Remember me
                </label>

                <Link
                  to="/forgot-password"
                  className="text-sm font-medium text-blue-700 hover:underline"
                >
                  Forgot Password?
                </Link>
              </div>

              {/* Sign in */}

              <button
                className="mt-8 h-14 w-full rounded-2xl bg-[#0A4FD8] text-lg font-semibold text-white shadow-lg transition hover:brightness-110 active:scale-[0.99]"
                type="submit"
                disabled={loading}
              >
                {loading ? "Signing in..." : "Login"}
              </button>
              {error && (
                <div className="mt-3 text-sm text-red-600">
                  <p>{error}</p>
                  {errorCode === "TEMP_PASSWORD_EXPIRED" && (
                    <Link
                      to="/forgot-password?mode=activation"
                      className="mt-1 inline-block font-semibold text-blue-700 hover:underline"
                    >
                      Request fresh activation credentials
                    </Link>
                  )}
                </div>
              )}
            </form>
          </div>
        </div>
      </section>
    </main>
  );
}

export default Login;
