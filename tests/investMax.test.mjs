import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mainJs = readFileSync(join(root, 'js/main.js'), 'utf8');
const css = readFileSync(join(root, 'css/styles.css'), 'utf8');

describe('invest max button', () => {
  it('fills the invest amount with the payable maximum', () => {
    assert.match(mainJs, /id="m-inv-max"/);
    assert.match(mainJs, /マックス/);
    assert.match(mainJs, /const maxAmount = Math\.max\(0, Math\.min\(rem, affordable\)\)/);
    assert.match(mainJs, /amtInput\.value = String\(maxAmount\)/);
    assert.match(css, /\.invest-amount-row/);
  });
});
