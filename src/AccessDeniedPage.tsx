import { useTheme } from "./theme";

interface AccessDeniedPageProps {
  navigate: (path: string) => void;
  attemptedPath: string;
  currentRole?: string | null;
  requiredRole?: string;
}

export default function AccessDeniedPage({
  navigate,
  attemptedPath,
  currentRole,
  requiredRole,
}: AccessDeniedPageProps) {
  const { isDark } = useTheme();

  const handleAuthorizedDashboard = () => {
    if (currentRole && ["student", "industry", "college"].includes(currentRole)) {
      navigate(`/${currentRole}/dashboard`);
    } else {
      navigate("/login");
    }
  };

  const getRoleDisplayName = (r?: string | null) => {
    if (!r) return "Unauthenticated Guest";
    if (r === "student") return "Student";
    if (r === "industry") return "Industry Recruiter";
    if (r === "college") return "College Administrator";
    return r;
  };

  return (
    <div
      className={`min-h-screen flex items-center justify-center p-6 ${
        isDark ? "bg-[#0a0f1d] text-white" : "bg-[#fef2f2]/40 text-slate-900"
      }`}
      style={{
        fontFamily: "'Outfit', 'Inter', system-ui, -apple-system, sans-serif",
      }}
    >
      <div className="max-w-xl w-full text-center relative z-10">
        {/* Ambient Red Glow Backdrop */}
        <div
          className="absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full pointer-events-none opacity-25 blur-3xl"
          style={{
            background: "radial-gradient(circle, #ef4444 0%, #b91c1c 100%)",
          }}
        />

        {/* Security Shield Icon */}
        <div className="w-16 h-16 mx-auto mb-6 rounded-2xl flex items-center justify-center border shadow-xl bg-red-500/10 border-red-500/30 text-red-500">
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
        </div>

        {/* 403 Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold tracking-wider uppercase mb-4 border border-rose-500/30 bg-rose-500/10 text-rose-500">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
          403 · Access Denied &amp; Route Blocked
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-3">
          Restricted Security Boundary
        </h1>

        <p
          className="text-sm sm:text-base mb-6 leading-relaxed max-w-md mx-auto"
          style={{ color: isDark ? "#cbd5e1" : "#475569" }}
        >
          You do not have permission to view or execute actions in this section of SkillImprove.
        </p>

        {/* Context Audit Box */}
        <div
          className="rounded-xl p-4 mb-8 text-left text-xs space-y-2 border"
          style={{
            background: isDark ? "rgba(15, 23, 42, 0.6)" : "#ffffff",
            borderColor: isDark ? "rgba(239, 68, 68, 0.25)" : "rgba(239, 68, 68, 0.2)",
            boxShadow: isDark ? "none" : "0 4px 15px -2px rgba(239, 68, 68, 0.05)",
          }}
        >
          <div className="flex justify-between items-center py-1 border-b border-white/5">
            <span className="opacity-70">Target Route:</span>
            <code className="px-2 py-0.5 rounded bg-black/20 text-rose-400 font-mono">
              {attemptedPath}
            </code>
          </div>
          <div className="flex justify-between items-center py-1 border-b border-white/5">
            <span className="opacity-70">Current Session Role:</span>
            <span className="font-semibold text-amber-400">
              {getRoleDisplayName(currentRole)}
            </span>
          </div>
          {requiredRole && (
            <div className="flex justify-between items-center py-1">
              <span className="opacity-70">Required Privilege:</span>
              <span className="font-semibold text-emerald-400">
                {getRoleDisplayName(requiredRole)}
              </span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleAuthorizedDashboard}
            className="w-full sm:w-auto px-6 py-3 rounded-xl font-semibold text-sm transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 shadow-lg"
            style={{
              background: "linear-gradient(135deg, #059669 0%, #10b981 100%)",
              color: "#ffffff",
              boxShadow: "0 10px 25px -5px rgba(16, 185, 129, 0.35)",
            }}
          >
            <span>Return to Authorized Dashboard</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => navigate("/login")}
            className="w-full sm:w-auto px-6 py-3 rounded-xl font-semibold text-sm transition-all duration-200 cursor-pointer border"
            style={{
              background: isDark ? "rgba(255, 255, 255, 0.05)" : "#ffffff",
              borderColor: isDark ? "rgba(255, 255, 255, 0.15)" : "#e2e8f0",
              color: isDark ? "#e2e8f0" : "#334155",
            }}
          >
            Switch Account
          </button>
        </div>

        {/* Security Audit Badge */}
        <div
          className="mt-12 text-xs opacity-60 flex items-center justify-center gap-2"
          style={{ color: isDark ? "#94a3b8" : "#64748b" }}
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          <span>Role-Based Access Control (RBAC) Enforcement Active</span>
        </div>
      </div>
    </div>
  );
}
