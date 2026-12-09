/**
 * Browser-local Kokoro-82M TTS Web Worker.
 *
 * Runs 100% client-side using `kokoro-js` (Transformers.js + ONNX Runtime Web)
 * with quantized `q8` weights (~92 MB, downloaded once and cached in Browser Cache Storage).
 *
 * Zero server cost, zero Cloudflare Worker bundle bloat, zero text sent to any server.
 */

const KOKORO_PKG_PATH = "kokoro-js@1.2.1/dist/kokoro.web.js";
const TRANSFORMERS_WASM_PATH = "@huggingface/transformers@3.5.1/dist/";
const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
const HF_MODEL_PREFIX = `https://huggingface.co/${MODEL_ID}/resolve/main/`;
const HF_MIRROR_PREFIX = `https://hf-mirror.com/${MODEL_ID}/resolve/main/`;
const JSDELIVR_NPM_PREFIX = "https://cdn.jsdelivr.net/npm/";
const UNPKG_PREFIX = "https://unpkg.com/";
const DIRECT_HEADER_TIMEOUT_MS = 8000;
const SAMPLE_RATE = 24000;

const PROXY_BASE = new URL("../api/kokoro-proxy", self.location.href)
  .href.replace(/\/$/, "");

const rawFetch = self.fetch.bind(self);
let preferHfProxy = false;
let preferCdnProxy = false;

function extractUrl(input) {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  if (input && typeof input.url === "string") return input.url;
  return "";
}

function buildFallbackInit(input, init) {
  if (input instanceof Request) {
    return {
      method: input.method,
      headers: input.headers,
      mode: "cors",
      credentials: "same-origin",
      ...init,
      signal: init?.signal,
    };
  }
  return init ? { ...init } : undefined;
}

async function fetchWithHeaderTimeout(input, init, timeoutMs) {
  if (!timeoutMs || timeoutMs <= 0) {
    return rawFetch(input, init);
  }
  const controller = new AbortController();
  const externalSignal = init?.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await rawFetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

async function fetchWithFallbackUrls(input, init, fallbackUrls, directTimeoutMs) {
  let lastError = null;
  let lastResponse = null;

  for (let i = 0; i < fallbackUrls.length; i++) {
    const candidate = fallbackUrls[i];
    try {
      const target = candidate.isOriginal ? input : candidate.url;
      const reqInit = candidate.isOriginal
        ? init
        : buildFallbackInit(input, init);
      const res = candidate.timeout
        ? await fetchWithHeaderTimeout(target, reqInit, directTimeoutMs)
        : await rawFetch(target, reqInit);

      if (res.ok || res.status === 206) {
        if (candidate.onSuccess) candidate.onSuccess();
        return res;
      }

      lastResponse = res;
      // 404 on same-origin proxy (e.g. static GitHub Pages export) -> try next fallback
      // 5xx or 403/429 -> try next fallback
      if (candidate.onFailure) candidate.onFailure();
    } catch (err) {
      lastError = err;
      if (candidate.onFailure) candidate.onFailure();
    }
  }

  if (lastResponse) return lastResponse;
  throw lastError || new Error("Failed to fetch Kokoro asset.");
}

// Intercept HuggingFace & CDN fetches inside the worker so blocked/unreachable
// regions (e.g. Mainland China where huggingface.co is blocked) seamlessly fall
// back to our same-origin /api/kokoro-proxy streaming route (and hf-mirror).
self.fetch = function resilientKokoroFetch(input, init) {
  const url = extractUrl(input);

  if (url.startsWith(HF_MODEL_PREFIX)) {
    const relPath = url.slice(HF_MODEL_PREFIX.length);
    const proxyUrl = `${PROXY_BASE}/hf/${relPath}`;
    const mirrorUrl = `${HF_MIRROR_PREFIX}${relPath}`;

    const candidates = preferHfProxy
      ? [
          { url: proxyUrl, isOriginal: false, timeout: false },
          { url: mirrorUrl, isOriginal: false, timeout: true },
          { url, isOriginal: true, timeout: true },
        ]
      : [
          {
            url,
            isOriginal: true,
            timeout: true,
            onFailure: () => {
              preferHfProxy = true;
            },
          },
          { url: proxyUrl, isOriginal: false, timeout: false },
          { url: mirrorUrl, isOriginal: false, timeout: true },
        ];

    return fetchWithFallbackUrls(input, init, candidates, DIRECT_HEADER_TIMEOUT_MS);
  }

  if (url.startsWith(`${JSDELIVR_NPM_PREFIX}${TRANSFORMERS_WASM_PATH}`)) {
    const relPath = url.slice(JSDELIVR_NPM_PREFIX.length);
    const proxyUrl = `${PROXY_BASE}/cdn/${relPath}`;
    const unpkgUrl = `${UNPKG_PREFIX}${relPath}`;

    const candidates = preferCdnProxy
      ? [
          { url: proxyUrl, isOriginal: false, timeout: false },
          { url: unpkgUrl, isOriginal: false, timeout: true },
          { url, isOriginal: true, timeout: true },
        ]
      : [
          {
            url,
            isOriginal: true,
            timeout: true,
            onFailure: () => {
              preferCdnProxy = true;
            },
          },
          { url: proxyUrl, isOriginal: false, timeout: false },
          { url: unpkgUrl, isOriginal: false, timeout: true },
        ];

    return fetchWithFallbackUrls(input, init, candidates, DIRECT_HEADER_TIMEOUT_MS);
  }

  return rawFetch(input, init);
};

let ttsInstance = null;
let loadPromise = null;

async function importKokoroModule() {
  const sources = [
    {
      url: `${JSDELIVR_NPM_PREFIX}${KOKORO_PKG_PATH}`,
      wasmPaths: null,
      isProxy: false,
    },
    {
      url: `${PROXY_BASE}/cdn/${KOKORO_PKG_PATH}`,
      wasmPaths: `${PROXY_BASE}/cdn/${TRANSFORMERS_WASM_PATH}`,
      isProxy: true,
    },
    {
      url: `${UNPKG_PREFIX}${KOKORO_PKG_PATH}`,
      wasmPaths: `${UNPKG_PREFIX}${TRANSFORMERS_WASM_PATH}`,
      isProxy: false,
    },
  ];

  let lastErr = null;
  for (const src of sources) {
    try {
      const mod = await import(src.url);
      if (src.isProxy) {
        preferCdnProxy = true;
      }
      if (src.wasmPaths && mod.env) {
        mod.env.wasmPaths = src.wasmPaths;
      }
      return mod;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Failed to load kokoro-js runtime.");
}

async function ensureModelLoaded() {
  if (ttsInstance) return ttsInstance;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    self.postMessage({
      type: "progress",
      status: "initiate",
      progress: 0,
      file: "kokoro.web.js",
    });

    const { KokoroTTS } = await importKokoroModule();

    // Track aggregate progress across downloaded ONNX & tokenizer files
    const fileProgress = new Map();

    const tts = await KokoroTTS.from_pretrained(MODEL_ID, {
      dtype: "q8",
      device: "wasm",
      progress_callback: (info) => {
        if (!info) return;
        const fileKey = info.file || info.name || "model";
        if (typeof info.loaded === "number" && typeof info.total === "number" && info.total > 0) {
          fileProgress.set(fileKey, { loaded: info.loaded, total: info.total });
        } else if (typeof info.progress === "number") {
          const prev = fileProgress.get(fileKey);
          if (!prev) {
            fileProgress.set(fileKey, { loaded: info.progress, total: 100 });
          }
        }

        let totalLoaded = 0;
        let totalSize = 0;
        for (const entry of fileProgress.values()) {
          totalLoaded += entry.loaded;
          totalSize += entry.total;
        }
        const overallPct =
          totalSize > 0
            ? Math.min(99, Math.round((totalLoaded / totalSize) * 100))
            : typeof info.progress === "number"
              ? Math.min(99, Math.round(info.progress))
              : 0;

        self.postMessage({
          type: "progress",
          status: info.status || "progress",
          file: fileKey,
          loaded: totalLoaded,
          total: totalSize,
          progress: overallPct,
        });
      },
    });

    ttsInstance = tts;
    self.postMessage({ type: "ready", progress: 100 });
    return tts;
  })().catch((err) => {
    loadPromise = null;
    throw err;
  });

  return loadPromise;
}

/**
 * Encodes a 24 kHz mono Float32Array PCM waveform into a standard 16-bit WAV ArrayBuffer.
 */
function encodeWav16BitMono(samples, sampleRate = SAMPLE_RATE) {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return buffer;
}

/**
 * Splits long text into natural sentence chunks (~240 chars) so Kokoro never hits its 510-phoneme cap.
 */
function splitIntoChunks(text, maxChunkChars = 240) {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChunkChars) return [cleaned];

  const sentences = cleaned.split(/(?<=[.!?;\n])\s+/);
  const chunks = [];
  let current = "";

  for (const sentence of sentences) {
    if (!sentence) continue;
    if ((current + " " + sentence).trim().length <= maxChunkChars) {
      current = (current + " " + sentence).trim();
    } else {
      if (current) chunks.push(current);
      if (sentence.length <= maxChunkChars) {
        current = sentence;
      } else {
        // Hard-split very long unpunctuated sentences on word boundaries
        const words = sentence.split(" ");
        let buf = "";
        for (const w of words) {
          if ((buf + " " + w).trim().length <= maxChunkChars) {
            buf = (buf + " " + w).trim();
          } else {
            if (buf) chunks.push(buf);
            buf = w;
          }
        }
        current = buf;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

self.onmessage = async (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== "object") return;

  if (msg.type === "preload") {
    try {
      await ensureModelLoaded();
    } catch (err) {
      self.postMessage({
        type: "error",
        requestId: msg.requestId || null,
        error: err instanceof Error ? err.message : String(err),
      });
    }
    return;
  }

  if (msg.type === "generate") {
    const { requestId, text, voice = "af_heart", speed = 1.0 } = msg;
    try {
      const tts = await ensureModelLoaded();
      const chunks = splitIntoChunks(String(text || ""));
      if (chunks.length === 0) {
        throw new Error("Input text is empty.");
      }

      const pcmParts = [];
      const silenceGap = new Float32Array(Math.round(SAMPLE_RATE * 0.12)); // 120ms pause between sentences
      let totalLength = 0;

      for (let i = 0; i < chunks.length; i++) {
        const audio = await tts.generate(chunks[i], {
          voice,
          speed: Math.min(2.0, Math.max(0.5, Number(speed) || 1.0)),
        });

        const pcm =
          audio.audio instanceof Float32Array
            ? audio.audio
            : new Float32Array(audio.audio);
        pcmParts.push(pcm);
        totalLength += pcm.length;

        if (i < chunks.length - 1) {
          pcmParts.push(silenceGap);
          totalLength += silenceGap.length;
        }
      }

      const combined = new Float32Array(totalLength);
      let cursor = 0;
      for (const part of pcmParts) {
        combined.set(part, cursor);
        cursor += part.length;
      }

      const wavBuffer = encodeWav16BitMono(combined, SAMPLE_RATE);
      const durationSec = combined.length / SAMPLE_RATE;

      self.postMessage(
        {
          type: "result",
          requestId,
          wavBuffer,
          durationSec,
        },
        [wavBuffer]
      );
    } catch (err) {
      self.postMessage({
        type: "error",
        requestId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
};
