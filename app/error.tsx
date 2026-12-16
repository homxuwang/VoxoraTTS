"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { reportClientError } from "@/lib/client-error-reporter";

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportClientError({
      source: "react.error_boundary",
      severity: "fatal",
      message: error.message || "React render error",
      stack: error.stack,
      component: "app/error.tsx",
      metadata: {
        digest: error.digest ?? null,
      },
    });
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600 ring-1 ring-red-200">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#0e1413]">
        页面遇到意外异常 / Something went wrong
      </h1>
      <p className="mt-2.5 text-sm leading-relaxed text-[#5c6865]">
        我们已自动记录此次错误信息以便尽快排查修复。你可以点击下方重试或返回首页。
      </p>
      {error.digest && (
        <p className="mt-2 font-mono text-[11px] text-[#85918e]">
          Error ID: {error.digest}
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0e1b1a] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#182c2a] cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重试 / Try Again
        </button>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfe3de] bg-white px-4 py-2.5 text-xs font-semibold text-[#1b2422] transition-colors hover:bg-[#f4f6f4]"
        >
          <Home className="h-3.5 w-3.5" />
          返回首页 / Home
        </Link>
      </div>
    </div>
  );
}
