import { ImageResponse } from "next/og";

export const alt = "SkillDrillCode — Competitive Programming, DSA & AI Interview Workspace";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #0b1120 0%, #0f172a 55%, #172554 100%)",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "16px",
              background: "linear-gradient(135deg, #38bdf8 0%, #2563eb 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "28px",
              fontWeight: 800,
              color: "#ffffff",
            }}
          >
            S
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "30px", fontWeight: 800, letterSpacing: "-0.02em" }}>
              SkillDrillCode
            </span>
            <span
              style={{
                fontSize: "13px",
                fontWeight: 600,
                letterSpacing: "0.2em",
                color: "#93c5fd",
              }}
            >
              DRILL · CODE · GROW
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "920px" }}>
          <h1
            style={{
              margin: 0,
              fontSize: "56px",
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
            }}
          >
            Master DSA, SQL, System Design &amp; Technical Interviews
          </h1>
          <p style={{ margin: 0, fontSize: "24px", color: "#cbd5e1", lineHeight: 1.4 }}>
            Interactive problem library, SQL &amp; DBMS labs, architecture studio, algorithm
            visualizer, and AI coaching.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          {["600+ DSA Problems", "SQL & DBMS Labs", "System Design Studio", "AI Coaching"].map(
            (badge) => (
              <span
                key={badge}
                style={{
                  padding: "10px 18px",
                  borderRadius: "999px",
                  border: "1px solid rgba(147, 197, 253, 0.35)",
                  background: "rgba(30, 58, 138, 0.35)",
                  color: "#dbeafe",
                  fontSize: "17px",
                  fontWeight: 600,
                }}
              >
                {badge}
              </span>
            ),
          )}
        </div>
      </div>
    ),
    { ...size },
  );
}
