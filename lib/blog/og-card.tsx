import { ImageResponse } from "next/og";
import type { BlogPost } from "@/lib/blog/types";

export const OG_IMAGE_SIZE = {
  width: 1200,
  height: 630,
};

export const OG_IMAGE_CONTENT_TYPE = "image/png";

const CATEGORY_LABEL_EN: Record<BlogPost["category"], string> = {
  models: "TTS MODEL DEEP DIVE",
  comparisons: "MODEL BENCHMARK & COMPARISON",
  guides: "CREATOR VOICEOVER GUIDE",
  engineering: "SPEECH ENGINEERING",
};

/**
 * Generates a static build-time 1200x630 OpenGraph PNG card per blog article.
 * Uses crisp Latin typography (English title + featuredModel + date + VoxoraTTS branding)
 * so it renders cleanly offline without external CJK font fetches or missing-glyph tofu.
 */
export function renderBlogOgImage(post: BlogPost, localeTag: "EN" | "ZH") {
  const title = post.en.title;
  const excerpt =
    post.en.excerpt.length > 155
      ? `${post.en.excerpt.slice(0, 152)}...`
      : post.en.excerpt;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background:
            "linear-gradient(135deg, #071514 0%, #0e2422 52%, #133633 100%)",
          color: "#f4f7f6",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                background: "linear-gradient(135deg, #2dd4bf, #0d9488)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#061514",
                fontSize: "24px",
                fontWeight: 800,
              }}
            >
              V
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: "24px",
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                }}
              >
                VoxoraTTS
              </span>
              <span style={{ fontSize: "13px", color: "#94b5b0" }}>
                voxoratts.com · Free &amp; Paid AI Voice Studio
              </span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span
              style={{
                padding: "8px 16px",
                borderRadius: "999px",
                border: "1px solid rgba(45, 212, 191, 0.4)",
                background: "rgba(45, 212, 191, 0.14)",
                color: "#5eead4",
                fontSize: "14px",
                fontWeight: 700,
                letterSpacing: "0.08em",
              }}
            >
              {CATEGORY_LABEL_EN[post.category]}
            </span>
            <span
              style={{
                padding: "8px 14px",
                borderRadius: "999px",
                border: "1px solid rgba(255,255,255,0.18)",
                color: "#d1e2df",
                fontSize: "14px",
                fontWeight: 600,
              }}
            >
              {localeTag}
            </span>
          </div>
        </div>

        {/* Center headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            marginTop: "12px",
          }}
        >
          <div
            style={{
              fontSize: title.length > 68 ? "42px" : "48px",
              fontWeight: 800,
              lineHeight: 1.15,
              letterSpacing: "-0.03em",
              color: "#ffffff",
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: "21px",
              lineHeight: 1.45,
              color: "#b7ccc8",
            }}
          >
            {excerpt}
          </div>
        </div>

        {/* Bottom metadata strip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.14)",
            paddingTop: "22px",
            fontSize: "16px",
            color: "#94b5b0",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            {post.featuredModel ? (
              <span
                style={{
                  padding: "6px 14px",
                  borderRadius: "8px",
                  background: "rgba(255,255,255,0.09)",
                  color: "#e6f2f0",
                  fontWeight: 600,
                }}
              >
                {post.featuredModel}
              </span>
            ) : null}
            <span>{post.publishedAt}</span>
            <span>·</span>
            <span>{post.readingMinutes} min read</span>
          </div>
          <span style={{ color: "#5eead4", fontWeight: 600 }}>
            100+ Voices · Chirp 3: HD · Kokoro · MiMo-V2.5 · BreezeBlue v2
          </span>
        </div>
      </div>
    ),
    {
      ...OG_IMAGE_SIZE,
    }
  );
}
