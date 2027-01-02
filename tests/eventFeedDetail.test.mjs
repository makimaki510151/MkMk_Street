import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mainJs = readFileSync(join(root, 'js/main.js'), 'utf8');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'css/styles.css'), 'utf8');

describe('event feed detail', () => {
  it('opens a detail panel from an event card without using the turn flash', () => {
    assert.match(html, /id="event-detail"/);
    assert.match(html, /id="btn-event-detail-close"/);
    assert.match(mainJs, /function openEventDetail/);
    assert.match(mainJs, /stamp\.dataset\.detail/);
    assert.match(mainJs, /openEventDetail\(stamp\)/);
    assert.match(css, /\.event-stamp \{[\s\S]*cursor: pointer/);
    assert.match(css, /#event-detail\[hidden\]/);
  });
});
