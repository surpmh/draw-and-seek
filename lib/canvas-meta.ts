import { storageDownloadFresh } from "./storage";

export interface TilesetMeta {
  width: number;
  height: number;
  tileSize: number;
  maxZoom: number;
  baseZoom?: number;
}

let cached: TilesetMeta | null = null;
let cachedVersion: number | undefined;
let pending: { version: number | undefined; result: Promise<TilesetMeta> } | null = null;

export async function readTilesetMeta(version?: number, fresh = false): Promise<TilesetMeta> {
  if (!fresh && cached && (version === undefined || cachedVersion === version)) return cached;
  if (!fresh && pending && pending.version === version) return pending.result;
  const result = (async () => {
    const raw = await storageDownloadFresh("tiles/meta.json");
    if (!raw) throw new Error("tiles/meta.json이 Storage에 없습니다 — npm run sync-storage 를 먼저 실행하세요");
    const meta = JSON.parse(raw.toString("utf8")) as TilesetMeta;
    cached = meta;
    cachedVersion = version;
    return meta;
  })();
  pending = { version, result };
  try {
    return await result;
  } finally {
    if (pending?.result === result) pending = null;
  }
}

/**
 * 캔버스 전역 버전 + 미발견 그림 수.
 * Supabase에서 읽되, DB 미구성 시엔 안전한 기본값으로 폴백해 타일은 계속 뜨게 한다.
 */
export async function readCanvasStatus(): Promise<{ version: number; remainCount: number }> {
  try {
    const { getServiceClient } = await import("./supabase");
    const db = getServiceClient();
    const [{ data: c }, { count }] = await Promise.all([
      db.from("canvas").select("version").eq("id", 1).maybeSingle(),
      db.from("drawings").select("id", { count: "exact", head: true }).is("found_at", null),
    ]);
    return { version: Number(c?.version ?? 1), remainCount: count ?? 0 };
  } catch {
    return { version: 1, remainCount: 0 };
  }
}
