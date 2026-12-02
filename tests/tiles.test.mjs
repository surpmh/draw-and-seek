import assert from "node:assert/strict";
import { test } from "node:test";
import { levelForScale, visibleTiles, worldPerLevelPx } from "../lib/tiles.ts";
import { tilesForBbox } from "../lib/composite.ts";

const legacy = { width: 4096, height: 2305, tileSize: 512, maxZoom: 3 };
const high = { ...legacy, baseZoom: 3, maxZoom: 5 };

test("fractional zoom uses a sufficiently detailed tile instead of stretching a lower level", () => {
  assert.equal(levelForScale(.5, 3), 2);
  assert.equal(levelForScale(.5001, 3), 3);
  assert.equal(levelForScale(.75, 3), 3);
  assert.equal(levelForScale(.01, 3), 0);
  assert.equal(levelForScale(8, 3), 3);
});

test("Retina displays and extra detail levels select enough image pixels per screen pixel", () => {
  assert.equal(levelForScale(.5, 5, 3, 2), 3);
  assert.equal(levelForScale(1, 5, 3, 2), 4);
  assert.equal(levelForScale(1.01, 5, 3), 4);
  assert.equal(levelForScale(2.1, 5, 3), 5);
  assert.equal(levelForScale(3, 5, 3, 2), 5);
});

test("adding detail levels preserves existing world coordinates and old tile grids", () => {
  const view = { x: -300, y: -400, s: 1 };
  assert.deepEqual(visibleTiles(view, 800, 600, high, 3), visibleTiles(view, 800, 600, legacy, 3));
  assert.equal(worldPerLevelPx(3, legacy), 1);
  assert.equal(worldPerLevelPx(3, high), 1);
  assert.equal(worldPerLevelPx(5, high), .25);
  const oldTiles = tilesForBbox({ x: 500, y: 500, w: 24, h: 24 }, legacy);
  const newTiles = tilesForBbox({ x: 500, y: 500, w: 24, h: 24 }, high);
  assert.deepEqual(newTiles.filter((t) => t.z <= 3), oldTiles);
  assert.deepEqual(newTiles.filter((t) => t.z === 5), [
    { z: 5, tx: 3, ty: 3 }, { z: 5, tx: 4, ty: 3 },
    { z: 5, tx: 3, ty: 4 }, { z: 5, tx: 4, ty: 4 },
  ]);
});

test("high resolution edge tiles fit the same canvas without gaps or coordinate expansion", () => {
  const tiles = visibleTiles({ x: -3996, y: -2255, s: 1 }, 100, 50, high, 5);
  assert.deepEqual(tiles.at(-1), { z: 5, tx: 31, ty: 18, left: 3968, top: 2304, w: 128, h: 1 });
  for (const t of tiles) {
    assert.ok(t.left + t.w <= high.width);
    assert.ok(t.top + t.h <= high.height);
  }
});
