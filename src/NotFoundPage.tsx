import { useTheme } from "./theme";

interface NotFoundPageProps {
  navigate: (path: string) => void;
  currentRole?: string | null;
}

export default function NotFoundPage({ navigate, currentRole }: NotFoundPageProps) {
  const { isDark } = useTheme();

  const handleDashboardRedirect = () => {
    if (currentRole && ["student", "industry", "college"].includes(currentRole)) {
      navigate(`/${currentRole}/dashboard`);
    } else {
      navigate("/");
    }
  };

  return (
    <div
      className={`min-h-screen flex items-center justify-center p-6 ${
        isDark ? "bg-[#0b1329] text-white" : "bg-[#f8fafc] text-slate-900"
      }`}
      style={{
        fontFamily: "'Outfit', 'Inter', system-ui, -apple-system, sans-serif",
      }}
    >
      <div className="max-w-xl w-full text-center relative z-10">
        {/* Glowing Ambient Backdrop */}
        <div
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full pointer-events-none opacity-20 blur-3xl"
          style={{
            background: "radial-gradient(circle, #38bdf8 0%, #6366f1 100%)",
          }}
        />

        {/* 404 Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold tracking-wider uppercase mb-6 border border-sky-500/30 bg-sky-500/10 text-sky-400">
          <span className="w-2 h-2 rounded-full bg-sky-400 animate-ping" />
          404 · Page Not Found
        </div>

        {/* Numeric Graphic */}
        <div className="relative mb-6">
          <h1
            className="text-8xl sm:text-9xl font-black tracking-tight"
            style={{
              background: isDark
                ? "linear-gradient(135deg, #f8fafc 0%, #94a3b8 40%, #38bdf8 100%)"
                : "linear-gradient(135deg, #0f172a 0%, #334155 50%, #0284c7 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            404
          </h1>
          <div
            className="text-sm font-semibold tracking-widest uppercase opacity-75 mt-1"
            style={{ color: isDark ? "#94a3b8" : "#64748b" }}
          >
            Destination Unreachable
          </div>
        </div>

        {/* Explanation */}
        <p
          className="text-base sm:text-lg mb-8 leading-relaxed max-w-md mx-auto"
          style={{ color: isDark ? "#cbd5e1" : "#475569" }}
        >
          The page or endpoint you are looking for has been moved, removed, or never existed in the SkillImprove network.
        </p>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleDashboardRedirect}
            className="w-full sm:w-auto px-6 py-3 rounded-xl font-semibold text-sm transition-all duration-200 shadow-lg cursor-pointer flex items-center justify-center gap-2"
            style={{
              background: "linear-gradient(135deg, #0284c7 0%, #2563eb 100%)",
              color: "#ffffff",
              boxShadow: "0 10px 25px -5px rgba(37, 99, 235, 0.4)",
            }}
          >
            <span>Return to Dashboard</span>
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M14 5l7 7m0 0l-7 7m7-7H3"
              />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => navigate("/")}
            className="w-full sm:w-auto px-6 py-3 rounded-xl font-semibold text-sm transition-all duration-200 cursor-pointer border"
            style={{
              background: isDark ? "rgba(255, 255, 255, 0.05)" : "#ffffff",
              borderColor: isDark ? "rgba(255, 255, 255, 0.15)" : "#e2e8f0",
              color: isDark ? "#e2e8f0" : "#334155",
            }}
          >
            Go to Home
          </button>
        </div>

        {/* Security / System Footer Note */}
        <div
          className="mt-12 text-xs opacity-60 flex items-center justify-center gap-2"
          style={{ color: isDark ? "#94a3b8" : "#64748b" }}
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <span>SkillImprove Application Firewall & Route Guard Active</span>
        </div>
      </div>
    </div>
  );
}
