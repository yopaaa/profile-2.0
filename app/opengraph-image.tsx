import { ImageResponse } from "next/og";
import { getContent } from "@/utils/storage";

export const alt = "Yopa Pitra Ramadhani — Full Stack Developer";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function Image() {
  const portfolioData = await getContent();
  const { personal, seo, about } = portfolioData;

  const siteHost = (seo?.siteUrl || "https://yopa.nlabs.id")
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");

  const skills: string[] = (about?.skills || []).slice(0, 5);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0a0a0a",
          backgroundImage:
            "radial-gradient(circle at 85% 20%, rgba(232, 255, 90, 0.14), transparent 45%), radial-gradient(circle at 15% 85%, rgba(232, 255, 90, 0.08), transparent 40%)",
          color: "#f5f5f5",
          padding: "64px 72px",
          fontFamily: "sans-serif",
          border: "1px solid #1f1f1f",
        }}
      >
        {/* Top bar */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "14px",
                height: "14px",
                borderRadius: "999px",
                backgroundColor: "#e8ff5a",
              }}
            />
            <span style={{ fontSize: "24px", fontWeight: 600, color: "#f5f5f5" }}>
              {siteHost}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "8px 18px",
              borderRadius: "999px",
              border: "1px solid rgba(232, 255, 90, 0.35)",
              backgroundColor: "rgba(232, 255, 90, 0.1)",
              color: "#e8ff5a",
              fontSize: "18px",
              fontWeight: 500,
            }}
          >
            {personal?.status || "Portfolio"}
          </div>
        </div>

        {/* Center main title */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "26px",
              color: "#e8ff5a",
              fontWeight: 500,
              letterSpacing: "0.02em",
            }}
          >
            {personal?.role || "Full Stack Developer"}
          </div>

          <div
            style={{
              fontSize: "74px",
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
              color: "#f5f5f5",
            }}
          >
            {personal?.name || "Yopa Pitra Ramadhani"}
          </div>

          <div
            style={{
              fontSize: "24px",
              color: "#a3a3a3",
              maxWidth: "880px",
              lineHeight: 1.4,
            }}
          >
            {personal?.bio || seo?.description || ""}
          </div>
        </div>

        {/* Bottom row: location + skills */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #222222",
            paddingTop: "28px",
          }}
        >
          <div style={{ fontSize: "20px", color: "#999999" }}>
            {personal?.location || "Indonesia"}
          </div>

          <div style={{ display: "flex", gap: "12px" }}>
            {skills.map((skill: string) => (
              <div
                key={skill}
                style={{
                  padding: "8px 16px",
                  borderRadius: "6px",
                  border: "1px solid #2a2a2a",
                  backgroundColor: "#141414",
                  color: "#e5e5e5",
                  fontSize: "17px",
                }}
              >
                {skill}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
