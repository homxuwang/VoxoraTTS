import { NextResponse } from "next/server";
import { isD1Configured } from "@/lib/db/d1";
import { countPaidDubbingShops } from "@/lib/db/dubbing";
import { DUBBING_PILOT } from "@/lib/dubbing/config";

/** GET /api/dubbing/slots — remaining pilot slots for the landing page counter. */
export async function GET() {
  let taken = 0;
  try {
    if (await isD1Configured()) {
      taken = await countPaidDubbingShops();
    }
  } catch (error) {
    console.warn("[api/dubbing/slots] count failed:", error);
  }
  return NextResponse.json(
    {
      total: DUBBING_PILOT.slots,
      taken: Math.min(taken, DUBBING_PILOT.slots),
      remaining: Math.max(0, DUBBING_PILOT.slots - taken),
    },
    { headers: { "Cache-Control": "public, max-age=60, s-maxage=60" } }
  );
}
