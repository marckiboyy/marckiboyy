/**
 * Arena geometry: board tiles + U-path, computed from the arena rectangle so
 * tiles stay near-square and boards never shrink to fit art (LAYOUT-RESPONSIVE.md).
 *
 * Player arena (bottom): spawn portal bottom-left → up the left side → across the
 * river side (top) → down the right side → crystal gate bottom-right.
 * Rival arena (top) is the vertical mirror.
 */
import { COLS, ROWS } from '../game/state';

export interface Pt { x: number; y: number }
export interface Rect { x: number; y: number; w: number; h: number }

export const PATH_RATIO = 0.62; // path width as a fraction of tile size
export const MAX_BOARD_W = 560;

export interface ArenaGeom {
  side: 0 | 1;
  rect: Rect;
  tile: number;
  pathW: number;
  board: Rect; // tile grid only
  tray: Rect; // stone tray incl. rim
  path: Pt[]; // centre line polyline
  pathLen: number;
  segLens: number[];
  spawn: Pt;
  gate: Pt;
}

export function arenaGeom(side: 0 | 1, rect: Rect): ArenaGeom {
  const maxW = Math.min(rect.w * 0.97, MAX_BOARD_W);
  const byW = maxW / (COLS + 2 * PATH_RATIO + 0.2);
  const byH = rect.h / (ROWS + PATH_RATIO + 0.75);
  const tile = Math.floor(Math.min(byW, byH));
  const pathW = Math.round(tile * PATH_RATIO);
  const bw = tile * COLS;
  const bh = tile * ROWS;
  const bx = Math.round(rect.x + (rect.w - bw) / 2);
  const pad = Math.round(tile * 0.08);
  // board sits away from the river; the path runs along the river side
  const riverSideGap = pathW + pad * 2;
  const extra = rect.h - bh - riverSideGap;
  const by = side === 0 ? Math.round(rect.y + riverSideGap + extra * 0.25) : Math.round(rect.y + extra * 0.75);
  const board = { x: bx, y: by, w: bw, h: bh };
  const tray = { x: bx - pad, y: by - pad, w: bw + pad * 2, h: bh + pad * 2 };
  const off = pad + pathW / 2 + 2;
  const left = tray.x - pathW / 2 - 2;
  const right = tray.x + tray.w + pathW / 2 + 2;
  let path: Pt[];
  if (side === 0) {
    const top = tray.y - pathW / 2 - 2;
    const bottom = Math.min(rect.y + rect.h - 4, tray.y + tray.h + off);
    path = [{ x: left, y: bottom }, { x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }];
  } else {
    const bottom = tray.y + tray.h + pathW / 2 + 2;
    const top = Math.max(rect.y + 4, tray.y - off);
    path = [{ x: left, y: top }, { x: left, y: bottom }, { x: right, y: bottom }, { x: right, y: top }];
  }
  const segLens = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y));
  return {
    side, rect, tile, pathW, board, tray, path, segLens,
    pathLen: segLens.reduce((a, b) => a + b, 0),
    spawn: path[0], gate: path[path.length - 1],
  };
}

export function pointOnPath(g: ArenaGeom, progress: number): Pt & { dir: number } {
  let d = Math.max(0, Math.min(1, progress)) * g.pathLen;
  for (let i = 0; i < g.segLens.length; i++) {
    const a = g.path[i];
    const b = g.path[i + 1];
    if (d <= g.segLens[i] || i === g.segLens.length - 1) {
      const t = g.segLens[i] ? Math.min(1, d / g.segLens[i]) : 0;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dir: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    d -= g.segLens[i];
  }
  return { ...g.gate, dir: 0 };
}

export function tileCenter(g: ArenaGeom, index: number): Pt {
  const c = index % COLS;
  const r = Math.floor(index / COLS);
  // rival board is mirrored so its "front row" faces the river too
  const row = g.side === 0 ? r : ROWS - 1 - r;
  return { x: g.board.x + (c + 0.5) * g.tile, y: g.board.y + (row + 0.5) * g.tile };
}

export function tileAt(g: ArenaGeom, x: number, y: number): number | null {
  const c = Math.floor((x - g.board.x) / g.tile);
  const r0 = Math.floor((y - g.board.y) / g.tile);
  if (c < 0 || c >= COLS || r0 < 0 || r0 >= ROWS) return null;
  const r = g.side === 0 ? r0 : ROWS - 1 - r0;
  return r * COLS + c;
}
