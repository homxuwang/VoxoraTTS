"use client";

import { stripInlineAudioTags } from "./voices";

export type KokoroEnginePhase = "idle" | "loading" | "ready" | "error";

export interface KokoroEngineStatus {
  phase: KokoroEnginePhase;
  progress: number; // 0..100
  file?: string;
  loadedBytes?: number;
  totalBytes?: number;
  error?: string;
}

export interface BrowserKokoroResult {
  blobUrl: string;
  wavBlob: Blob;
  durationSec: number;
}

type StatusListener = (status: KokoroEngineStatus) => void;

interface PendingRequest {
  resolve: (result: BrowserKokoroResult) => void;
  reject: (err: Error) => void;
}

let worker: Worker | null = null;
let status: KokoroEngineStatus = { phase: "idle", progress: 0 };
const listeners = new Set<StatusListener>();
const pending = new Map<string, PendingRequest>();
let reqCounter = 0;

function updateStatus(next: KokoroEngineStatus) {
  status = next;
  for (const listener of listeners) {
    listener(status);
  }
}

function getWorkerUrl(): string {
  const basePath =
    process.env.NEXT_PUBLIC_STATIC_PREVIEW === "true"
      ? process.env.NEXT_PUBLIC_BASE_PATH || "/VoxoraTTS"
      : "";
  return `${basePath}/workers/kokoro-worker.mjs`;
}

function ensureWorker(): Worker {
  if (typeof window === "undefined") {
    throw new Error("Browser Kokoro TTS can only run in the browser.");
  }
  if (worker) return worker;

  const instance = new Worker(getWorkerUrl(), { type: "module" });

  instance.onmessage = (event: MessageEvent) => {
    const msg = event.data as {
      type?: string;
      requestId?: string;
      progress?: number;
      file?: string;
      loaded?: number;
      total?: number;
      wavBuffer?: ArrayBuffer;
      durationSec?: number;
      error?: string;
    };

    if (!msg || typeof msg !== "object") return;

    if (msg.type === "progress") {
      updateStatus({
        phase: "loading",
        progress: typeof msg.progress === "number" ? msg.progress : status.progress,
        file: msg.file,
        loadedBytes: msg.loaded,
        totalBytes: msg.total,
      });
      return;
    }

    if (msg.type === "ready") {
      updateStatus({
        phase: "ready",
        progress: 100,
      });
      return;
    }

    if (msg.type === "result" && msg.requestId) {
      const handler = pending.get(msg.requestId);
      if (handler && msg.wavBuffer) {
        pending.delete(msg.requestId);
        const wavBlob = new Blob([msg.wavBuffer], { type: "audio/wav" });
        const blobUrl = URL.createObjectURL(wavBlob);
        handler.resolve({
          blobUrl,
          wavBlob,
          durationSec: msg.durationSec ?? 0,
        });
      }
      return;
    }

    if (msg.type === "error") {
      const errMsg = msg.error || "Browser Kokoro synthesis failed.";
      if (status.phase === "loading") {
        updateStatus({
          phase: "error",
          progress: 0,
          error: errMsg,
        });
      }
      if (msg.requestId) {
        const handler = pending.get(msg.requestId);
        if (handler) {
          pending.delete(msg.requestId);
          handler.reject(new Error(errMsg));
        }
      }
    }
  };

  instance.onerror = (err) => {
    const errMsg = err.message || "Browser Kokoro worker crashed.";
    updateStatus({
      phase: "error",
      progress: 0,
      error: errMsg,
    });
    for (const [id, handler] of pending.entries()) {
      pending.delete(id);
      handler.reject(new Error(errMsg));
    }
    worker?.terminate();
    worker = null;
  };

  worker = instance;
  return instance;
}

export function getKokoroStatus(): KokoroEngineStatus {
  return status;
}

export function subscribeKokoroStatus(listener: StatusListener): () => void {
  listeners.add(listener);
  listener(status);
  return () => {
    listeners.delete(listener);
  };
}

export function preloadBrowserKokoro(): void {
  if (status.phase === "loading" || status.phase === "ready") return;
  const w = ensureWorker();
  updateStatus({ phase: "loading", progress: 0 });
  w.postMessage({ type: "preload" });
}

export async function synthesizeWithBrowserKokoro(params: {
  text: string;
  voiceId: string;
  speed?: number;
}): Promise<BrowserKokoroResult> {
  const cleanedText = stripInlineAudioTags(params.text).trim();
  if (!cleanedText) {
    throw new Error("Input text must not be empty.");
  }

  const w = ensureWorker();
  if (status.phase === "idle" || status.phase === "error") {
    updateStatus({ phase: "loading", progress: 0 });
  }

  const requestId = `kokoro_${Date.now()}_${++reqCounter}`;

  return new Promise<BrowserKokoroResult>((resolve, reject) => {
    pending.set(requestId, { resolve, reject });
    w.postMessage({
      type: "generate",
      requestId,
      text: cleanedText,
      voice: params.voiceId,
      speed: params.speed ?? 1.0,
    });
  });
}
