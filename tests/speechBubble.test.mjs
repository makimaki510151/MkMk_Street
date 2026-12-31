import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  speechFontPx,
  wrapSpeechLines,
  speechBubbleSize,
} from '../js/speechBubble.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mainJs = readFileSync(join(root, 'js/main.js'), 'utf8');
const renderJs = readFileSync(join(root, 'js/render.js'), 'utf8');

const measure = (text) => [...String(text)].length * 10;

describe('speech bubble', () => {
  it('grows the bubble with the font so zoomed text stays inside', () => {
    const small = speechFontPx(40);
    const zoomed = speechFontPx(140);
    assert.ok(zoomed > small);
    const lines = ['運も味方につけますわ'];
    const box = speechBubbleSize(lines, zoomed, measure);
    assert.ok(box.height > zoomed);
    assert.ok(box.padY * 2 + zoomed <= box.height);
    assert.ok(box.width > measure(lines[0]));
  });

  it('wraps long lines instead of clipping them to a fixed bubble', () => {
    const lines = wrapSpeechLines('あいうえおかきくけこさしすせそ', measure, 50, 3);
    assert.ok(lines.length > 1);
    for (const line of lines) assert.ok(measure(line) <= 50 || line.endsWith('…'));
    const box = speechBubbleSize(lines, 18, measure);
    assert.ok(box.height > 18 * lines.length);
  });

  it('draws bubbles from tile scale and speaks on CPU and fork actions', () => {
    assert.match(renderJs, /speechBubbleSize/);
    assert.match(renderJs, /drawSpeechBubble/);
    assert.doesNotMatch(renderJs, /roundRect\(ctx, bx, by, tw, 22, 8\)/);
    assert.match(mainJs, /maybeSpeakTurnLine/);
    assert.match(mainJs, /speakPlayer\(app\.game\.players\[pid\], 'fork'\)/);
    assert.match(mainJs, /speakPlayer\(app\.game\.players\[pendPid\], 'buy'\)/);
    assert.match(mainJs, /kind: 'speech'/);
  });
});
