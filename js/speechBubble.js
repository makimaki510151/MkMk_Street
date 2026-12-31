/**
 * 吹き出しの折り返しと大きさ。文字が枠からはみ出さないようにする。
 */

export function speechFontPx(tileSize) {
  const size = Number(tileSize) || 40;
  return Math.max(12, Math.min(26, size * 0.16));
}

export function wrapSpeechLines(text, measure, maxWidth, maxLines = 3) {
  const chars = [...String(text || '').trim()];
  if (!chars.length) return ['……'];
  const width = Math.max(24, Number(maxWidth) || 160);
  const limit = Math.max(1, maxLines | 0);
  const lines = [];
  let current = '';
  for (const ch of chars) {
    const next = current + ch;
    if (current && measure(next) > width) {
      lines.push(current);
      current = ch;
      if (lines.length >= limit) break;
    } else {
      current = next;
    }
  }
  if (lines.length < limit && current) lines.push(current);
  if (lines.length >= limit) {
    const consumed = lines.join('').length;
    if (consumed < chars.length) {
      let last = lines[limit - 1] || '';
      while (last && measure(`${last}…`) > width) last = [...last].slice(0, -1).join('');
      lines[limit - 1] = `${last || '…'}…`;
    }
  }
  return lines;
}

export function speechBubbleSize(lines, fontPx, measure) {
  const font = Math.max(12, Number(fontPx) || 12);
  const padX = Math.ceil(font * 0.55);
  const padY = Math.ceil(font * 0.34);
  const lineH = Math.ceil(font * 1.28);
  const textW = Math.max(font, ...lines.map((line) => measure(line)));
  return {
    padX,
    padY,
    lineH,
    width: Math.ceil(textW + padX * 2),
    height: Math.ceil(lines.length * lineH + padY * 2),
  };
}
