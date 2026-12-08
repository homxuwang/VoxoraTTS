/**
 * Browser-local Kokoro-82M TTS Web Worker.
 *
 * Runs 100% client-side using `kokoro-js` (Transformers.js + ONNX Runtime Web)
 * with quantized `q8` weights (~92 MB, downloaded once and cached in Browser Cache Storage).
 *
 * Zero server cost, zero Cloudflare Worker bundle bloat, zero text sent to any server.
 */

const KOKORO_CDN_URLS = [
  "https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js",
  "https://unpkg.com/kokoro-js@1.2.1/dist/kokoro.web.js",
];

const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
const SAMPLE_RATE = 24000;

let ttsInstance = null;
let loadPromise = null;

async function importKokoroModule() {
  let lastErr = null;
  for (const url of KOKORO_CDN_URLS) {
    try {
      return await import(url);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Failed to load kokoro-js from CDN.");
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
