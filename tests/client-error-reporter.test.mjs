import assert from "node:assert/strict";
import { describe, it, beforeEach, afterEach } from "node:test";
import {
  extractErrorMessageAndStack,
  reportClientError,
} from "../lib/client-error-reporter.ts";

describe("client-error-reporter", () => {
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevFetch = globalThis.fetch;

  let capturedPayloads = [];

  beforeEach(() => {
    capturedPayloads = [];
    globalThis.window = {
      location: {
        href: "https://voxoratts.com/",
        pathname: "/",
      },
      innerWidth: 1920,
      innerHeight: 945,
    };
    globalThis.document = {
      documentElement: { lang: "zh-CN" },
    };
    globalThis.fetch = async (_url, init) => {
      capturedPayloads.push(JSON.parse(init.body));
      return { ok: true };
    };
  });

  afterEach(() => {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
    if (prevFetch === undefined) delete globalThis.fetch;
    else globalThis.fetch = prevFetch;
  });

  it("extracts messages and stacks from various thrown values", () => {
    const err = new Error("boom");
    assert.equal(extractErrorMessageAndStack(err).message, "boom");
    assert.ok(extractErrorMessageAndStack(err).stack?.includes("boom"));

    assert.equal(extractErrorMessageAndStack("plain text").message, "plain text");
    assert.equal(extractErrorMessageAndStack({ error: "api failed" }).message, "api failed");
    assert.equal(extractErrorMessageAndStack(42).message, "42");
  });

  it("filters known browser noise and redacts secrets", () => {
    reportClientError({
      source: "window.error",
      message: "ResizeObserver loop limit exceeded",
    });
    reportClientError({
      source: "window.error",
      message: "Some error",
      stack: "at chrome-extension://abcdef/content.js:1:1",
    });
    reportClientError({
      source: "unhandledrejection",
      message: "signal is aborted without reason",
    });
    assert.equal(capturedPayloads.length, 0);

    reportClientError({
      source: "tts.cloud",
      severity: "error",
      message: "Failed with Bearer secret_token_1234567890 and sk-abcdef1234567890",
    });
    assert.equal(capturedPayloads.length, 1);
    assert.doesNotMatch(capturedPayloads[0].message, /secret_token_1234567890/);
    assert.doesNotMatch(capturedPayloads[0].message, /sk-abcdef1234567890/);
    assert.match(capturedPayloads[0].message, /Bearer \*\*\*/);
    assert.match(capturedPayloads[0].message, /sk-\*\*\*/);
  });

  it("deduplicates identical errors within the dedupe window", () => {
    const uniqueMsg = `Dedupe test error ${Date.now()}`;
    reportClientError({ source: "client.custom", message: uniqueMsg });
    reportClientError({ source: "client.custom", message: uniqueMsg });
    assert.equal(capturedPayloads.length, 1);
  });
});
