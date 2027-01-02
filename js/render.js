/** MkMk Street — ボード描画 */

import { AREA_META, SUIT_LABELS, getAreaCode } from './board.js';
import { getCharacter } from './characters.js';
import { boardFrameIndex, frameCell, poseForAction, SHEET_COLS, SHEET_ROWS } from './charSprites.js';
import { speechFontPx, wrapSpeechLines, speechBubbleSize } from './speechBubble.js';
import {
  calcToll,
  getRemainingInvest,
  hasAreaMonopoly,
  getPlayerAreaCount,
  getAreaShops,
  getTollMulti,
  getForwardNexts,
  getLandingCandidates,
} from './engine.js';

const TYPE_ICON = {
  bank: '銀',
  shop: '',
  mark: '',
  rest: '休',
  holiday: '休',
  minigame: '遊',
  event: '！',
  scratch: '削',
  chance: '？',
  stockbroker: '株',
  lucky: '★',
  rollon: '再',
  suit_fill: 'Ｗ',
  junction: '岐',
  warp: '転',
  warp_random: 'ら',
  switch: '切',
  nudge: '催',
  shaft: '井',
  pit: '坑',
  ore: '鉱',
  potion: '薬',
  gate: '門',
};

const MINIGAME_ICON = {
  guess_dice: '賽',
  high_low: '高',
  coin: '貨',
  slot: 'ス',
  dice_battle: '戦',
  horse_race: '馬',
  rps_duel: '拳',
  roulette: '輪',
  heist: '金庫',
  balloon_dash: '球',
  memory_match: '記',
  silent_bid: '札',
  push_pull: '押',
  divide_pool: '配',
  target_roulette: '的',
  hot_potato: '禁',
};

/**
 * 盤面まわりのUI（検査パネル・分岐レール・フィード等）を避ける余白。
 * left は最初から右寄せ気味にし、出来事フィード展開時は実測でさらに広げる。
 */
const UI_INSETS_BASE = { top: 56, right: 88, bottom: 64, left: 200 };
const FEED_CLEAR_PAD = 40;
const ZOOM_MIN = 0.65;
const ZOOM_MAX_DESKTOP = 3.4;
/** 平面の真上表示。全体が収まる倍率を 1 とする */
const ZOOM_DEFAULT = 1;
/** スマホはデスクトップの2倍まで拡大可 */
const ZOOM_MAX_MOBILE = ZOOM_MAX_DESKTOP * 2;
const ZOOM_STEP = 0.15;
/** タッチ端末／ごく狭い幅。PCの縮小ウィンドウはデスクトップ拡大上限のまま */
const MOBILE_ZOOM_MQ = '(max-width: 900px) and (hover: none), (max-width: 640px)';

function isMobileZoomUi() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia(MOBILE_ZOOM_MQ).matches;
}

function getZoomMax() {
  return isMobileZoomUi() ? ZOOM_MAX_MOBILE : ZOOM_MAX_DESKTOP;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let anim = {
    pulse: 0,
    /** @type {Record<number, {fromId:number,toId:number,start:number,dur:number}>} */
    moves: {},
    /** @type {Record<number, {fromId:number,toId:number,start:number,dur:number,color?:string}>} */
    warps: {},
    /**
     * 論理座標が先に更新されても、見た目をこのマスに留める（ワープ前の瞬間移動防止）。
     * @type {Record<number, number>}
     */
    holds: {},
    /** @type {Record<number, {fromCol:number,fromRow:number,toCol:number,toRow:number,start:number,dur:number}>} */
    tileSlides: {},
    diceSpin: 0,
  };
  let raf = 0;
  let layout = { size: 40, ox: 0, oy: 0, fit: 40, zoom: 1 };
  /** 株購入中に盤面で強調するエリア番号（null=特定エリアなし＝通常表示のまま） */
  let stockHighlightArea = null;
  let stockHighlightMode = false;
  /** 増資選択中に強調する店ID（出目ハイライトとは別色） */
  let investHighlightShopId = null;
  /** 指名買収など候補店の輪郭強調（Set / 配列 / null） */
  let shopPickIds = null;
  /** 出目ネタバレ防止中は着地候補を出さない */
  let hideDiceResult = false;
  /** 全体フィット相当が 1。既定は周囲アップ */
  let userZoom = ZOOM_DEFAULT;
  let panX = 0;
  let panY = 0;
  let followOn = false;
  /** @type {Record<number, HTMLImageElement>} */
  const spriteCache = {};
  /** @type {Record<number, {key:string, until:number}>} */
  const poses = {};
  /** 1マスごとの移動の切れ目でも歩行を途切れさせない */
  const walkUntil = {};
  const WALK_CHAIN_MS = 180;
  /** @type {Record<number, {text:string, until:number}>} */
  const speeches = {};
  /** フィード開閉で left inset が変わったときの再フィット用 */
  let lastInsetLeft = UI_INSETS_BASE.left;

  /** 出来事フィードを避けてマップをずらすための実測 insets */
  function currentUiInsets() {
    const board = canvas.parentElement;
    const br = board?.getBoundingClientRect();
    const viewW = br?.width || canvas.clientWidth || 640;
    // 狭い画面では常時シフトを弱め、広い画面ではフィード列ぶん右へ寄せる
    const baseLeft = viewW < 560 ? 88 : viewW < 820 ? 140 : UI_INSETS_BASE.left;
    const insets = { ...UI_INSETS_BASE, left: baseLeft };
    const wrap = document.getElementById('event-feed-wrap');
    if (!wrap || wrap.classList.contains('feed-collapsed') || wrap.hidden) {
      return insets;
    }
    if (!br) {
      insets.left = Math.max(insets.left, Math.min(272, Math.floor(viewW * 0.45)));
      return insets;
    }
    const fr = wrap.getBoundingClientRect();
    if (fr.width < 8 || fr.height < 8) return insets;
    const clearLeft = Math.ceil(fr.right - br.left + FEED_CLEAR_PAD);
    // 盤面が潰れすぎないよう、ビュー幅の半分までに抑える
    const maxLeft = Math.max(insets.left, Math.floor(br.width * 0.5));
    insets.left = Math.min(Math.max(insets.left, clearLeft), maxLeft);
    return insets;
  }

  function resize() {
    const parent = canvas.parentElement;
    const w = parent?.clientWidth || 640;
    const h = parent?.clientHeight || 640;
    // 端末の画素密度で描き直し、拡大時にキャンバスを引き伸ばさない
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (userZoom <= 1.001) {
      panX = 0;
      panY = 0;
    }
  }

  function clampZoom(z) {
    return Math.max(ZOOM_MIN, Math.min(getZoomMax(), z));
  }

  /** UI余白を除いた領域に全体が収まるセルサイズ */
  function perspScale() {
    return 1;
  }

  /** 平面座標。ox,oy は盤の左上で、返す値はマス中心までの相対位置 */
  function isoRel(col, row, size, rows = layout.rows || 1, cols = layout.cols || 1, elev = 0) {
    return {
      x: (col + 0.5) * size,
      y: (row + 0.5) * size - elev * size,
      scale: 1,
    };
  }

  function isoBoardBox(g, size) {
    const rows = g.rows || 1;
    const cols = g.cols || 1;
    return { minX: 0, maxX: cols * size, minY: 0, maxY: rows * size, w: cols * size, h: rows * size };
  }

  function fitCellSize(g, viewW, viewH, insets = currentUiInsets()) {
    const availW = Math.max(80, viewW - insets.left - insets.right);
    const availH = Math.max(80, viewH - insets.top - insets.bottom);
    return Math.min(availW / Math.max(1, g.cols), availH / Math.max(1, g.rows));
  }

  function clampPan(g, viewW, viewH, size, ox, oy, insets = currentUiInsets()) {
    const boardW = size * g.cols;
    const boardH = size * g.rows;
    const minOx = Math.min(insets.left, viewW - insets.right - boardW);
    const maxOx = Math.max(insets.left, viewW - insets.right - boardW);
    const minOy = Math.min(insets.top, viewH - insets.bottom - boardH);
    const maxOy = Math.max(insets.top, viewH - insets.bottom - boardH);
    return {
      ox: Math.min(Math.max(minOx, maxOx), Math.max(Math.min(minOx, maxOx), ox)),
      oy: Math.min(Math.max(minOy, maxOy), Math.max(Math.min(minOy, maxOy), oy)),
    };
  }

  function computeLayout(g, viewW, viewH) {
    if (!g) return { size: 40, ox: 0, oy: 0, fit: 40, zoom: userZoom };
    const insets = currentUiInsets();
    if (insets.left !== lastInsetLeft) {
      lastInsetLeft = insets.left;
      if (userZoom <= 1.001) {
        panX = 0;
        panY = 0;
      }
    }
    const fit = fitCellSize(g, viewW, viewH, insets);
    const size = fit * userZoom;
    const boardW = size * g.cols;
    const boardH = size * g.rows;
    const contentW = viewW - insets.left - insets.right;
    const contentH = viewH - insets.top - insets.bottom;
    const ox0 = insets.left + (contentW - boardW) / 2 + panX;
    const oy0 = insets.top + (contentH - boardH) / 2 + panY;
    const clamped = clampPan(g, viewW, viewH, size, ox0, oy0, insets);
    return { size, ox: clamped.ox, oy: clamped.oy, fit, zoom: userZoom, rows: g.rows, cols: g.cols };
  }

  /** draw で更新。ズーム操作のアンカー計算に使う */
  let lastGame = null;

  function getZoom() {
    return userZoom;
  }

  function setZoom(z, anchorX, anchorY) {
    const viewW = canvas.clientWidth;
    const viewH = canvas.clientHeight;
    const next = clampZoom(Number(z) || 1);
    const g = lastGame;
    const ax = anchorX == null ? viewW / 2 : anchorX;
    const ay = anchorY == null ? viewH / 2 : anchorY;

    if (!g) {
      userZoom = next <= 1.001 ? 1 : next;
      if (userZoom === 1) {
        panX = 0;
        panY = 0;
      }
      return userZoom;
    }

    followOn = false;
    const before = computeLayout(g, viewW, viewH);
    const grid = screenToGrid(ax, ay, before);

    userZoom = next <= 1.001 ? 1 : next;
    if (userZoom === 1) {
      panX = 0;
      panY = 0;
      return userZoom;
    }
    const after = computeLayout(g, viewW, viewH);
    const rel = isoRel(grid.col, grid.row, after.size, after.rows, after.cols);
    panX += ax - (after.ox + rel.x);
    panY += ay - (after.oy + rel.y);
    return userZoom;
  }

  /** 画面座標を盤の格子座標へ戻す（ズームのマウス中心用） */
  function screenToGrid(sx, sy, lay) {
    return {
      col: lay.size > 0 ? (sx - lay.ox) / lay.size - 0.5 : 0,
      row: lay.size > 0 ? (sy - lay.oy) / lay.size - 0.5 : 0,
    };
  }

  function zoomBy(delta, anchorX, anchorY) {
    return setZoom(userZoom + delta, anchorX, anchorY);
  }

  function zoomIn(anchorX, anchorY) {
    return zoomBy(ZOOM_STEP, anchorX, anchorY);
  }

  function zoomOut(anchorX, anchorY) {
    return zoomBy(-ZOOM_STEP, anchorX, anchorY);
  }

  function zoomFit() {
    userZoom = 1;
    panX = 0;
    panY = 0;
    followOn = false;
    return userZoom;
  }

  function focusFollow() {
    followOn = false;
    userZoom = 1;
    panX = 0;
    panY = 0;
    return userZoom;
  }

  function isoPoint(col, row, hop, size, ox, oy) {
    const rel = isoRel(col, row, size, layout.rows, layout.cols);
    return { x: ox + rel.x, y: oy + rel.y - hop * size * (rel.scale || 1), scale: rel.scale || 1 };
  }

  function tilePoly(col, row, hop, size, ox, oy, inset = 0) {
    const rows = layout.rows || 1;
    const cols = layout.cols || 1;
    const k = inset > 0 ? Math.max(0.7, 1 - inset / Math.max(8, size * 0.45)) : 1;
    const half = 0.5 * k;
    const hopElev = hop * 0.35;
    const corner = (c, r) => {
      const p = isoRel(c, r, size, rows, cols, hopElev);
      return { x: ox + p.x, y: oy + p.y };
    };
    return {
      tl: corner(col - half, row - half),
      tr: corner(col + half, row - half),
      br: corner(col + half, row + half),
      bl: corner(col - half, row + half),
    };
  }

  function footPoint(col, row, hop, size, ox, oy) {
    const poly = tilePoly(col, row, hop, size, ox, oy, 0);
    return {
      x: (poly.tl.x + poly.tr.x) / 2,
      y: (poly.bl.y + poly.br.y) / 2 - size * 0.04,
      scale: 1,
    };
  }

  function uvPoint(poly, u, v) {
    const tx = poly.tl.x + (poly.tr.x - poly.tl.x) * u;
    const ty = poly.tl.y + (poly.tr.y - poly.tl.y) * u;
    const bx = poly.bl.x + (poly.br.x - poly.bl.x) * u;
    const by = poly.bl.y + (poly.br.y - poly.bl.y) * u;
    return { x: tx + (bx - tx) * v, y: ty + (by - ty) * v };
  }

  let activePoly = null;

  function diamondPath(_cx, _cy, _size, inset = 0) {
    const poly = activePoly;
    if (!poly) return;
    const x = Math.min(poly.tl.x, poly.bl.x) + inset;
    const y = Math.min(poly.tl.y, poly.tr.y) + inset;
    const w = Math.max(poly.tr.x, poly.br.x) - Math.min(poly.tl.x, poly.bl.x) - inset * 2;
    const h = Math.max(poly.bl.y, poly.br.y) - Math.min(poly.tl.y, poly.tr.y) - inset * 2;
    roundRect(ctx, x, y, w, h, Math.max(2, layout.size * 0.04));
    return;
    const c = {
      x: (poly.tl.x + poly.tr.x + poly.br.x + poly.bl.x) / 4,
      y: (poly.tl.y + poly.tr.y + poly.br.y + poly.bl.y) / 4,
    };
    const k = inset > 0 ? Math.max(0.72, 1 - inset / Math.max(8, layout.size * 0.5)) : 1;
    const pt = (p) => ({ x: c.x + (p.x - c.x) * k, y: c.y + (p.y - c.y) * k });
    const a = pt(poly.tl);
    const b = pt(poly.tr);
    const d = pt(poly.br);
    const e = pt(poly.bl);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(d.x, d.y);
    ctx.lineTo(e.x, e.y);
    ctx.closePath();
  }

  function fillShopPatternOnTile(poly, meta) {
    if (!meta || !poly) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(poly.tl.x, poly.tl.y);
    ctx.lineTo(poly.tr.x, poly.tr.y);
    ctx.lineTo(poly.br.x, poly.br.y);
    ctx.lineTo(poly.bl.x, poly.bl.y);
    ctx.closePath();
    ctx.clip();
    const ink = meta.patternInk || 'rgba(255,255,255,0.35)';
    const pat = meta.pattern || 'check';
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.5;
    const N = 5;
    if (pat === 'check') {
      for (let iy = 0; iy < N; iy++) {
        for (let ix = 0; ix < N; ix++) {
          if ((ix + iy) % 2) continue;
          const p00 = uvPoint(poly, ix / N, iy / N);
          const p10 = uvPoint(poly, (ix + 1) / N, iy / N);
          const p11 = uvPoint(poly, (ix + 1) / N, (iy + 1) / N);
          const p01 = uvPoint(poly, ix / N, (iy + 1) / N);
          ctx.beginPath();
          ctx.moveTo(p00.x, p00.y);
          ctx.lineTo(p10.x, p10.y);
          ctx.lineTo(p11.x, p11.y);
          ctx.lineTo(p01.x, p01.y);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else if (pat === 'stripe') {
      ctx.lineWidth = 2;
      for (let i = 0; i <= N; i++) {
        const a = uvPoint(poly, i / N, 0);
        const b = uvPoint(poly, Math.min(1, i / N + 0.18), 1);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    } else if (pat === 'dots') {
      for (let iy = 0; iy < 4; iy++) {
        for (let ix = 0; ix < 4; ix++) {
          const p = uvPoint(poly, (ix + 0.5) / 4, (iy + 0.5) / 4);
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      ctx.lineWidth = 1.2;
      for (let i = 1; i < 4; i++) {
        const a = uvPoint(poly, i / 4, 0);
        const b = uvPoint(poly, i / 4, 1);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        const c = uvPoint(poly, 0, i / 4);
        const d = uvPoint(poly, 1, i / 4);
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function spriteFor(charId) {
    const ch = getCharacter(charId);
    if (!spriteCache[ch.id]) {
      const img = new Image();
      img.src = ch.sprite;
      spriteCache[ch.id] = img;
    }
    return spriteCache[ch.id];
  }

  function showSpeech(playerId, text, ms = 3200) {
    if (playerId == null || !text) return;
    speeches[playerId] = { text: String(text), until: performance.now() + ms };
  }

  function setPose(playerId, action, ms = 2400) {
    if (playerId == null) return;
    poses[playerId] = { key: poseForAction(action), until: performance.now() + ms };
  }

  function markWalking(playerId, dur) {
    if (playerId == null) return;
    const until = performance.now() + Math.max(0, Number(dur) || 0) + WALK_CHAIN_MS;
    walkUntil[playerId] = Math.max(walkUntil[playerId] || 0, until);
  }

  function endWalk(playerId) {
    if (playerId == null) {
      for (const key of Object.keys(walkUntil)) delete walkUntil[key];
      return;
    }
    delete walkUntil[playerId];
  }

  function isWalking(playerId) {
    if (anim.moves[playerId] || anim.warps[playerId]) return true;
    const until = walkUntil[playerId];
    if (!until) return false;
    if (until > performance.now()) return true;
    delete walkUntil[playerId];
    return false;
  }

  function diceOverlayOpen() {
    const overlay = document.getElementById('dice-overlay');
    return !!(overlay && !overlay.hidden);
  }

  function drawSpeechBubble(p, pos, sprH, viewW, viewH) {
    const sp = speeches[p.id];
    if (!sp) return;
    const now = performance.now();
    // サイコロ演出中は残り時間を止め、閉じたあとも読めるようにする
    if (diceOverlayOpen()) sp.until = Math.max(sp.until, now + 2200);
    if (sp.until <= now) {
      delete speeches[p.id];
      return;
    }
    const fontPx = speechFontPx(layout.size);
    ctx.font = `700 ${fontPx}px "Zen Kaku Gothic New", sans-serif`;
    const maxTextW = Math.max(72, Math.min(viewW * 0.42, layout.size * 3.2));
    const measure = (s) => ctx.measureText(s).width;
    const lines = wrapSpeechLines(sp.text, measure, maxTextW, 3);
    const box = speechBubbleSize(lines, fontPx, measure);
    let bx = pos.x - box.width / 2;
    let by = pos.y - sprH - box.height - 6;
    if (by < 4) by = pos.y + 8;
    bx = Math.max(4, Math.min(viewW - box.width - 4, bx));
    by = Math.max(4, Math.min(viewH - box.height - 4, by));
    ctx.fillStyle = 'rgba(255,252,240,0.96)';
    roundRect(ctx, bx, by, box.width, box.height, Math.min(10, box.height / 2));
    ctx.fill();
    ctx.strokeStyle = p.color || '#333';
    ctx.lineWidth = Math.max(1.5, fontPx * 0.08);
    ctx.stroke();
    ctx.fillStyle = '#2a2118';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, i) => {
      const ty = by + box.padY + box.lineH * i + box.lineH / 2;
      ctx.fillText(line, bx + box.width / 2, ty);
    });
  }

  function panBy(dx, dy) {
    if (userZoom <= 1.001) return;
    panX += dx;
    panY += dy;
    if (!lastGame) return;
    const viewW = canvas.clientWidth;
    const viewH = canvas.clientHeight;
    const insets = currentUiInsets();
    followOn = false;
    const lay = computeLayout(lastGame, viewW, viewH);
    panX += dx;
    panY += dy;
  }

  function getLayout() {
    return { ...layout, insets: currentUiInsets() };
  }

  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  /** スイッチで動くマスの見た目座標（アニメ中は補間）。完了分の掃除は draw 末尾で行う */
  function visualGridPos(n) {
    const slide = anim.tileSlides[n.id];
    if (!slide) return { col: n.col, row: n.row, hop: 0 };
    const t = Math.min(1, (performance.now() - slide.start) / slide.dur);
    const ease = easeInOut(t);
    const hop = t >= 1 ? 0 : Math.sin(Math.PI * ease) * 0.18;
    if (t >= 1) return { col: n.col, row: n.row, hop: 0 };
    if (slide.motion === 'rotate' && slide.pivot) {
      const ang0 = Math.atan2(slide.fromRow - slide.pivot.row, slide.fromCol - slide.pivot.col);
      const ang1 = Math.atan2(slide.toRow - slide.pivot.row, slide.toCol - slide.pivot.col);
      let dAng = ang1 - ang0;
      const dir = slide.rotateDir >= 0 ? 1 : -1;
      if (dir > 0) {
        while (dAng < 0) dAng += Math.PI * 2;
        while (dAng >= Math.PI * 2) dAng -= Math.PI * 2;
      } else {
        while (dAng > 0) dAng -= Math.PI * 2;
        while (dAng <= -Math.PI * 2) dAng += Math.PI * 2;
      }
      // 90°回転を想定。ほぼ0なら明示的に ±π/2
      if (Math.abs(dAng) < 1e-6) dAng = dir * (Math.PI / 2);
      const r0 = Math.hypot(slide.fromCol - slide.pivot.col, slide.fromRow - slide.pivot.row);
      const r1 = Math.hypot(slide.toCol - slide.pivot.col, slide.toRow - slide.pivot.row);
      const ang = ang0 + dAng * ease;
      // 弧の途中で少し外側へ膨らませ、回転感を強調
      const bulge = Math.sin(Math.PI * ease) * 0.35;
      const r = r0 + (r1 - r0) * ease + bulge;
      return {
        col: slide.pivot.col + Math.cos(ang) * r,
        row: slide.pivot.row + Math.sin(ang) * r,
        hop: hop + bulge * 0.15,
      };
    }
    return {
      col: slide.fromCol + (slide.toCol - slide.fromCol) * ease,
      row: slide.fromRow + (slide.toRow - slide.fromRow) * ease,
      hop,
    };
  }

  function pruneFinishedTileSlides() {
    const now = performance.now();
    for (const id of Object.keys(anim.tileSlides)) {
      const s = anim.tileSlides[id];
      if (!s || now - s.start >= s.dur) delete anim.tileSlides[id];
    }
  }

  function nodeCenter(g, nodeId) {
    const n = g.map.find((x) => x.id === nodeId);
    if (!n) return null;
    const vg = visualGridPos(n);
    return isoPoint(vg.col, vg.row, vg.hop, layout.size, layout.ox, layout.oy);
  }

  function tokenAnchor(g, nodeId) {
    const n = g.map.find((x) => x.id === nodeId);
    if (!n) return null;
    const vg = visualGridPos(n);
    return footPoint(vg.col, vg.row, vg.hop, layout.size, layout.ox, layout.oy);
  }

  /** 2マス間の向き（ラジアン）。同一点なら null */
  function angleBetweenIds(g, fromId, toId) {
    const a = nodeCenter(g, fromId);
    const b = nodeCenter(g, toId);
    if (!a || !b) return null;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (Math.hypot(dx, dy) < 0.5) return null;
    return Math.atan2(dy, dx);
  }

  /**
   * コマが進める方向の角度一覧。
   * 移動／ワープ中は行き先のみ、停止中は後退を除く全前進先。
   * @returns {number[]}
   */
  function tokenFacingAngles(g, p) {
    const mv = anim.moves[p.id];
    if (mv) {
      const a = angleBetweenIds(g, mv.fromId, mv.toId);
      return a == null ? [] : [a];
    }
    const wv = anim.warps[p.id];
    if (wv && warpProgress(wv) < 0.92) {
      const a = angleBetweenIds(g, wv.fromId, wv.toId);
      return a == null ? [] : [a];
    }
    // 分岐待ちは選択肢すべて
    if (
      g.phase === 'await_fork'
      && g.pending?.type === 'fork'
      && g.currentPlayerIdx === p.id
      && Array.isArray(g.pending.options)
    ) {
      const angles = [];
      for (const opt of g.pending.options) {
        const a = angleBetweenIds(g, p.pos, opt.id);
        if (a != null) angles.push(a);
      }
      return uniqueAngles(angles);
    }
    const nextIds = getForwardNexts(g, p.pos, p.prevPos);
    const angles = [];
    for (const nid of nextIds) {
      const a = angleBetweenIds(g, p.pos, nid);
      if (a != null) angles.push(a);
    }
    return uniqueAngles(angles);
  }

  /** ほぼ同じ向きを1本にまとめる */
  function uniqueAngles(angles) {
    const out = [];
    for (const a of angles) {
      if (!Number.isFinite(a)) continue;
      if (out.some((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.18)) continue;
      out.push(a);
    }
    return out;
  }

  /** コマ先端の向き矢印（白＋プレイヤー色）。scale で複数本時に少し小さくする */
  function drawFacingChevron(x, y, rad, angle, color, emphasize, scale = 1) {
    if (angle == null || !Number.isFinite(angle)) return;
    const s = Math.max(0.55, Math.min(1, scale));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const tip = rad * (emphasize ? 1.85 : 1.65) * s;
    const base = rad * 0.25 * s;
    const half = rad * (emphasize ? 0.62 : 0.52) * s;
    ctx.beginPath();
    ctx.moveTo(tip, 0);
    ctx.lineTo(base, -half);
    ctx.lineTo(base, half);
    ctx.closePath();
    ctx.fillStyle = '#fffef5';
    ctx.globalAlpha = emphasize ? 0.98 : 0.9;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color || '#ffe08a';
    ctx.lineWidth = (emphasize ? 2.2 : 1.6) * s;
    ctx.stroke();
    // 内側の色チップで自分の向きと分かりやすく
    ctx.beginPath();
    ctx.moveTo(tip - rad * 0.22 * s, 0);
    ctx.lineTo(base + rad * 0.12 * s, -half * 0.45);
    ctx.lineTo(base + rad * 0.12 * s, half * 0.45);
    ctx.closePath();
    ctx.fillStyle = color || '#ffe08a';
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /** 移動中の最終着地候補（出目ネタバレ中は空） */
  function landingCandidateSet(g) {
    if (hideDiceResult || !g?.move) return null;
    const cur = g.players?.[g.currentPlayerIdx];
    if (!cur || cur.bankrupt) return null;
    const left = g.phase === 'await_fork' && g.pending?.stepsLeft != null
      ? Number(g.pending.stepsLeft)
      : Number(g.move.stepsLeft);
    if (!Number.isFinite(left) || left <= 0) return null;
    const ids = getLandingCandidates(g, cur.pos, cur.prevPos, left);
    if (!ids.length) return null;
    return new Set(ids);
  }

  /** 着地候補マスを強調（ハイライト縁のみ） */
  function drawLandingCandidateMarks(g, landSet) {
    if (!landSet?.size) return;
    const { size } = layout;
    const pulse = 0.55 + Math.sin(anim.pulse) * 0.2;
    for (const n of g.map) {
      if (!landSet.has(n.id)) continue;
      const vg = visualGridPos(n);
      activePoly = tilePoly(vg.col, vg.row, vg.hop, size, layout.ox, layout.oy, 0);
      ctx.save();
      ctx.globalAlpha = 0.7 + pulse * 0.25;
      ctx.strokeStyle = '#5ef0c8';
      ctx.lineWidth = Math.max(3, size * 0.08);
      diamondPath(0, 0, size, size * 0.06);
      ctx.stroke();
      ctx.restore();
    }
  }

  /** 手番プレイヤーの次の進み先マスを薄く示す */
  function drawForwardHeadingHints(g) {
    const cur = g.players?.[g.currentPlayerIdx];
    if (!cur || cur.bankrupt) return;
    if (anim.warps[cur.id]) return;

    let nextIds = [];
    const mv = anim.moves[cur.id];
    if (mv) {
      nextIds = [mv.toId];
    } else if (g.phase === 'await_fork' && Array.isArray(g.pending?.options)) {
      nextIds = g.pending.options.map((o) => o.id).filter((id) => id != null);
    } else if (g.phase === 'await_roll' || g.phase === 'moving') {
      nextIds = getForwardNexts(g, cur.pos, cur.prevPos);
    }
    if (!nextIds.length) return;

    const from = nodeCenter(g, mv ? mv.fromId : cur.pos);
    if (!from) return;
    const size = layout.size;
    const pulse = 0.45 + Math.sin(anim.pulse) * 0.2;

    for (const nid of nextIds) {
      const to = nodeCenter(g, nid);
      if (!to) continue;
      ctx.save();
      ctx.strokeStyle = cur.color || '#ffe08a';
      ctx.globalAlpha = pulse * 0.85;
      ctx.lineWidth = Math.max(2.5, size * 0.06);
      ctx.setLineDash([Math.max(4, size * 0.12), Math.max(4, size * 0.1)]);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // 行き先マスの縁
      const n = g.map.find((x) => x.id === nid);
      if (n) {
        const vg = visualGridPos(n);
        activePoly = tilePoly(vg.col, vg.row, vg.hop, size, layout.ox, layout.oy, 0);
        ctx.globalAlpha = 0.35 + Math.sin(anim.pulse) * 0.15;
        ctx.strokeStyle = cur.color || '#ffe08a';
        ctx.lineWidth = 3;
        diamondPath(0, 0, size, size * 0.08);
        ctx.stroke();
      }

      // 線先の矢印
      const ang = Math.atan2(to.y - from.y, to.x - from.x);
      const ah = size * 0.16;
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = cur.color || '#ffe08a';
      ctx.translate(to.x, to.y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(ah * 0.15, 0);
      ctx.lineTo(-ah * 0.55, -ah * 0.4);
      ctx.lineTo(-ah * 0.55, ah * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /** コマ移動アニメを予約。完了後は to にホールド（論理座標が先に進んでも瞬間移動しない） */
  function animateToken(playerId, fromId, toId, dur = 380) {
    delete anim.warps[playerId];
    anim.moves[playerId] = {
      fromId,
      toId,
      start: performance.now(),
      dur,
    };
    if (toId != null) anim.holds[playerId] = toId;
    markWalking(playerId, dur);
  }

  /** 見た目だけ指定マスに固定（スクラッチ結果中など、ワープ演出前） */
  function holdToken(playerId, nodeId) {
    if (playerId == null || nodeId == null) return;
    delete anim.moves[playerId];
    delete anim.warps[playerId];
    anim.holds[playerId] = nodeId;
  }

  function clearTokenHold(playerId) {
    if (playerId == null) {
      anim.holds = {};
      return;
    }
    delete anim.holds[playerId];
  }

  /** スイッチで動くマスのスライド／回転（from/to はグリッド座標） */
  function animateTileSlide(nodeId, from, to, dur = 780, opts = {}) {
    if (!from || !to || nodeId == null) return;
    anim.tileSlides[nodeId] = {
      fromCol: from.col,
      fromRow: from.row,
      toCol: to.col,
      toRow: to.row,
      start: performance.now(),
      dur,
      motion: opts.motion || 'slide',
      rotateDir: opts.rotateDir >= 0 ? 1 : -1,
      pivot: opts.pivot || null,
    };
  }

  /** ワープ移動（高い弧＋ビーム）。どこへ飛んだかを見せる */
  function animateWarp(playerId, fromId, toId, dur = 1200, color) {
    delete anim.moves[playerId];
    delete anim.holds[playerId];
    anim.warps[playerId] = {
      fromId,
      toId,
      start: performance.now(),
      dur,
      color,
    };
    markWalking(playerId, dur);
  }

  function warpProgress(wv) {
    return Math.min(1, (performance.now() - wv.start) / wv.dur);
  }

  /** 0..1 → 飛行フェーズ（出発待機を除く） */
  function warpFlyT(t) {
    if (t < 0.12) return 0;
    if (t > 0.88) return 1;
    const u = (t - 0.12) / 0.76;
    return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  }

  function warpBezier(a, b, t, lift) {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 - lift;
    const omt = 1 - t;
    return {
      x: omt * omt * a.x + 2 * omt * t * mx + t * t * b.x,
      y: omt * omt * a.y + 2 * omt * t * my + t * t * b.y,
    };
  }

  function tokenDrawPos(g, p, stackIndex, stackCount) {
    const oxf = (stackIndex - (stackCount - 1) / 2) * layout.size * 0.34;
    const wv = anim.warps[p.id];
    if (wv) {
      const t = warpProgress(wv);
      const a = tokenAnchor(g, wv.fromId);
      const b = tokenAnchor(g, wv.toId);
      if (a && b) {
        const lift = Math.max(layout.size * 1.8, Math.hypot(b.x - a.x, b.y - a.y) * 0.35);
        const fly = warpFlyT(t);
        const pt = warpBezier(a, b, fly, lift);
        if (t >= 1) delete anim.warps[p.id];
        const land = t > 0.88 ? Math.sin(((t - 0.88) / 0.12) * Math.PI) * layout.size * 0.08 : 0;
        return { x: pt.x + oxf, y: pt.y - land };
      }
    }
    const mv = anim.moves[p.id];
    if (mv) {
      const t = Math.min(1, (performance.now() - mv.start) / mv.dur);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const a = tokenAnchor(g, mv.fromId);
      const b = tokenAnchor(g, mv.toId);
      if (a && b) {
        const hop = Math.sin(Math.PI * ease) * layout.size * 0.55;
        if (t >= 1) delete anim.moves[p.id];
        return { x: a.x + (b.x - a.x) * ease + oxf, y: a.y + (b.y - a.y) * ease - hop };
      }
    }
    // 論理 pos が先にワープ先へ進んでいても、演出完了までは出発側に留める
    const holdId = anim.holds[p.id];
    if (holdId != null) {
      const hc = tokenAnchor(g, holdId);
      if (hc) return { x: hc.x + oxf, y: hc.y };
    }
    const c = tokenAnchor(g, p.pos);
    if (!c) return null;
    return { x: c.x + oxf, y: c.y };
  }

  function drawWarpEffects(g) {
    const size = layout.size;
    for (const pid of Object.keys(anim.warps)) {
      const wv = anim.warps[pid];
      const t = warpProgress(wv);
      const a = nodeCenter(g, wv.fromId);
      const b = nodeCenter(g, wv.toId);
      if (!a || !b) continue;
      const p = g.players.find((x) => x.id === Number(pid));
      const col = wv.color || p?.color || '#c4a574';
      const lift = Math.max(size * 1.8, Math.hypot(b.x - a.x, b.y - a.y) * 0.35);
      const fly = warpFlyT(t);

      // 出発・到着マスの枠
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = t < 0.35 ? 0.85 : Math.max(0.2, 1 - t);
      roundRect(ctx, a.x - size * 0.42, a.y - size * 0.42, size * 0.84, size * 0.84, 2);
      ctx.stroke();
      ctx.globalAlpha = 0.35 + Math.min(1, t * 1.4) * 0.55;
      const pulse = 1 + Math.sin(t * Math.PI * 3) * 0.04;
      roundRect(
        ctx,
        b.x - size * 0.42 * pulse,
        b.y - size * 0.42 * pulse,
        size * 0.84 * pulse,
        size * 0.84 * pulse,
        2,
      );
      ctx.stroke();
      ctx.restore();

      // 軌道ビーム
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 7]);
      ctx.lineDashOffset = -t * 40;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - lift, b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // 進行点の残像
      for (let i = 0; i < 5; i++) {
        const u = Math.max(0, fly - i * 0.06);
        const pt = warpBezier(a, b, u, lift);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3 + (4 - i) * 0.6, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.15 + (4 - i) * 0.1;
        ctx.fill();
      }

      // 到着ラベル
      if (t > 0.2) {
        const dest = g.map.find((n) => n.id === wv.toId);
        const label = (dest?.label || dest?.type || '？').slice(0, 6);
        ctx.globalAlpha = Math.min(1, (t - 0.2) / 0.25);
        ctx.fillStyle = 'rgba(20, 24, 28, 0.82)';
        const tw = Math.max(size * 0.9, label.length * size * 0.22);
        roundRect(ctx, b.x - tw / 2, b.y - size * 0.72, tw, size * 0.28, 2);
        ctx.fill();
        ctx.fillStyle = '#e8e4dc';
        ctx.font = `700 ${Math.max(10, size * 0.18)}px "Zen Kaku Gothic New", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, b.x, b.y - size * 0.58);
      }
      ctx.restore();
    }
  }

  function draw(g, opts = {}) {
    if (opts && Object.prototype.hasOwnProperty.call(opts, 'hideDiceResult')) {
      hideDiceResult = !!opts.hideDiceResult;
    }
    const viewW = canvas.clientWidth;
    const viewH = canvas.clientHeight;
    ctx.clearRect(0, 0, viewW, viewH);

    const grad = ctx.createLinearGradient(0, 0, viewW, viewH);
    grad.addColorStop(0, '#1a3a3a');
    grad.addColorStop(0.45, '#234846');
    grad.addColorStop(1, '#1e2f4a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.fillStyle = 'rgba(255,220,140,0.04)';
    for (let y = 0; y < viewH; y += 18) {
      for (let x = 0; x < viewW; x += 18) {
        ctx.beginPath();
        ctx.arc(x + (y % 36 === 0 ? 0 : 9), y, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (!g) return;
    lastGame = g;

    layout = computeLayout(g, viewW, viewH);
    const { size, ox, oy } = layout;
    anim.pulse = (anim.pulse + 0.04) % (Math.PI * 2);

    const landSet = landingCandidateSet(g);

    // パス（有効）
    ctx.strokeStyle = 'rgba(255, 210, 120, 0.28)';
    ctx.lineWidth = Math.max(4, size * 0.18);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const n of g.map) {
      const va = visualGridPos(n);
      const pa = isoPoint(va.col, va.row, va.hop, size, ox, oy);
      for (const nid of n.nexts) {
        const m = g.map.find((x) => x.id === nid);
        if (!m) continue;
        const vb = visualGridPos(m);
        const pb = isoPoint(vb.col, vb.row, vb.hop, size, ox, oy);
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
      }
    }
    ctx.stroke();

    // スイッチで無効なゲートは点線で残す
    if (g.switchGates?.length) {
      const state = Math.max(0, Math.floor(Number(g.switchState) || 0));
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 210, 120, 0.12)';
      ctx.lineWidth = Math.max(2, size * 0.1);
      ctx.setLineDash([Math.max(3, size * 0.12), Math.max(4, size * 0.16)]);
      ctx.beginPath();
      for (const gate of g.switchGates) {
        if (Number(gate.when) === state) continue;
        const a = g.map.find((n) => n.id === gate.a);
        const b = g.map.find((n) => n.id === gate.b);
        if (!a || !b) continue;
        const va = visualGridPos(a);
        const vb = visualGridPos(b);
        const pa = isoPoint(va.col, va.row, va.hop, size, ox, oy);
        const pb = isoPoint(vb.col, vb.row, vb.hop, size, ox, oy);
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // ワープ同士の対応を薄い弧で示す
    ctx.save();
    ctx.strokeStyle = 'rgba(170, 140, 255, 0.28)';
    ctx.lineWidth = Math.max(1.5, size * 0.06);
    ctx.setLineDash([4, 6]);
    for (const n of g.map) {
      if (n.type !== 'warp' || n.warpTo == null) continue;
      if (n.id > n.warpTo) continue;
      const m = g.map.find((x) => x.id === n.warpTo);
      if (!m) continue;
      const pa = isoPoint(n.col, n.row, 0, size, ox, oy);
      const pb = isoPoint(m.col, m.row, 0, size, ox, oy);
      const ax = pa.x;
      const ay = pa.y;
      const bx = pb.x;
      const by = pb.y;
      const mx = (ax + bx) / 2;
      const my = Math.min(ay, by) - size * 0.8;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(mx, my, bx, by);
      ctx.stroke();
    }
    ctx.restore();

    // マス（奥から手前へ）
    const tiles = [...g.map].sort((a, b) => a.row - b.row || a.col - b.col);
    for (const n of tiles) {
      const vg = visualGridPos(n);
      const pt = isoPoint(vg.col, vg.row, vg.hop, size, ox, oy);
      activePoly = tilePoly(vg.col, vg.row, vg.hop, size, ox, oy, 0);
      const x = pt.x;
      const y = pt.y;
      const tilePx = Math.max(14, Math.hypot(activePoly.tr.x - activePoly.tl.x, activePoly.tr.y - activePoly.tl.y));
      const pad = size * 0.06;
      const r = size * 0.04;
      const sliding = !!anim.tileSlides[n.id];
      if (sliding) {
        ctx.save();
        ctx.shadowColor = 'rgba(255, 224, 138, 0.55)';
        ctx.shadowBlur = size * 0.22;
      }
      diamondPath(x, y, size, pad);

      let fill = '#2a4050';
      let stroke = 'rgba(255,255,255,0.15)';
      const owner = n.type === 'shop' && n.owner >= 0 ? g.players[n.owner] : null;
      if (n.type === 'shop') {
        fill = g.areas[n.area]?.color || AREA_META[n.area]?.color || '#51607a';
        if (owner) stroke = owner.color || '#fff';
      } else if (n.type === 'bank') fill = '#d4a017';
      else if (n.type === 'mark') fill = '#3a2f55';
      else if (n.type === 'chance') fill = '#c45c26';
      else if (n.type === 'event') fill = '#6b3fa0';
      else if (n.type === 'scratch') fill = '#1f6f8b';
      else if (n.type === 'holiday') fill = '#a65d2e';
      else if (n.type === 'minigame') fill = n.game === 'slot' ? '#8b3a62' : '#c27820';
      else if (n.type === 'stockbroker') fill = '#2f6f6a';
      else if (n.type === 'rest') fill = '#4a6a7a';
      else if (n.type === 'lucky') fill = '#b8860b';
      else if (n.type === 'rollon') fill = '#2d6a4f';
      else if (n.type === 'suit_fill') fill = '#6b3d6a';
      else if (n.type === 'junction') fill = '#5a4a3a';
      else if (n.type === 'warp') fill = '#5b4a8c';
      else if (n.type === 'warp_random') fill = '#6a8b4a';
      else if (n.type === 'switch') fill = '#8a6b2a';
      else if (n.type === 'nudge') fill = '#6b4a8a';
      else if (n.type === 'shaft') fill = n.shaft === 'up' ? '#7a9a4a' : '#7a4a8a';
      else if (n.type === 'pit') fill = n.pit === 'up' ? '#9a6a5a' : '#4a5a9a';
      else if (n.type === 'ore') {
        fill = n.ore === 'gold' ? '#b8860b' : n.ore === 'diamond' ? '#5a9a7a' : '#6a6a7a';
      }
      else if (n.type === 'potion') fill = '#5a6a9a';
      else if (n.type === 'gate') fill = '#6a5a8a';

      const forkOpt = g.phase === 'await_fork' && g.pending?.options?.some((o) => o.id === n.id);
      const landOpt = !!(landSet && landSet.has(n.id));
      const stockMode = stockHighlightMode || (g.phase === 'await_choice' && g.pending?.type === 'stock');
      // 選択／ホバー中のエリアだけ強調。未選択時はマス表示を通常のままにする
      const areaHot = stockMode && n.type === 'shop' && stockHighlightArea != null
        && Number(stockHighlightArea) === Number(n.area);
      const areaDim = stockMode && n.type === 'shop' && stockHighlightArea != null
        && Number(stockHighlightArea) !== Number(n.area);
      const landDim = !!(landSet && landSet.size && !landOpt);

      ctx.fillStyle = fill;
      ctx.fill();

      if (n.type === 'shop') {
        const meta = g.areas[n.area] || AREA_META[n.area];
        fillShopPatternOnTile(activePoly, meta);
      }

      // 株購入中：対象外エリアを暗く
      if (areaDim) {
        ctx.save();
        ctx.fillStyle = 'rgba(4, 12, 16, 0.55)';
        diamondPath(x, y, size, pad);
        ctx.fill();
        ctx.restore();
      }

      // 出目後：着地候補以外を少し抑えつつ、マス情報は読める明るさを残す
      if (landDim) {
        ctx.save();
        ctx.fillStyle = 'rgba(4, 10, 14, 0.32)';
        diamondPath(x, y, size, pad);
        ctx.fill();
        ctx.restore();
      }

      // 株購入中：エリア色の縁取り（全体表示 or 選択/ホバー中を強調）
      if (areaHot && n.type === 'shop') {
        ctx.save();
        const selected = stockHighlightArea != null;
        const glow = selected
          ? 0.4 + Math.sin(anim.pulse) * 0.25
          : 0.22 + Math.sin(anim.pulse) * 0.08;
        ctx.globalAlpha = glow;
        const areaMeta = g.areas[n.area] || AREA_META[n.area];
        ctx.strokeStyle = areaMeta?.patternInk || areaMeta?.color || '#ffe08a';
        ctx.lineWidth = selected ? 4.5 : 2.5;
        diamondPath(x, y, size, pad - 1);
        ctx.stroke();
        if (selected) {
          ctx.globalAlpha = 0.24 + Math.sin(anim.pulse) * 0.12;
          ctx.fillStyle = areaMeta?.color || '#ffe08a';
          diamondPath(x, y, size, pad);
          ctx.fill();
        }
        ctx.restore();
      }

      // 候補店（指名買収など）：薄いシアンの縁
      if (shopPickIds?.has?.(n.id) && n.id !== investHighlightShopId) {
        ctx.save();
        ctx.globalAlpha = 0.35 + Math.sin(anim.pulse) * 0.12;
        ctx.strokeStyle = '#9ad7ff';
        ctx.lineWidth = Math.max(2, size * 0.055);
        diamondPath(x, y, size, pad - 1);
        ctx.stroke();
        ctx.restore();
      }

      // 増資選択：琥珀色の内側グロー（出目のシアン縁とは別）
      if (investHighlightShopId != null && n.id === investHighlightShopId) {
        ctx.save();
        const pulse = 0.28 + Math.sin(anim.pulse * 1.15) * 0.14;
        ctx.globalAlpha = pulse;
        ctx.fillStyle = '#f0c878';
        diamondPath(x, y, size, pad);
        ctx.fill();
        ctx.globalAlpha = 0.55 + Math.sin(anim.pulse) * 0.2;
        ctx.strokeStyle = '#ffe6a8';
        ctx.lineWidth = Math.max(2.5, size * 0.07);
        diamondPath(x, y, size, pad - 1.5);
        ctx.stroke();
        ctx.restore();
      }

      ctx.strokeStyle = forkOpt ? '#ffe08a' : (areaHot && stockHighlightArea != null ? '#fffef5' : stroke);
      ctx.lineWidth = forkOpt ? 4 : (areaHot && stockHighlightArea != null ? 3.5 : (owner ? 3.5 : 1.5));
      diamondPath(x, y, size, pad);
      ctx.stroke();

      // 所有者の色帯（上辺）— プレイヤー単色。グループ模様と分離
      if (owner) {
        ctx.fillStyle = owner.color;
        diamondPath(x, y, size, pad);
        ctx.globalAlpha = 0.35;
        ctx.fill();
        ctx.globalAlpha = 1;
        // 角バッジ
        const br = Math.max(7, size * 0.16);
        ctx.beginPath();
        ctx.arc(x + size * 0.28, y - size * 0.12, br, 0, Math.PI * 2);
        ctx.fillStyle = owner.color;
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = `800 ${Math.max(8, tilePx * 0.18)}px "Zen Maru Gothic", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((owner.name || '?').slice(0, 1), x + size * 0.28, y - size * 0.12);
      }

      if (forkOpt) {
        ctx.save();
        ctx.globalAlpha = 0.35 + Math.sin(anim.pulse) * 0.15;
        ctx.fillStyle = '#ffe08a';
        diamondPath(x, y, size, pad);
        ctx.fill();
        ctx.restore();
      }

      const someoneHere = g.players.some((p) => !p.bankrupt && p.pos === n.id);
      if (someoneHere) {
        ctx.save();
        ctx.globalAlpha = 0.25 + Math.sin(anim.pulse) * 0.15;
        ctx.strokeStyle = '#ffe08a';
        ctx.lineWidth = 3;
        diamondPath(x, y, size, Math.max(0, pad - 2));
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = '#fffef5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (n.type === 'shop') {
        // 株購入中も店名・料／価格を通常表示（エリア番号に差し替えない）
        const labelAlpha = areaDim ? 0.35 : 1;
        ctx.save();
        ctx.globalAlpha = labelAlpha;
        ctx.font = `700 ${Math.max(8, tilePx * 0.2)}px "Zen Maru Gothic", sans-serif`;
        ctx.fillStyle = '#fffef5';
          ctx.fillText(n.label.slice(0, 3), x, y - size * 0.06);
        ctx.font = `800 ${Math.max(7, tilePx * 0.16)}px "Zen Maru Gothic", sans-serif`;
        if (n.owner >= 0) {
          const closed = !!(n.eventHoliday || g.players[n.owner]?.shopsClosed);
          const toll = calcToll(g, n);
          ctx.fillStyle = closed ? 'rgba(255, 196, 150, 0.95)' : '#ffc2b4';
          ctx.fillText(closed ? '店休' : `料${toll.toLocaleString()}`, x, y + size * 0.1);
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          ctx.fillText(`${n.price.toLocaleString()}G`, x, y + size * 0.1);
        }
        ctx.restore();
      } else if (n.type === 'mark') {
        ctx.font = `900 ${Math.max(12, tilePx * 0.42)}px "Fredoka", sans-serif`;
        ctx.fillText(SUIT_LABELS[n.mark], x, y);
      } else if (n.type === 'minigame') {
        ctx.font = `800 ${Math.max(8, tilePx * 0.22)}px "Zen Maru Gothic", sans-serif`;
        ctx.fillText(MINIGAME_ICON[n.game] || TYPE_ICON.minigame, x, y - size * 0.06);
        ctx.font = `700 ${Math.max(7, tilePx * 0.18)}px "Zen Maru Gothic", sans-serif`;
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.fillText((n.label || '遊').slice(0, 3), x, y + size * 0.1);
      } else if (n.type === 'holiday' || n.type === 'event' || n.type === 'scratch') {
        ctx.font = `800 ${Math.max(8, tilePx * 0.24)}px "Zen Maru Gothic", sans-serif`;
        ctx.fillText(TYPE_ICON[n.type] || n.label.slice(0, 2), x, y);
      } else {
        ctx.font = `800 ${Math.max(9, tilePx * 0.3)}px "Zen Maru Gothic", sans-serif`;
        ctx.fillText(TYPE_ICON[n.type] || n.label.slice(0, 2), x, y);
      }
      if (sliding) ctx.restore();
    }

    pruneFinishedTileSlides();
    drawWarpEffects(g);

    // 出目後の最終着地候補（分岐を踏まえた停止マス）
    drawLandingCandidateMarks(g, landSet);

    // 手番の進み先ヒント（コマの下に敷く）
    drawForwardHeadingHints(g);

    // コマ
    const byPos = {};
    g.players.forEach((p) => {
      if (p.bankrupt) return;
      const key = anim.warps[p.id]
        ? anim.warps[p.id].fromId
        : (anim.holds[p.id] != null ? anim.holds[p.id] : p.pos);
      if (!byPos[key]) byPos[key] = [];
      byPos[key].push(p);
    });

    const drawOrder = g.players.filter((p) => !p.bankrupt).sort((a, b) => {
      const ac = a.id === g.currentPlayerIdx ? 1 : 0;
      const bc = b.id === g.currentPlayerIdx ? 1 : 0;
      return ac - bc;
    });
    const speechAnchors = [];
    for (const p of drawOrder) {
      const key = anim.warps[p.id]
        ? anim.warps[p.id].fromId
        : (anim.holds[p.id] != null ? anim.holds[p.id] : p.pos);
      const list = byPos[key] || [p];
      const idx = list.indexOf(p);
      const pos = tokenDrawPos(g, p, 0, 1);
      if (!pos) continue;
      const warping = !!anim.warps[p.id];
      const walking = isWalking(p.id);
      const isCurrent = g.currentPlayerIdx === p.id;
      const ch = getCharacter(p.characterId);
      const acting = isCurrent;
      const img = spriteFor(p.characterId);
      const sheetReady = !!(img && img.complete && img.naturalWidth && img.naturalHeight);
      const aspect = 1;
      const inset = layout.size * 0.04;
      const sharing = list.some((o) => o.id === g.currentPlayerIdx);
      const others = list.filter((o) => o.id !== g.currentPlayerIdx);
      // 差分シートは正方形で余白があるので、旧立ち絵より大きめに描く
      let sprH = acting ? layout.size * 0.98 : layout.size * 0.52;
      if (!acting && sharing) sprH = layout.size * 0.4;
      else if (!acting && list.length > 1) sprH = layout.size * 0.5;
      let sprW = sprH * aspect;
      const maxW = acting
        ? layout.size - inset * 2
        : Math.max(8, (layout.size - inset * 2) / Math.max(1, sharing ? others.length : list.length));
      if (sprW > maxW) {
        sprW = maxW;
        sprH = sprW / aspect;
      }
      const movingNow = !!anim.moves[p.id] || warping || walking;
      if (!movingNow) {
        const node = g.map.find((n) => n.id === key);
        const vg = node ? visualGridPos(node) : null;
        if (vg) {
          const tileLeft = layout.ox + vg.col * layout.size;
          const tileTop = layout.oy + vg.row * layout.size - vg.hop * layout.size;
          if (acting) {
            pos.x = tileLeft + layout.size / 2;
            pos.y = tileTop + layout.size - inset;
          } else if (sharing) {
            const oi = Math.max(0, others.indexOf(p));
            const slot = (layout.size - inset * 2) / Math.max(1, others.length);
            pos.x = tileLeft + inset + slot * (oi + 0.5);
            pos.y = tileTop + layout.size / 3 - inset * 0.4;
          } else if (list.length > 1) {
            const slot = (layout.size - inset * 2) / list.length;
            pos.x = tileLeft + inset + slot * (idx + 0.5);
            pos.y = tileTop + layout.size - inset;
          } else {
            pos.x = tileLeft + layout.size / 2;
            pos.y = tileTop + layout.size - inset;
          }
        }
      }
      const lift = 0;
      const forward = 0;
      // 足元の影（厚みなしの2D立ち絵）。浮遊キャラの影は地面に残す
      ctx.save();
      ctx.globalAlpha = ch.float ? 0.18 : 0.28;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - layout.size * 0.03, layout.size * (acting ? 0.18 : 0.08), layout.size * 0.04, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // 自分の色の足元リング
      ctx.save();
      ctx.strokeStyle = p.color || '#fff';
      ctx.lineWidth = Math.max(2, layout.size * 0.045);
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - layout.size * 0.03, layout.size * (acting ? 0.24 : 0.1), layout.size * (acting ? 0.07 : 0.035), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (sheetReady) {
        const pose = poses[p.id];
        const frame = boardFrameIndex({
          now: performance.now(),
          moving: movingNow,
          bankrupt: !!p.bankrupt,
          resting: !!p.resting,
          acting: isCurrent,
          float: !!ch.float,
          poseKey: pose?.key,
          poseUntil: pose?.until,
        });
        const cell = frameCell(frame);
        const cw = img.naturalWidth / SHEET_COLS;
        const chh = img.naturalHeight / SHEET_ROWS;
        ctx.drawImage(
          img,
          cell.col * cw,
          cell.row * chh,
          cw,
          chh,
          pos.x - sprW / 2,
          pos.y + forward - lift - sprH,
          sprW,
          sprH,
        );
      } else {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y - layout.size * 0.3, layout.size * 0.16, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      }
      const rad = layout.size * (acting ? 0.1 : 0.06);
      const facings = tokenFacingAngles(g, p);
      const emph = isCurrent || warping || !!anim.moves[p.id];
      const scale = facings.length >= 3 ? 0.72 : facings.length === 2 ? 0.85 : 1;
      for (const facing of facings) {
        const rx = Math.cos(facing) * layout.size * (acting ? 0.22 : 0.1);
        const ry = Math.sin(facing) * layout.size * (acting ? 0.08 : 0.04);
        drawFacingChevron(pos.x + rx, pos.y - layout.size * 0.06 + ry, rad, facing, p.color, emph, scale);
      }
      speechAnchors.push({ p, x: pos.x, y: pos.y, sprH });
    }

    // イベントNPC（妖精・大商人・貧乏神）— プレイヤー同様に moves/holds で補間
    for (const npc of g.eventNpcs || []) {
      const pos = tokenDrawPos(g, { id: npc.id, pos: npc.pos }, 0, 1);
      if (!pos) continue;
      const rad = layout.size * 0.18;
      const moving = !!anim.moves[npc.id];
      ctx.beginPath();
      ctx.arc(pos.x, pos.y - layout.size * 0.4, rad, 0, Math.PI * 2);
      ctx.fillStyle = npc.color || '#c5a3ff';
      ctx.fill();
      ctx.strokeStyle = moving ? 'rgba(255,224,120,0.95)' : 'rgba(255,255,255,0.9)';
      ctx.lineWidth = moving ? 2.5 : 2;
      ctx.stroke();
      ctx.fillStyle = '#1a1510';
      ctx.font = `700 ${Math.max(9, Math.floor(layout.size * 0.22))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(npc.glyph || 'NPC', pos.x, pos.y - layout.size * 0.4);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = `700 ${Math.max(8, Math.floor(layout.size * 0.16))}px sans-serif`;
      ctx.fillText(npc.label || '', pos.x, pos.y - layout.size * 0.06);
    }

    // 破産したコマは描かないが、破産セリフは足元に出す
    for (const p of g.players) {
      if (!p.bankrupt || !speeches[p.id]) continue;
      const pos = tokenDrawPos(g, p, 0, 1);
      if (!pos) continue;
      speechAnchors.push({ p, x: pos.x, y: pos.y, sprH: layout.size * 0.28 });
    }

    // 吹き出しはコマとNPCより手前。拡大しても文字が枠に収まる
    for (const anchor of speechAnchors) {
      drawSpeechBubble(anchor.p, { x: anchor.x, y: anchor.y }, anchor.sprH, viewW, viewH);
    }

    // ブランド表記はトップバーに集約（盤面マスと被らない）
  }

  function startLoop(getFrame) {
    cancelAnimationFrame(raf);
    const tick = () => {
      const frame = getFrame();
      if (frame && typeof frame === 'object' && Object.prototype.hasOwnProperty.call(frame, 'game')) {
        draw(frame.game, { hideDiceResult: !!frame.hideDiceResult });
      } else {
        draw(frame);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  function setHideDiceResult(v) {
    hideDiceResult = !!v;
  }

  function stop() {
    cancelAnimationFrame(raf);
  }

  function pointInPoly(x, y, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x;
      const yi = pts[i].y;
      const xj = pts[j].x;
      const yj = pts[j].y;
      const hit = ((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-6) + xi);
      if (hit) inside = !inside;
    }
    return inside;
  }

  function hitTest(g, clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const viewW = canvas.clientWidth;
    const viewH = canvas.clientHeight;
    const lay = computeLayout(g, viewW, viewH);
    layout = lay;
    const { size, ox, oy } = lay;
    let best = null;
    let bestD = Infinity;
    for (const n of g.map) {
      const vg = visualGridPos(n);
      const poly = tilePoly(vg.col, vg.row, vg.hop, size, ox, oy, 0);
      const cx = (poly.tl.x + poly.tr.x + poly.br.x + poly.bl.x) / 4;
      const cy = (poly.tl.y + poly.tr.y + poly.br.y + poly.bl.y) / 4;
      const dx = Math.abs(x - cx);
      const dy = Math.abs(y - cy);
      const inside = pointInPoly(x, y, [poly.tl, poly.tr, poly.br, poly.bl]);
      if (inside) {
        const d = dx + dy;
        if (d < bestD) {
          bestD = d;
          best = n;
        }
      }
    }
    return best;
  }

  /** @param {number|null} area 強調するエリア。null は強調なし（通常マス表示）。mode=true で株UI中のハイライト */
  function setStockHighlight(area, mode = true) {
    stockHighlightMode = !!mode;
    stockHighlightArea = area == null ? null : Number(area);
  }

  function clearStockHighlight() {
    stockHighlightMode = false;
    stockHighlightArea = null;
  }

  /** @param {number|null} shopId 増資で選択中の店。出目ハイライトとは別演出 */
  function setInvestHighlight(shopId) {
    investHighlightShopId = shopId == null ? null : Number(shopId);
  }

  function clearInvestHighlight() {
    investHighlightShopId = null;
  }

  /** @param {Iterable<number>|null} ids 盤面クリック候補の店 */
  function setShopPickHighlight(ids) {
    if (ids == null) {
      shopPickIds = null;
      return;
    }
    shopPickIds = new Set([...ids].map(Number).filter((n) => Number.isFinite(n)));
  }

  function clearShopPickHighlight() {
    shopPickIds = null;
  }

  return {
    resize,
    draw,
    startLoop,
    stop,
    hitTest,
    animateToken,
    animateWarp,
    holdToken,
    clearTokenHold,
    animateTileSlide,
    setStockHighlight,
    clearStockHighlight,
    setInvestHighlight,
    clearInvestHighlight,
    setShopPickHighlight,
    clearShopPickHighlight,
    setHideDiceResult,
    getZoom,
    setZoom,
    zoomIn,
    zoomOut,
    zoomFit,
    zoomBy,
    panBy,
    getLayout,
    showSpeech,
    setPose,
    endWalk,
    focusFollow,
    getZoomMax,
    ZOOM_MIN,
    /** @deprecated getZoomMax() を使う（スマホは上限が異なる） */
    get ZOOM_MAX() { return getZoomMax(); },
  };
}

function fillShopPattern(ctx, x, y, w, h, r, meta) {
  if (!meta) return;
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.clip();
  const ink = meta.patternInk || 'rgba(255,255,255,0.35)';
  const pat = meta.pattern || 'check';
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.55;
  if (pat === 'check') {
    const s = Math.max(5, w / 5);
    for (let iy = 0; iy < h; iy += s) {
      for (let ix = 0; ix < w; ix += s) {
        if (((ix / s) + (iy / s)) % 2 < 1) ctx.fillRect(x + ix, y + iy, s, s);
      }
    }
  } else if (pat === 'stripe') {
    ctx.lineWidth = 2;
    for (let i = -h; i < w + h; i += 6) {
      ctx.beginPath();
      ctx.moveTo(x + i, y);
      ctx.lineTo(x + i + h, y + h);
      ctx.stroke();
    }
  } else if (pat === 'dots') {
    const s = Math.max(6, w / 4);
    for (let iy = s / 2; iy < h; iy += s) {
      for (let ix = s / 2; ix < w; ix += s) {
        ctx.beginPath();
        ctx.arc(x + ix, y + iy, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pat === 'grid') {
    ctx.lineWidth = 1.2;
    const s = Math.max(5, w / 4);
    for (let ix = s; ix < w; ix += s) {
      ctx.beginPath();
      ctx.moveTo(x + ix, y);
      ctx.lineTo(x + ix, y + h);
      ctx.stroke();
    }
    for (let iy = s; iy < h; iy += s) {
      ctx.beginPath();
      ctx.moveTo(x, y + iy);
      ctx.lineTo(x + w, y + iy);
      ctx.stroke();
    }
  } else if (pat === 'diamond') {
    ctx.lineWidth = 1.2;
    const s = Math.max(6, w / 3.5);
    for (let iy = 0; iy < h + s; iy += s) {
      for (let ix = 0; ix < w + s; ix += s) {
        ctx.beginPath();
        ctx.moveTo(x + ix, y + iy - s / 2);
        ctx.lineTo(x + ix + s / 2, y + iy);
        ctx.lineTo(x + ix, y + iy + s / 2);
        ctx.lineTo(x + ix - s / 2, y + iy);
        ctx.closePath();
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  const rw = Math.max(0, w);
  const rh = Math.max(0, h);
  const rr = Math.max(0, Math.min(r, rw / 2, rh / 2));
  ctx.beginPath();
  if (rw < 0.5 || rh < 0.5) {
    ctx.rect(x, y, rw, rh);
    return;
  }
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + rw, y, x + rw, y + rh, rr);
  ctx.arcTo(x + rw, y + rh, x, y + rh, rr);
  ctx.arcTo(x, y + rh, x, y, rr);
  ctx.arcTo(x, y, x + rw, y, rr);
  ctx.closePath();
}

export function shopTooltip(g, sq) {
  if (!sq) return '';
  if (sq.type === 'mark') return `マーク ${sq.label}（通過で入手／停止でイベント表スクラッチ）`;
  if (sq.type === 'holiday') return `${sq.label} — 止まるとお店が1ターン休み`;
  if (sq.type === 'minigame') {
    const names = {
      guess_dice: 'サイコロ当て',
      high_low: 'ハイ＆ロー',
      coin: 'コイントス',
      slot: 'ファイブスロット',
      memory_match: '神経衰弱',
      silent_bid: 'かぶりなし賞金',
      push_pull: '押し引き',
      divide_pool: '配分ゲーム',
      target_roulette: 'ターゲットルーレット',
      hot_potato: 'パス禁止',
    };
    return `${sq.label} — 止まるとミニゲーム「${names[sq.game] || sq.game}」（外れても全員に参加賞）`;
  }
  if (sq.type === 'event') return `${sq.label} — 止まるとイベント発生`;
  if (sq.type === 'scratch') return `${sq.label} — 止まるとイベント表を1マススクラッチ`;
  if (sq.type === 'suit_fill') {
    return `${sq.label} — 通過／停止でワイルドカードを入手（最大4枚・銀行でレベルアップできるときだけ必要枚数を消費）`;
  }
  if (sq.type === 'lucky') return `${sq.label} — ラッキーステータス獲得`;
  if (sq.type === 'rollon') return `${sq.label} — もう一度サイコロ`;
  if (sq.type === 'stockbroker') return `${sq.label} — 株を1種類購入`;
  if (sq.type === 'warp') {
    const dest = g.map.find((n) => n.id === sq.warpTo);
    return `${sq.label} — 止まると${dest ? `「${dest.label}」へ` : ''}ワープ`;
  }
  if (sq.type === 'warp_random') {
    const islandWarps = (g.map || []).some((n) => n.type === 'warp');
    return islandWarps
      ? `${sq.label} — 止まると小島のいずれかの転移マスへランダム転移`
      : `${sq.label} — 止まると盤上のどこかへランダム転移`;
  }
  if (sq.type === 'shaft') {
    if (sq.oneWayOut) {
      return `${sq.label} — 階層移動の出口（ここからは出るだけ。隣マスからは入れない）`;
    }
    return sq.shaft === 'down'
      ? `${sq.label} — 乗ると地下一階へ下降（残りの出目で移動継続）`
      : `${sq.label} — 乗ると一階へ上昇（残りの出目で移動継続）`;
  }
  if (sq.type === 'pit') {
    return sq.pit === 'down'
      ? `${sq.label} — ぴったり止まると地下二階へ転移`
      : `${sq.label} — ぴったり止まると地下一階の転移下降へランダム移動`;
  }
  if (sq.type === 'ore') {
    const kind = sq.ore === 'gold' ? '金（どの目でも賞金）' : sq.ore === 'diamond' ? 'ダイヤ（8面・大当たりあり）' : '鉄（低目は空振り）';
    return `${sq.label} — 通過時にダイスで賞金（${kind}）`;
  }
  if (sq.type === 'potion') {
    return `${sq.label} — 止まると全員で伏せカードを選ぶ（6種・同じカード可）`;
  }
  if (sq.type === 'gate') {
    return `${sq.label} — 入ると反対側の門へ飛び、残りの出目で移動継続`;
  }
  if (sq.type === 'switch') {
    const st = Math.max(0, Math.floor(Number(g.switchState) || 0)) + 1;
    return `${sq.label} — 止まると経路・動くマスが切り替わる（今は状態${st}）`;
  }
  if (sq.type === 'nudge') {
    return `${sq.label} — 止まると催促回数に応じたイベントが発生`;
  }
  if (sq.type === 'rest') return `${sq.label} — 止まると次ターン休み`;
  if (sq.type !== 'shop') return `${sq.label}`;
  const owner = sq.owner >= 0 ? g.players[sq.owner]?.name : '空き';
  const toll = calcToll(g, sq);
  const closed = (sq.eventHoliday || (sq.owner >= 0 && g.players[sq.owner]?.shopsClosed))
    ? '／店休中（買い物料0）'
    : '';
  const ownTag = sq.owner >= 0 ? `【${owner}の店】` : '【空き】';
  const areaCode = getAreaCode(g, sq.area);
  const areaName = g.areas[sq.area]?.name || AREA_META[sq.area]?.name || '';
  const areaTag = areaName ? `${areaCode} ${areaName}` : areaCode;
  let mono = '';
  if (sq.owner >= 0) {
    const areaSize = getAreaShops(g, sq.area).length;
    const cnt = getPlayerAreaCount(g, sq.owner, sq.area);
    const multi = getTollMulti(cnt, areaSize);
    if (hasAreaMonopoly(g, sq.owner, sq.area)) {
      mono = `／独占×${multi}`;
    } else if (cnt > 1) {
      mono = `／${cnt}/${areaSize}軒×${multi}`;
    }
  }
  const tollLabel = sq.owner >= 0
    ? `止まると買い物料 ${toll.toLocaleString()}G`
    : '空き店（買い物料なし）';
  const rem = sq.owner >= 0
    ? ` / 残り増資 ${getRemainingInvest(g, sq).toLocaleString()}G`
    : '';
  return `${ownTag} ${sq.label} / ${areaTag} / 価格${sq.price.toLocaleString()}G / ${tollLabel}${mono}${closed}${rem}`;
}
