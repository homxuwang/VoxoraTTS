"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/client-error-reporter";

export default function GlobalError({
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
      message: error.message || "Root layout render error",
      stack: error.stack,
      component: "app/global-error.tsx",
      metadata: {
        digest: error.digest ?? null,
      },
    });
  }, [error]);

  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-[#f6f7f5] text-[#0e1413] antialiased">
        <div className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
          <h1 className="text-2xl font-bold tracking-tight">
            页面遇到意外异常 / Something went wrong
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#5c6865]">
            我们已自动记录此次错误信息。你可以点击重试或刷新页面恢复使用。
          </p>
          {error.digest && (
            <p className="mt-2 font-mono text-xs text-[#85918e]">
              Error ID: {error.digest}
            </p>
          )}
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="rounded-xl bg-[#0e1b1a] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#182c2a] cursor-pointer"
            >
              重试 / Try Again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl border border-[#dfe3de] bg-white px-4 py-2.5 text-xs font-semibold text-[#1b2422] hover:bg-[#f4f6f4] cursor-pointer"
            >
              刷新页面 / Reload
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
