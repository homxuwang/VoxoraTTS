import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  UI_LOCALE_OPTIONS,
  detectBrowserUILocale,
  getDictionary,
  isValidUILocale,
} from "../lib/i18n.ts";
import {
  isEnglishPathname,
  isKoreanPathname,
  isLocalizedPublicPath,
  localizePath,
  stripLocalePrefix,
} from "../lib/seo.ts";

describe("i18n & locale routing", () => {
  it("detects browser UI locales accurately including zh-TW / zh-HK", () => {
    assert.equal(detectBrowserUILocale("zh-TW"), "zh");
    assert.equal(detectBrowserUILocale("zh-HK"), "zh");
    assert.equal(detectBrowserUILocale("zh-CN"), "zh");
    assert.equal(detectBrowserUILocale("ko-KR"), "ko");
    assert.equal(detectBrowserUILocale("ja-JP"), "ja");
    assert.equal(detectBrowserUILocale("es-MX"), "es");
    assert.equal(detectBrowserUILocale("fr-FR"), "fr");
    assert.equal(detectBrowserUILocale("de-DE"), "de");
    assert.equal(detectBrowserUILocale("en-US"), "en");
    assert.equal(detectBrowserUILocale("pt-BR"), "en");
  });

  it("provides complete dictionaries for all 7 UI locales", () => {
    assert.equal(UI_LOCALE_OPTIONS.length, 7);
    for (const opt of UI_LOCALE_OPTIONS) {
      assert.equal(isValidUILocale(opt.code), true);
      const dict = getDictionary(opt.code);
      assert.ok(dict.studio.generateFree.length > 0, `${opt.code} missing generateFree`);
      assert.ok(dict.studio.synthesizing.length > 0, `${opt.code} missing synthesizing`);
      assert.ok(dict.studio.errors.generateFailed.length > 0, `${opt.code} missing generateFailed`);
      assert.ok(dict.nav.studio.length > 0, `${opt.code} missing nav.studio`);
    }
  });

  it("localizes and strips public SEO route prefixes cleanly", () => {
    assert.equal(localizePath("/", "en"), "/en");
    assert.equal(localizePath("/en", "zh"), "/");
    assert.equal(localizePath("/models/supertonic-3", "en"), "/en/models/supertonic-3");
    assert.equal(localizePath("/en/pricing?ref=top", "zh"), "/pricing?ref=top");
    assert.equal(stripLocalePrefix("/en/blog/test"), "/blog/test");
    assert.equal(isEnglishPathname("/en/models"), true);
    assert.equal(isEnglishPathname("/models"), false);
    assert.equal(isKoreanPathname("/ko/blog"), true);
    assert.equal(isLocalizedPublicPath("/history"), false);
    assert.equal(isLocalizedPublicPath("/admin"), false);
    assert.equal(isLocalizedPublicPath("/"), true);
  });
});
