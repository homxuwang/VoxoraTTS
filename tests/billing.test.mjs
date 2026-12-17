import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BREEZE_MAX_CHARS,
  BROWSER_LOCAL_MAX_CHARS,
  FREE_MASSIVE_MAX_CHARS,
  FREE_TIER_MAX_CHARS,
  PRO_TIER_MAX_CHARS,
  estimateBreezeCost,
  estimateGoogleCost,
  estimateProviderCost,
  getMaxCharsForVoice,
  isFreeProvider,
  normalizeTTSText,
} from "../lib/tts/billing.ts";

describe("tts billing & character limits", () => {
  it("normalizes whitespace consistently", () => {
    assert.equal(normalizeTTSText("  hello   world \n\t !  "), "hello world !");
    assert.equal(normalizeTTSText("   \n\t  "), "");
  });

  it("computes CJK-weighted BreezeBlue / Pro credits accurately", () => {
    // 5 Chinese chars = 10 billable units => 1 credit
    const zh = estimateBreezeCost("你好世界啊");
    assert.equal(zh.charCount, 5);
    assert.equal(zh.cjkCount, 5);
    assert.equal(zh.otherCount, 0);
    assert.equal(zh.billableUnits, 10);
    assert.equal(zh.credits, 1);

    // 6 Chinese chars = 12 billable units => ceil(12/10) = 2 credits
    const zh6 = estimateBreezeCost("你好世界啊吗");
    assert.equal(zh6.credits, 2);

    // Mixed Korean + Latin + Emoji (astral code point counted as 1 char)
    const mixed = estimateBreezeCost("안녕 hi 😀");
    assert.equal(mixed.cjkCount, 2); // 안, 녕
    assert.equal(mixed.otherCount, 5); // space, h, i, space, 😀
    assert.equal(mixed.billableUnits, 9);
    assert.equal(mixed.credits, 1);

    // Empty input costs 0 credits
    assert.equal(estimateBreezeCost("   ").credits, 0);
  });

  it("keeps free providers at 0 credits", () => {
    assert.equal(isFreeProvider("google"), true);
    assert.equal(isFreeProvider("opensource"), true);
    assert.equal(isFreeProvider("mimo"), false);
    assert.equal(isFreeProvider("breeze"), false);

    const freeEstimate = estimateGoogleCost("这是一段免费的语音测试文本");
    assert.equal(freeEstimate.credits, 0);
    assert.equal(freeEstimate.charCount, 13);

    assert.equal(estimateProviderCost("google", "Hello world").credits, 0);
    assert.ok(estimateProviderCost("mimo", "Hello world").credits >= 1);
  });

  it("resolves per-voice character limits accurately", () => {
    assert.equal(
      getMaxCharsForVoice("google", "cmn-CN-Chirp3-HD-Aoede"),
      FREE_TIER_MAX_CHARS
    );
    assert.equal(
      getMaxCharsForVoice("google", "cmn-CN-Wavenet-A"),
      FREE_MASSIVE_MAX_CHARS
    );
    assert.equal(
      getMaxCharsForVoice("google", "en-US-Standard-C"),
      FREE_MASSIVE_MAX_CHARS
    );
    assert.equal(
      getMaxCharsForVoice("opensource", "st3_f1_ko", "local"),
      BROWSER_LOCAL_MAX_CHARS
    );
    assert.equal(getMaxCharsForVoice("breeze"), BREEZE_MAX_CHARS);
    assert.equal(getMaxCharsForVoice("mimo"), PRO_TIER_MAX_CHARS);
  });
});
