/**
 * キャラ差分シートの共通テンプレ。
 * 全キャラ同じ 5列×3行。1コマは正方形。
 *
 * 0 待機 / 1-4 歩行（浮遊キャラは羽ばたき）
 * 5 喜び / 6 驚き / 7 困り / 8 怒り / 9 悲しみ
 * 10 考える / 11 被弾 / 12 攻撃 / 13 勝利 / 14 疲労・ダウン
 */
export const SHEET_COLS = 5;
export const SHEET_ROWS = 3;

export const FRAME_KEYS = [
  'idle',
  'walk_1',
  'walk_2',
  'walk_3',
  'walk_4',
  'joy',
  'surprised',
  'worried',
  'angry',
  'sad',
  'thinking',
  'hurt',
  'attack',
  'victory',
  'exhausted',
];

const FRAME_INDEX = Object.fromEntries(FRAME_KEYS.map((key, i) => [key, i]));

/** セリフ条件 → 差分ポーズ */
export const ACTION_POSE = {
  turn: 'thinking',
  roll: 'surprised',
  buy: 'joy',
  skip: 'thinking',
  toll: 'hurt',
  bank: 'thinking',
  event: 'surprised',
  fork: 'thinking',
  win: 'victory',
  bankrupt: 'exhausted',
  invest: 'joy',
  levelup: 'joy',
  stockbuy: 'thinking',
  stocksell: 'worried',
  fivebuy: 'attack',
  seize: 'angry',
  monopoly: 'victory',
  monobreak: 'angry',
  warp: 'surprised',
  mark: 'surprised',
  scratch: 'thinking',
  mgwin: 'joy',
  mgloss: 'sad',
  lucky: 'joy',
  rest: 'sad',
  debt: 'worried',
  trade: 'thinking',
  ownshop: 'joy',
  tollget: 'joy',
  default: 'idle',
};

export function frameIndex(key) {
  const idx = FRAME_INDEX[key];
  return Number.isInteger(idx) ? idx : 0;
}

export function frameCell(index) {
  const i = Math.max(0, Math.min(FRAME_KEYS.length - 1, Math.floor(Number(index) || 0)));
  return { index: i, col: i % SHEET_COLS, row: Math.floor(i / SHEET_COLS) };
}

export function poseForAction(action) {
  return ACTION_POSE[action] || ACTION_POSE.default;
}

export function walkFrameIndex(now, fps = 6) {
  const step = Math.floor((Number(now) || 0) / (1000 / fps)) % 4;
  return 1 + step;
}

/** 盤面用。移動中は歩行、それ以外は状況ポーズ。 */
export function boardFrameIndex(opts = {}) {
  const now = Number(opts.now) || 0;
  if (opts.moving) return walkFrameIndex(now, opts.float ? 7 : 6);
  if (opts.bankrupt) return frameIndex('exhausted');
  if (opts.poseUntil && opts.poseUntil > now && opts.poseKey) return frameIndex(opts.poseKey);
  if (opts.resting) return frameIndex('sad');
  if (opts.float) return walkFrameIndex(now, 4);
  return frameIndex('idle');
}

export function cardPoseKey(opts = {}) {
  const now = Number(opts.now) || 0;
  if (opts.bankrupt) return 'exhausted';
  if (opts.poseUntil && opts.poseUntil > now && opts.poseKey) return opts.poseKey;
  if (opts.resting) return 'sad';
  if (opts.lucky) return 'joy';
  return 'idle';
}

export function spriteBackgroundPosition(index) {
  const { col, row } = frameCell(index);
  const x = SHEET_COLS <= 1 ? 0 : (col / (SHEET_COLS - 1)) * 100;
  const y = SHEET_ROWS <= 1 ? 0 : (row / (SHEET_ROWS - 1)) * 100;
  return `${x}% ${y}%`;
}

/** CSS の url() はスタイルシート基準になるので、ページ基準の絶対URLにする */
export function resolveSpriteUrl(sprite) {
  const raw = String(sprite || '');
  if (typeof document !== 'undefined' && document.baseURI) {
    try { return new URL(raw, document.baseURI).href; } catch (_) { /* fall through */ }
  }
  return raw;
}

export function spriteMarkup(sprite, name, frameKey = 'idle', className = '') {
  const index = frameIndex(frameKey);
  const cls = className ? `char-sprite ${className}` : 'char-sprite';
  const label = String(name || '');
  const href = resolveSpriteUrl(sprite).replace(/'/g, '%27');
  return `<span class="${cls}" role="img" aria-label="${label}" data-frame="${FRAME_KEYS[index]}" style="--sheet:url('${href}');background-position:${spriteBackgroundPosition(index)}"></span>`;
}

export function applySpriteFrame(el, sprite, frameKey = 'idle') {
  if (!el) return;
  const index = frameIndex(frameKey);
  const href = resolveSpriteUrl(sprite).replace(/'/g, '%27');
  el.style.setProperty('--sheet', `url('${href}')`);
  el.style.backgroundPosition = spriteBackgroundPosition(index);
  el.dataset.frame = FRAME_KEYS[index];
}
