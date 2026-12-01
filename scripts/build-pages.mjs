import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const stashDir = path.join(root, ".pages-stash");

const serverOnlyPaths = [
  "app/api",
  "app/auth",
  "middleware.ts",
];

function moveIfExists(from, to) {
  if (!fs.existsSync(from)) return false;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.renameSync(from, to);
  return true;
}

const moved = [];

try {
  fs.rmSync(stashDir, { recursive: true, force: true });
  fs.rmSync(path.join(root, ".next"), { recursive: true, force: true });
  fs.rmSync(path.join(root, "out"), { recursive: true, force: true });

  for (const rel of serverOnlyPaths) {
    const src = path.join(root, rel);
    const dst = path.join(stashDir, rel);
    if (moveIfExists(src, dst)) {
      moved.push({ src, dst });
    }
  }

  const result = spawnSync("npx", ["next", "build"], {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      GITHUB_PAGES: "true",
      NEXT_PUBLIC_STATIC_PREVIEW: "true",
      PAGES_BASE_PATH: process.env.PAGES_BASE_PATH ?? "/VoxoraTTS",
    },
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }

  // Ensure GitHub Pages serves _next/ static assets without Jekyll stripping underscores
  fs.writeFileSync(path.join(root, "out", ".nojekyll"), "");
  console.log("Static GitHub Pages export created in ./out");
} finally {
  for (const { src, dst } of moved.reverse()) {
    moveIfExists(dst, src);
  }
  fs.rmSync(stashDir, { recursive: true, force: true });
}
