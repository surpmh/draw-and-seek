import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import sharp from "sharp";

test("seed creates extra pixel detail without changing world dimensions, including partial edge tiles", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "drawandseek-seed-test-"));
  try {
    const source = path.join(dir, "source.png");
    await sharp({ create: { width: 512, height: 384, channels: 3, background: "red" } }).png().toFile(source);
    execFileSync(process.execPath, ["--import", import.meta.resolve("tsx"), fileURLToPath(new URL("../scripts/seed-tiles.ts", import.meta.url)), source,
      "--world-width", "130", "--world-height", "97", "--pixel-ratio", "4"], { cwd: dir, stdio: "pipe" });
    const meta = JSON.parse(await readFile(path.join(dir, "data/tiles/meta.json"), "utf8"));
    assert.deepEqual(meta, { width: 130, height: 97, tileSize: 512, maxZoom: 2, baseZoom: 0 });
    const base = await readFile(path.join(dir, "data/tiles/base/2/1/0.webp"));
    const serve = await readFile(path.join(dir, "data/tiles/serve/2/1/0.webp"));
    assert.deepEqual(base, serve);
    const edge = await sharp(base).metadata();
    assert.deepEqual([edge.width, edge.height], [8, 388]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
