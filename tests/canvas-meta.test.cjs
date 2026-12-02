const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

function fixture() {
  let meta = { width: 4096, height: 2305, tileSize: 512, maxZoom: 3 };
  let reads = 0;
  let missing = false;
  const filename = path.join(__dirname, "../lib/canvas-meta.ts");
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  vm.runInNewContext(outputText, {
    module, exports: module.exports, Buffer,
    require: () => ({ storageDownloadFresh: async () => { reads++; return missing ? null : Buffer.from(JSON.stringify(meta)); } }),
  }, { filename });
  return { read: module.exports.readTilesetMeta, reads: () => reads, upgrade: () => { meta = { ...meta, baseZoom: 3, maxZoom: 5 }; }, setMissing: (value) => { missing = value; } };
}

test("a new canvas version reloads high resolution metadata even on a warm server", async () => {
  const f = fixture();
  const before = await f.read(229);
  f.upgrade();
  assert.equal(await f.read(229), before);
  assert.equal(f.reads(), 1);
  const after = await f.read(230);
  assert.equal(after.maxZoom, 5);
  assert.equal(after.baseZoom, 3);
  assert.equal(f.reads(), 2);
});

test("parallel tile requests share metadata reads while writes can explicitly refresh", async () => {
  const f = fixture();
  const [a, b] = await Promise.all([f.read(229), f.read(229)]);
  assert.equal(a, b);
  assert.equal(f.reads(), 1);
  assert.equal(await f.read(), a);
  f.upgrade();
  assert.equal((await f.read(undefined, true)).maxZoom, 5);
  assert.equal(f.reads(), 2);
});

test("a failed metadata read can be retried without a poisoned pending cache", async () => {
  const f = fixture();
  f.setMissing(true);
  await assert.rejects(f.read(), /meta.json/);
  f.setMissing(false);
  assert.equal((await f.read()).maxZoom, 3);
  assert.equal(f.reads(), 2);
});

test("the canvas API keeps already-open legacy clients compatible while new clients opt into detail levels", async () => {
  const filename = path.join(__dirname, "../app/api/canvas/route.ts");
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  const mocks = {
    "next/server": { NextResponse: require("next/server").NextResponse },
    "@/lib/canvas-meta": {
      readCanvasStatus: async () => ({ version: 230, remainCount: 5 }),
      readTilesetMeta: async (version) => {
        assert.equal(version, 230);
        return { width: 4096, height: 2305, tileSize: 512, baseZoom: 3, maxZoom: 5 };
      },
    },
  };
  vm.runInNewContext(outputText, { module, exports: module.exports, require: (name) => mocks[name], URL }, { filename });
  for (const [query, maxZoom] of [["", 3], ["?detail=1", 5]]) {
    const response = await module.exports.GET(new Request(`https://drawandseek.test/api/canvas${query}`));
    const data = await response.json();
    assert.equal(data.maxZoom, maxZoom);
    assert.equal(data.width, 4096);
    assert.equal(data.version, 230);
    assert.equal(data.remainCount, 5);
    assert.equal(response.headers.get("cache-control"), "no-store");
  }
});
