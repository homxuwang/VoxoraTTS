import { NextResponse } from "next/server";
import { getGoogleFreeQuotaSnapshot } from "@/lib/tts/google-quota";

/**
 * GET /api/quota/free
 *
 * Lightweight public status endpoint consumed by the Studio UI to inform visitors
 * when a monthly free voice channel (or all free channels) has reached its monthly limit.
 * Never exposes account IDs, raw limits, or internal infrastructure details.
 */
export async function GET() {
  try {
    const snapshot = await getGoogleFreeQuotaSnapshot();
    return NextResponse.json(
      {
        month: snapshot.month,
        resetsAt: snapshot.resetsAt,
        enforced: snapshot.enforced,
        allFreeExhausted: snapshot.allFreeExhausted,
        groups: {
          chirp3_hd: {
            exhausted: snapshot.groups.chirp3_hd.exhausted,
            percentUsed: snapshot.groups.chirp3_hd.percentUsed,
          },
          neural2: {
            exhausted: snapshot.groups.neural2.exhausted,
            percentUsed: snapshot.groups.neural2.percentUsed,
          },
          wavenet_standard: {
            exhausted: snapshot.groups.wavenet_standard.exhausted,
            percentUsed: snapshot.groups.wavenet_standard.percentUsed,
          },
        },
      },
      {
        headers: {
          "Cache-Control": "public, max-age=30",
        },
      }
    );
  } catch (error) {
    console.warn("[api/quota/free] Failed to read quota snapshot:", error);
    return NextResponse.json(
      {
        allFreeExhausted: false,
        groups: {
          chirp3_hd: { exhausted: false, percentUsed: 0 },
          neural2: { exhausted: false, percentUsed: 0 },
          wavenet_standard: { exhausted: false, percentUsed: 0 },
        },
      },
      { status: 200 }
    );
  }
}
