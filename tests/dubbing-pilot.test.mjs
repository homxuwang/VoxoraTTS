import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DUBBING_LANGUAGES,
  DUBBING_PILOT,
  DUBBING_SAMPLES,
  isAllowedDubbingVoice,
} from "../lib/dubbing/config.ts";
import { computeCharCostCny, resolveCostBucket } from "../lib/dubbing/cost.ts";
import { computeDubbingMetrics, computePilotWindow } from "../lib/dubbing/metrics.ts";
import { getVoiceById } from "../lib/tts/voices.ts";

describe("dubbing pilot config & samples", () => {
  it("defines ¥19.9/pack or 2,500-credit pilot offer with 3-5 target shops and 14-day window", () => {
    assert.equal(DUBBING_PILOT.priceCny, 19.9);
    assert.equal(DUBBING_PILOT.priceCredits, 2500);
    assert.equal(DUBBING_PILOT.targetPaidShopsMin, 3);
    assert.equal(DUBBING_PILOT.targetPaidShopsMax, 5);
    assert.equal(DUBBING_PILOT.durationDays, 14);
  });

  it("ensures every listening sample has valid EN/JA/KO voices in the catalog", () => {
    assert.ok(DUBBING_SAMPLES.length >= 3);
    for (const sample of DUBBING_SAMPLES) {
      assert.ok(sample.zh.trim().length > 20);
      for (const lang of DUBBING_LANGUAGES) {
        const track = sample.tracks[lang];
        assert.ok(track.text.trim().length > 20, `${sample.id}/${lang} text empty`);
        assert.ok(
          isAllowedDubbingVoice(lang, track.voiceId),
          `${sample.id}/${lang} voice ${track.voiceId} not in allowed list`
        );
        assert.ok(
          getVoiceById(track.voiceId),
          `${sample.id}/${lang} voice ${track.voiceId} missing from VOICE_CATALOG`
        );
      }
    }
  });
});

describe("dubbing cost model", () => {
  it("resolves provider/voice buckets and computes CNY cost accurately", () => {
    assert.equal(resolveCostBucket("google", "en-US-Chirp3-HD-Aoede"), "chirp3");
    assert.equal(resolveCostBucket("google", "ja-JP-Neural2-B"), "neural2");
    assert.equal(resolveCostBucket("mimo", "Mia"), "mimo");
    assert.equal(resolveCostBucket("opensource", "x"), "opensource");

    // 1000 chars @ $30/1M * 7.2 = 0.216 CNY
    const c = computeCharCostCny("chirp3", 1000);
    assert.equal(c, 0.216);
    assert.equal(computeCharCostCny("opensource", 5000), 0);
  });
});

describe("dubbing pilot metrics & window", () => {
  it("calculates conversion, unit economics, and repurchase accurately", () => {
    const orders = [
      // Shop A: paid first order + paid repeat order
      {
        contact_value: "wx_shop_a",
        status: "delivered",
        price_cny: 99,
        effective_generation_cost_cny: 1.5,
        human_minutes: 30,
        repurchased: true,
        parent_order_id: null,
        created_at: "2026-12-01T00:00:00Z",
      },
      {
        contact_value: "WX_SHOP_A", // same shop, different case
        status: "paid",
        price_cny: 99,
        effective_generation_cost_cny: 1.0,
        human_minutes: 20,
        repurchased: false,
        parent_order_id: "order-1",
        created_at: "2026-12-05T00:00:00Z",
      },
      // Shop B: paid once, no repurchase
      {
        contact_value: "wx_shop_b",
        status: "delivered",
        price_cny: 99,
        effective_generation_cost_cny: 1.5,
        human_minutes: 40,
        repurchased: false,
        parent_order_id: null,
        created_at: "2026-12-02T00:00:00Z",
      },
      // Shop C: sample sent, never paid (still consumed generation cost & human time)
      {
        contact_value: "wx_shop_c",
        status: "sample_sent",
        price_cny: 99,
        effective_generation_cost_cny: 0.5,
        human_minutes: 15,
        repurchased: false,
        parent_order_id: null,
        created_at: "2026-12-03T00:00:00Z",
      },
      // Shop D: lost
      {
        contact_value: "wx_shop_d",
        status: "lost",
        price_cny: 99,
        effective_generation_cost_cny: 0,
        human_minutes: 15,
        repurchased: false,
        parent_order_id: null,
        created_at: "2026-12-04T00:00:00Z",
      },
    ];

    const m = computeDubbingMetrics(orders, 60); // ¥60/hour = ¥1/min
    assert.equal(m.shops, 4);
    assert.equal(m.paidShops, 2);
    assert.equal(m.paidOrders, 3);
    assert.equal(m.leadsOpen, 1);
    assert.equal(m.lostOrders, 1);
    assert.equal(m.conversionRate, 0.5);
    assert.equal(m.revenueCny, 297);
    assert.equal(m.generationCostCny, 4.5);
    assert.equal(m.humanMinutes, 120);
    assert.equal(m.humanCostCny, 120);
    assert.equal(m.grossProfitCny, 172.5);
    assert.equal(m.repeatShops, 1);
    assert.equal(m.repurchaseRate, 0.5);
  });

  it("computes the 14-day pilot window from startIso or earliest order", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const w = computePilotWindow([], 14, "2026-12-01T00:00:00Z", now);
    assert.equal(w.dayIndex, 10);
    assert.equal(w.finished, false);

    const wDone = computePilotWindow([], 14, "2026-11-01T00:00:00Z", now);
    assert.equal(wDone.dayIndex, 14);
    assert.equal(wDone.finished, true);
  });
});
