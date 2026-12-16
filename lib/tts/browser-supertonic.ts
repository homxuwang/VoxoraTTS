"use client";

import { stripInlineAudioTags } from "./voices";

export type SupertonicEnginePhase = "idle" | "loading" | "ready" | "error";

export interface SupertonicEngineStatus {
  phase: SupertonicEnginePhase;
  progress: number; // 0..100
  file?: string;
  loadedBytes?: number;
  totalBytes?: number;
  error?: string;
}

export interface BrowserSupertonicResult {
  blobUrl: string;
  wavBlob: Blob;
  durationSec: number;
  resolvedLang?: string;
}

type StatusListener = (status: SupertonicEngineStatus) => void;

interface PendingRequest {
  resolve: (result: BrowserSupertonicResult) => void;
  reject: (err: Error) => void;
}

let worker: Worker | null = null;
let status: SupertonicEngineStatus = { phase: "idle", progress: 0 };
const listeners = new Set<StatusListener>();
const pending = new Map<string, PendingRequest>();
let reqCounter = 0;

function updateStatus(next: SupertonicEngineStatus) {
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
  return `${basePath}/workers/supertonic-worker.mjs`;
}

function ensureWorker(): Worker {
  if (typeof window === "undefined") {
    throw new Error("Browser Supertonic 3 TTS can only run in the browser.");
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
      resolvedLang?: string;
      error?: string;
    };

    if (!msg || typeof msg !== "object") return;

    if (msg.type === "progress") {
      updateStatus({
        phase: "loading",
        progress:
          typeof msg.progress === "number" ? msg.progress : status.progress,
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
          resolvedLang: msg.resolvedLang,
        });
      }
      return;
    }

    if (msg.type === "error") {
      const errMsg = msg.error || "Browser Supertonic 3 synthesis failed.";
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
    const message = err.message || "Supertonic 3 Web Worker crashed.";
    updateStatus({ phase: "error", progress: 0, error: message });
    for (const [id, handler] of pending.entries()) {
      pending.delete(id);
      handler.reject(new Error(message));
    }
    worker?.terminate();
    worker = null;
  };

  worker = instance;
  return instance;
}

export function getSupertonicStatus(): SupertonicEngineStatus {
  return status;
}

export function subscribeSupertonicStatus(listener: StatusListener): () => void {
  listeners.add(listener);
  listener(status);
  return () => {
    listeners.delete(listener);
  };
}

export function preloadBrowserSupertonic(): void {
  if (status.phase === "ready" || status.phase === "loading") return;
  const w = ensureWorker();
  updateStatus({ phase: "loading", progress: 1 });
  w.postMessage({ type: "preload" });
}

export async function synthesizeWithBrowserSupertonic(params: {
  text: string;
  styleName?: string;
  lang?: string;
  speed?: number;
  totalStep?: number;
}): Promise<BrowserSupertonicResult> {
  const cleanedText = stripInlineAudioTags(params.text).trim();
  if (!cleanedText) {
    throw new Error("Please enter text to synthesize.");
  }

  const w = ensureWorker();
  if (status.phase === "idle" || status.phase === "error") {
    updateStatus({ phase: "loading", progress: 1 });
  }

  const requestId = `st3_${++reqCounter}_${Date.now()}`;
  return new Promise<BrowserSupertonicResult>((resolve, reject) => {
    pending.set(requestId, { resolve, reject });
    w.postMessage({
      type: "synthesize",
      requestId,
      text: cleanedText,
      styleName: params.styleName || "F1",
      lang: params.lang || "auto",
      speed: params.speed ?? 1.05,
      totalStep: params.totalStep ?? 8,
    });
  });
}
