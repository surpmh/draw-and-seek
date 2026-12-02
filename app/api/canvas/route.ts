import { NextResponse } from "next/server";
import { readTilesetMeta, readCanvasStatus } from "@/lib/canvas-meta";

export async function GET(req: Request) {
  const { version, remainCount } = await readCanvasStatus();
  const meta = await readTilesetMeta(version);
  // 이미 열려 있는 이전 클라이언트는 maxZoom을 1:1 레벨로 해석한다.
  // 고해상도 프로토콜을 요청한 새 클라이언트에만 추가 상세도 레벨을 노출한다.
  const detailed = new URL(req.url).searchParams.get("detail") === "1";
  const publicMeta = !detailed && meta.baseZoom !== undefined ? { ...meta, maxZoom: meta.baseZoom } : meta;
  // version은 그리기/찾기 직후 클라이언트 폴링(refreshUntilNewVersion)이 즉시 감지해야
  // 저장·발견한 그림이 새로고침 없이 화면에 반영된다. 캐싱하면 옛 version이 응답돼
  // 폴링이 변경을 놓치므로 절대 캐시하지 않는다.
  return NextResponse.json(
    { ...publicMeta, version, remainCount },
    { headers: { "Cache-Control": "no-store" } },
  );
}
