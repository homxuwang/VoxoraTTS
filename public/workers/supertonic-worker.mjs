/**
 * Browser-local Supertonic 3 (99M ONNX, 31 Languages) TTS Web Worker.
 *
 * Runs 100% client-side using `onnxruntime-web` (WebGPU when available, WASM CPU fallback)
 * with official `Supertone/supertonic-3` ONNX models (MIT sample pipeline / OpenRAIL-M weights),
 * cached permanently in Browser Cache Storage after the one-time download (~398 MB).
 *
 * Supports 31 languages natively without any server-side phonemizer:
 * en, ko, ja, ar, bg, cs, da, de, el, es, et, fi, fr, hi, hr, hu, id, it,
 * lt, lv, nl, pl, pt, ro, ru, sk, sl, sv, tr, uk, vi
 */

const ORT_VERSION = "1.21.0";
const ORT_DIST_PREFIX = `onnxruntime-web@${ORT_VERSION}/dist/`;
const ORT_ENTRY = `${ORT_DIST_PREFIX}ort.all.min.mjs`;

const HF_MODEL_ID = "Supertone/supertonic-3";
const HF_DIRECT_PREFIX = `https://huggingface.co/${HF_MODEL_ID}/resolve/main/`;
const HF_MIRROR_PREFIX = `https://hf-mirror.com/${HF_MODEL_ID}/resolve/main/`;
const JSDELIVR_PREFIX = "https://cdn.jsdelivr.net/npm/";
const UNPKG_PREFIX = "https://unpkg.com/";

const CACHE_NAME = "voxora-supertonic3-v1";
const DIRECT_HEADER_TIMEOUT_MS = 8000;
const DEFAULT_TOTAL_STEPS = 8;

const AVAILABLE_LANGS = new Set([
  "en", "ko", "ja", "ar", "bg", "cs", "da", "de", "el", "es",
  "et", "fi", "fr", "hi", "hr", "hu", "id", "it", "lt", "lv",
  "nl", "pl", "pt", "ro", "ru", "sk", "sl", "sv", "tr", "uk", "vi",
]);

const PROXY_BASE = new URL("../api/supertonic-proxy", self.location.href)
  .href.replace(/\/$/, "");

let preferHfProxy = false;
let preferCdnProxy = false;

let ortModule = null;
let enginePromise = null;
let engineInstance = null;
const styleCache = new Map();

async function fetchWithTimeout(url, timeoutMs) {
  if (!timeoutMs || timeoutMs <= 0) {
    return fetch(url, { mode: "cors" });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { mode: "cors", signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchModelAssetResponse(relPath) {
  const directUrl = `${HF_DIRECT_PREFIX}${relPath}`;
  const proxyUrl = `${PROXY_BASE}/hf/${relPath}`;
  const mirrorUrl = `${HF_MIRROR_PREFIX}${relPath}`;

  const candidates = preferHfProxy
    ? [
        { url: proxyUrl, timeout: 0 },
        { url: mirrorUrl, timeout: DIRECT_HEADER_TIMEOUT_MS },
        { url: directUrl, timeout: DIRECT_HEADER_TIMEOUT_MS },
      ]
    : [
        {
          url: directUrl,
          timeout: DIRECT_HEADER_TIMEOUT_MS,
          onFail: () => {
            preferHfProxy = true;
          },
        },
        { url: proxyUrl, timeout: 0 },
        { url: mirrorUrl, timeout: DIRECT_HEADER_TIMEOUT_MS },
      ];

  let lastErr = null;
  for (const c of candidates) {
    try {
      const res = await fetchWithTimeout(c.url, c.timeout);
      if (res.ok) return res;
      if (c.onFail) c.onFail();
      lastErr = new Error(`HTTP ${res.status} for ${relPath}`);
    } catch (err) {
      if (c.onFail) c.onFail();
      lastErr = err;
    }
  }
  throw lastErr || new Error(`Failed to fetch Supertonic asset: ${relPath}`);
}

async function openAssetCache() {
  if (typeof self.caches === "undefined") return null;
  try {
    return await self.caches.open(CACHE_NAME);
  } catch {
    return null;
  }
}

/**
 * Fetches an asset as ArrayBuffer with permanent Browser Cache Storage persistence
 * and streaming progress callbacks.
 */
async function loadCachedBytes(relPath, onBytes) {
  const cacheKey = `${HF_DIRECT_PREFIX}${relPath}`;
  const cache = await openAssetCache();

  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit && hit.ok) {
        const buf = await hit.arrayBuffer();
        if (onBytes) onBytes(buf.byteLength, buf.byteLength);
        return new Uint8Array(buf);
      }
    } catch {
      // Cache read failed; fall through to network
    }
  }

  const res = await fetchModelAssetResponse(relPath);
  const contentLength =
    Number(res.headers.get("content-length") || res.headers.get("x-linked-size") || 0);

  let bytes;
  if (res.body && typeof res.body.getReader === "function") {
    const reader = res.body.getReader();
    const chunks = [];
    let loaded = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      if (onBytes) onBytes(loaded, contentLength || loaded);
    }
    bytes = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  } else {
    const buf = await res.arrayBuffer();
    bytes = new Uint8Array(buf);
    if (onBytes) onBytes(bytes.byteLength, bytes.byteLength);
  }

  if (cache) {
    try {
      await cache.put(
        cacheKey,
        new Response(bytes.slice().buffer, {
          headers: {
            "Content-Type": relPath.endsWith(".json")
              ? "application/json; charset=utf-8"
              : "application/octet-stream",
            "Content-Length": String(bytes.byteLength),
          },
        })
      );
    } catch {
      // Ignore quota exceeded / private browsing cache errors
    }
  }

  return bytes;
}

async function loadCachedJson(relPath) {
  const bytes = await loadCachedBytes(relPath);
  const text = new TextDecoder().decode(bytes);
  return JSON.parse(text);
}

async function loadOrtRuntime() {
  if (ortModule) return ortModule;

  const candidates = preferCdnProxy
    ? [
        { entry: `${PROXY_BASE}/cdn/${ORT_ENTRY}`, wasmPath: `${PROXY_BASE}/cdn/${ORT_DIST_PREFIX}` },
        { entry: `${JSDELIVR_PREFIX}${ORT_ENTRY}`, wasmPath: `${JSDELIVR_PREFIX}${ORT_DIST_PREFIX}` },
        { entry: `${UNPKG_PREFIX}${ORT_ENTRY}`, wasmPath: `${UNPKG_PREFIX}${ORT_DIST_PREFIX}` },
      ]
    : [
        {
          entry: `${JSDELIVR_PREFIX}${ORT_ENTRY}`,
          wasmPath: `${JSDELIVR_PREFIX}${ORT_DIST_PREFIX}`,
          onFail: () => {
            preferCdnProxy = true;
          },
        },
        { entry: `${PROXY_BASE}/cdn/${ORT_ENTRY}`, wasmPath: `${PROXY_BASE}/cdn/${ORT_DIST_PREFIX}` },
        { entry: `${UNPKG_PREFIX}${ORT_ENTRY}`, wasmPath: `${UNPKG_PREFIX}${ORT_DIST_PREFIX}` },
      ];

  let lastErr = null;
  for (const c of candidates) {
    try {
      const mod = await import(/* webpackIgnore: true */ c.entry);
      const ort = mod.default || mod;
      if (ort?.env?.wasm) {
        ort.env.wasm.wasmPaths = c.wasmPath;
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.proxy = false;
      }
      ortModule = ort;
      return ort;
    } catch (err) {
      if (c.onFail) c.onFail();
      lastErr = err;
    }
  }

  throw lastErr || new Error("Failed to load onnxruntime-web runtime.");
}

async function createSessionWithFallback(ort, modelBytes) {
  const hasWebGpu = typeof self.navigator !== "undefined" && Boolean(self.navigator.gpu);
  if (hasWebGpu) {
    try {
      return await ort.InferenceSession.create(modelBytes, {
        executionProviders: ["webgpu", "wasm"],
        graphOptimizationLevel: "all",
      });
    } catch {
      // Fall back cleanly to WASM CPU
    }
  }
  return await ort.InferenceSession.create(modelBytes, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all",
  });
}

function detectSupertonicLang(text, preferredLang) {
  if (preferredLang && preferredLang !== "auto" && AVAILABLE_LANGS.has(preferredLang)) {
    return preferredLang;
  }

  // Hangul (Korean)
  if (/[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/.test(text)) return "ko";
  // Hiragana / Katakana (Japanese)
  if (/[\u3040-\u30FF\u31F0-\u31FF]/.test(text)) return "ja";
  // Arabic
  if (/[\u0600-\u06FF]/.test(text)) return "ar";
  // Devanagari (Hindi)
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  // Greek
  if (/[\u0370-\u03FF]/.test(text)) return "el";
  // Cyrillic (Ukrainian vs Russian)
  if (/[\u0400-\u04FF]/.test(text)) {
    if (/[іїєґІЇЄҐ]/.test(text)) return "uk";
    return "ru";
  }
  // Vietnamese diacritics
  if (/[ăâđêôơưĂÂĐÊÔƠƯảãạắằẳẵặấầẩẫậẻẽẹếềểễệỉĩịỏõọốồổỗộớờởỡợủũụứừửữựỷỹỵ]/.test(text)) {
    return "vi";
  }
  // Turkish
  if (/[ğşıİĞŞ]/.test(text)) return "tr";
  // German
  if (/[äöüßÄÖÜ]/.test(text)) return "de";
  // Spanish
  if (/[ñ¿¡]/.test(text)) return "es";
  // Portuguese
  if (/[ãõçÃÕ]/.test(text)) return "pt";
  // French
  if (/[àâçéèêëîïôùûüÿœæ]/i.test(text)) return "fr";

  return "en";
}

class UnicodeProcessor {
  constructor(indexer) {
    this.indexer = indexer;
  }

  preprocessText(text, lang) {
    text = text.normalize("NFKD");

    // Strip emojis
    const emojiPattern =
      /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}]+/gu;
    text = text.replace(emojiPattern, "");

    const replacements = {
      "–": "-",
      "‑": "-",
      "—": "-",
      _: " ",
      "\u201C": '"',
      "\u201D": '"',
      "\u2018": "'",
      "\u2019": "'",
      "´": "'",
      "`": "'",
      "[": " ",
      "]": " ",
      "|": " ",
      "/": " ",
      "#": " ",
      "→": " ",
      "←": " ",
    };
    for (const [k, v] of Object.entries(replacements)) {
      text = text.replaceAll(k, v);
    }

    text = text.replace(/[♥☆♡©\\]/g, "");

    const exprReplacements = {
      "@": " at ",
      "e.g.,": "for example, ",
      "i.e.,": "that is, ",
    };
    for (const [k, v] of Object.entries(exprReplacements)) {
      text = text.replaceAll(k, v);
    }

    text = text.replace(/ ,/g, ",");
    text = text.replace(/ \./g, ".");
    text = text.replace(/ !/g, "!");
    text = text.replace(/ \?/g, "?");
    text = text.replace(/ ;/g, ";");
    text = text.replace(/ :/g, ":");
    text = text.replace(/ '/g, "'");

    while (text.includes('""')) text = text.replace('""', '"');
    while (text.includes("''")) text = text.replace("''", "'");
    while (text.includes("``")) text = text.replace("``", "`");

    text = text.replace(/\s+/g, " ").trim();

    if (!/[.!?;:,'"'\)\]\}…。」』】〉》›»]$/.test(text)) {
      text += ".";
    }

    const safeLang = AVAILABLE_LANGS.has(lang) ? lang : "en";
    return `<${safeLang}>${text}</${safeLang}>`;
  }

  encode(text, lang) {
    const processed = this.preprocessText(text, lang);
    const len = processed.length;
    const ids = new BigInt64Array(len);
    const mask = new Float32Array(len);
    for (let j = 0; j < len; j++) {
      const cp = processed.codePointAt(j);
      const mapped = cp !== undefined && cp < this.indexer.length ? this.indexer[cp] : -1;
      ids[j] = BigInt(mapped);
      mask[j] = 1.0;
    }
    return { ids, mask, len };
  }
}

function chunkSupertonicText(text, maxLen) {
  const paragraphs = text
    .trim()
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks = [];
  for (const para of paragraphs) {
    const sentences = para
      .split(/(?<=[.!?。！？])\s*/)
      .map((s) => s.trim())
      .filter(Boolean);

    let current = "";
    for (const sentence of sentences) {
      if (sentence.length > maxLen) {
        if (current) {
          chunks.push(current.trim());
          current = "";
        }
        // Hard-split overly long sentence on spaces or commas when possible
        let remaining = sentence;
        while (remaining.length > maxLen) {
          let cut = remaining.lastIndexOf(" ", maxLen);
          if (cut < Math.floor(maxLen * 0.5)) {
            cut = remaining.lastIndexOf(",", maxLen);
          }
          if (cut < Math.floor(maxLen * 0.4)) {
            cut = maxLen;
          }
          chunks.push(remaining.slice(0, cut).trim());
          remaining = remaining.slice(cut).trim();
        }
        if (remaining) current = remaining;
      } else if ((current ? current.length + 1 : 0) + sentence.length <= maxLen) {
        current = current ? `${current} ${sentence}` : sentence;
      } else {
        if (current) chunks.push(current.trim());
        current = sentence;
      }
    }
    if (current) chunks.push(current.trim());
  }

  return chunks.length > 0 ? chunks : [text.trim()];
}

function encodeWav16Bit(samples, sampleRate) {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = samples.length * 2;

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
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  const int16 = new Int16Array(buffer, 44, samples.length);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1.0, Math.min(1.0, samples[i]));
    int16[i] = Math.floor(clamped * 32767);
  }
  return buffer;
}

async function ensureEngine() {
  if (engineInstance) return engineInstance;
  if (enginePromise) return enginePromise;

  enginePromise = (async () => {
    self.postMessage({ type: "progress", progress: 1, file: "onnxruntime-web" });
    const ort = await loadOrtRuntime();

    const [cfgs, indexer] = await Promise.all([
      loadCachedJson("onnx/tts.json"),
      loadCachedJson("onnx/unicode_indexer.json"),
    ]);

    // Known byte weights for smooth overall progress reporting (~398 MB total)
    const modelFiles = [
      { key: "dp", path: "onnx/duration_predictor.onnx", estBytes: 3_700_147 },
      { key: "textEnc", path: "onnx/text_encoder.onnx", estBytes: 36_416_150 },
      { key: "vectorEst", path: "onnx/vector_estimator.onnx", estBytes: 256_534_781 },
      { key: "vocoder", path: "onnx/vocoder.onnx", estBytes: 101_424_195 },
    ];
    const totalEst = modelFiles.reduce((sum, f) => sum + f.estBytes, 0);
    let completedBytes = 0;
    const sessions = {};

    for (const item of modelFiles) {
      let lastReport = 0;
      const bytes = await loadCachedBytes(item.path, (loaded, fileTotal) => {
        const now = Date.now();
        if (now - lastReport < 120 && loaded < fileTotal) return;
        lastReport = now;
        const pct = Math.min(
          95,
          Math.max(2, Math.round(((completedBytes + loaded) / totalEst) * 92))
        );
        self.postMessage({
          type: "progress",
          progress: pct,
          file: item.path,
          loaded: completedBytes + loaded,
          total: totalEst,
        });
      });

      completedBytes += bytes.byteLength;
      self.postMessage({
        type: "progress",
        progress: Math.min(98, Math.round((completedBytes / totalEst) * 95)),
        file: `Initializing ${item.key}...`,
        loaded: completedBytes,
        total: totalEst,
      });

      sessions[item.key] = await createSessionWithFallback(ort, bytes);
    }

    const processor = new UnicodeProcessor(indexer);
    engineInstance = {
      ort,
      cfgs,
      processor,
      dpOrt: sessions.dp,
      textEncOrt: sessions.textEnc,
      vectorEstOrt: sessions.vectorEst,
      vocoderOrt: sessions.vocoder,
      sampleRate: cfgs?.ae?.sample_rate || 44100,
    };

    self.postMessage({ type: "ready" });
    return engineInstance;
  })();

  try {
    return await enginePromise;
  } catch (err) {
    enginePromise = null;
    throw err;
  }
}

async function loadVoiceStyle(ort, styleName) {
  const safeStyle = /^[FM][1-5]$/.test(styleName) ? styleName : "F1";
  const cached = styleCache.get(safeStyle);
  if (cached) return cached;

  const styleJson = await loadCachedJson(`voice_styles/${safeStyle}.json`);
  const ttlDims = styleJson.style_ttl.dims;
  const dpDims = styleJson.style_dp.dims;

  const ttlFlat = new Float32Array(styleJson.style_ttl.data.flat(Infinity));
  const dpFlat = new Float32Array(styleJson.style_dp.data.flat(Infinity));

  const style = {
    ttl: new ort.Tensor("float32", ttlFlat, [1, ttlDims[1], ttlDims[2]]),
    dp: new ort.Tensor("float32", dpFlat, [1, dpDims[1], dpDims[2]]),
  };
  styleCache.set(safeStyle, style);
  return style;
}

async function synthesizeSegment(engine, text, lang, style, speed, totalStep) {
  const { ort, cfgs, processor, dpOrt, textEncOrt, vectorEstOrt, vocoderOrt, sampleRate } = engine;
  const { ids, mask, len } = processor.encode(text, lang);

  const textIdsTensor = new ort.Tensor("int64", ids, [1, len]);
  const textMaskTensor = new ort.Tensor("float32", mask, [1, 1, len]);

  // 1. Duration prediction
  const dpOut = await dpOrt.run({
    text_ids: textIdsTensor,
    style_dp: style.dp,
    text_mask: textMaskTensor,
  });
  const dur = Math.max(0.2, Number(dpOut.duration.data[0]) / speed);

  // 2. Text encoding
  const encOut = await textEncOrt.run({
    text_ids: textIdsTensor,
    style_ttl: style.ttl,
    text_mask: textMaskTensor,
  });
  const textEmb = encOut.text_emb;

  // 3. Initial Gaussian latent noise
  const baseChunk = cfgs.ae.base_chunk_size;
  const chunkCompress = cfgs.ttl.chunk_compress_factor;
  const latentDim = cfgs.ttl.latent_dim;
  const chunkSize = baseChunk * chunkCompress;
  const wavLen = Math.floor(dur * sampleRate);
  const latentLen = Math.max(1, Math.floor((wavLen + chunkSize - 1) / chunkSize));
  const latentDimVal = latentDim * chunkCompress;

  let xt = new Float32Array(latentDimVal * latentLen);
  for (let i = 0; i < xt.length; i++) {
    const u1 = Math.max(0.0001, Math.random());
    const u2 = Math.random();
    xt[i] = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }

  const latentMaskData = new Float32Array(latentLen).fill(1.0);
  const latentMaskTensor = new ort.Tensor("float32", latentMaskData, [1, 1, latentLen]);
  const totalStepTensor = new ort.Tensor("float32", new Float32Array([totalStep]), [1]);

  // 4. Flow-matching denoising loop
  for (let step = 0; step < totalStep; step++) {
    const stepTensor = new ort.Tensor("float32", new Float32Array([step]), [1]);
    const xtTensor = new ort.Tensor("float32", xt, [1, latentDimVal, latentLen]);
    const vecOut = await vectorEstOrt.run({
      noisy_latent: xtTensor,
      text_emb: textEmb,
      style_ttl: style.ttl,
      latent_mask: latentMaskTensor,
      text_mask: textMaskTensor,
      current_step: stepTensor,
      total_step: totalStepTensor,
    });
    xt = new Float32Array(vecOut.denoised_latent.data);
  }

  // 5. Vocoder waveform synthesis
  const finalXtTensor = new ort.Tensor("float32", xt, [1, latentDimVal, latentLen]);
  const vocOut = await vocoderOrt.run({ latent: finalXtTensor });
  const rawWav = vocOut.wav_tts.data;
  const trimmedLen = Math.min(rawWav.length, wavLen);
  return {
    samples: rawWav.subarray(0, trimmedLen),
    durationSec: trimmedLen / sampleRate,
  };
}

self.onmessage = async (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== "object") return;

  if (msg.type === "preload") {
    try {
      await ensureEngine();
    } catch (err) {
      self.postMessage({
        type: "error",
        error: err instanceof Error ? err.message : String(err),
      });
    }
    return;
  }

  if (msg.type === "synthesize") {
    const { requestId, text, styleName, lang, speed, totalStep } = msg;
    try {
      const engine = await ensureEngine();
      const style = await loadVoiceStyle(engine.ort, styleName || "F1");
      const resolvedLang = detectSupertonicLang(text || "", lang || "auto");
      const clampedSpeed = Math.min(1.6, Math.max(0.7, Number(speed) || 1.05));
      const steps = Math.min(16, Math.max(4, Number(totalStep) || DEFAULT_TOTAL_STEPS));

      const maxChunkChars = resolvedLang === "ko" || resolvedLang === "ja" ? 120 : 300;
      const chunks = chunkSupertonicText(text || "", maxChunkChars);
      const silenceSamples = Math.floor(0.25 * engine.sampleRate);

      const segments = [];
      let totalSamples = 0;

      for (let i = 0; i < chunks.length; i++) {
        const seg = await synthesizeSegment(
          engine,
          chunks[i],
          resolvedLang,
          style,
          clampedSpeed,
          steps
        );
        segments.push(seg.samples);
        totalSamples += seg.samples.length;
        if (i < chunks.length - 1) {
          totalSamples += silenceSamples;
        }
      }

      const combined = new Float32Array(totalSamples);
      let offset = 0;
      for (let i = 0; i < segments.length; i++) {
        combined.set(segments[i], offset);
        offset += segments[i].length;
        if (i < segments.length - 1) {
          offset += silenceSamples;
        }
      }

      const wavBuffer = encodeWav16Bit(combined, engine.sampleRate);
      const durationSec = combined.length / engine.sampleRate;

      self.postMessage(
        {
          type: "result",
          requestId,
          wavBuffer,
          durationSec,
          resolvedLang,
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
