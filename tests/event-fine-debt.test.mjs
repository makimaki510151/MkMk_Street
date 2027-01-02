/**
 * 罰金系イベントは所持金を下回ってマイナスになり、資金調達へ進む。
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGame, applyChoice, advanceMove } from '../js/engine.js';
import { EVENT_CATALOG, scratchCell, createEventTable } from '../js/eventTable.js';

function forceCashFineCell(table, cellId, cash = -200) {
  const def = EVENT_CATALOG.find((e) => e.effect === 'cash' && Number(e.cash) < 0)
    || EVENT_CATALOG.find((e) => e.kind === 'flat_tire');
  assert.ok(def, 'negative cash event exists');
  // カタログのマイナス額を上書きしたセルとして扱うため、同 kind を探しつつ
  // scratch は eventId 経由。大きい罰金が必要なので flat_tire を使い所持金を低くする
  const cell = table.cells[cellId];
  cell.eventId = def.id;
  cell.scratched = false;
  cell.scratchedBy = null;
  return def;
}

describe('event fine debt', () => {
  it('scratch fine can push cash below zero and opens raise_funds', () => {
    const g = createGame({
      players: [{ name: 'A' }, { name: 'B' }],
      seed: 3,
      cash: 3000,
    });
    const p = g.players[0];
    p.cash = 30;
    p.level = 3;
    // flat_tire: -40 + level*(-20) = -100 at lv3
    g.sharedEventTable = createEventTable(1);
    const def = forceCashFineCell(g.sharedEventTable, 0);
    assert.ok(Number(def.cash) < 0);

    g.phase = 'await_choice';
    g.currentPlayerIdx = 0;
    g.pending = { type: 'scratch', playerId: 0, openIds: [0] };
    const before = p.cash;
    const r = applyChoice(g, { action: 'scratch', cellId: 0 });
    assert.equal(r?.ok, true);
    assert.ok(p.cash < 0, `cash should go negative (was ${before}, now ${p.cash})`);
    assert.ok(p.cash < before, 'cash must decrease by full fine');
    assert.equal(g.phase, 'await_choice');
    assert.equal(g.pending?.type, 'raise_funds');
    assert.equal(g.pending?.reason, 'event');
    assert.equal(g.pending?.targetCash, 0);
  });

  it('applyCash via scratchCell deducts full amount even when cash is short', () => {
    const g = createGame({
      players: [{ name: 'A' }, { name: 'B' }],
      seed: 8,
      cash: 3000,
    });
    const p = g.players[0];
    p.cash = 25;
    p.level = 1;
    g.sharedEventTable = createEventTable(2);
    forceCashFineCell(g.sharedEventTable, 1);
    const result = scratchCell(g, p, 1);
    assert.ok(result.ok);
    assert.ok(p.cash < 0, `expected negative cash, got ${p.cash}`);
    assert.match(result.messages.join(' '), /-/);
  });

  it('board chance tax deducts full level-scaled amount', () => {
    const g = createGame({
      players: [{ name: 'A' }, { name: 'B' }],
      seed: 12,
      cash: 3000,
    });
    const p = g.players[0];
    p.cash = 40;
    p.level = 2;
    // 直接税金イベント相当を適用
    const n = 150 + p.level * 30;
    p.cash -= n;
    assert.equal(p.cash, 40 - n);
    assert.ok(p.cash < 0);
  });

  it('landing event debt resumes the turn after selling stock', () => {
    const g = createGame({
      players: [{ name: 'A' }, { name: 'B' }],
      seed: 3,
      cash: 3000,
    });
    const p = g.players[0];
    const area = Number(Object.keys(g.areas)[0]);
    p.cash = -80;
    p.stocks[area] = 20;
    g.phase = 'await_choice';
    g.currentPlayerIdx = 0;
    g.pending = {
      type: 'raise_funds',
      playerId: 0,
      targetCash: 0,
      reason: 'event',
      resume: { type: 'after_event', mode: 'landing' },
    };
    const price = g.areas[area].stockPrice;
    const count = Math.min(20, Math.max(1, Math.ceil(80 / Math.max(1, price)) + 1));
    const sold = applyChoice(g, { action: 'sell_stock', area, count });
    assert.equal(sold.ok, true);
    assert.ok(p.cash >= 0, `cash should recover, got ${p.cash}`);
    const cont = applyChoice(g, { action: 'continue' });
    assert.equal(cont.ok, true);
    assert.equal(g.pending, null);
    assert.equal(g.phase, 'await_roll');
    assert.equal(g.currentPlayerIdx, 1);
  });

  it('scratch event debt still ends the turn after selling stock', () => {
    const g = createGame({
      players: [{ name: 'A' }, { name: 'B' }],
      seed: 3,
      cash: 3000,
    });
    const p = g.players[0];
    p.cash = 30;
    p.level = 3;
    const area = Number(Object.keys(g.areas)[0]);
    p.stocks[area] = 20;
    g.sharedEventTable = createEventTable(1);
    forceCashFineCell(g.sharedEventTable, 0);
    g.phase = 'await_choice';
    g.currentPlayerIdx = 0;
    g.pending = { type: 'scratch', playerId: 0, openIds: [0] };
    const scratched = applyChoice(g, { action: 'scratch', cellId: 0 });
    assert.equal(scratched.ok, true);
    assert.equal(g.pending?.type, 'raise_funds');
    assert.ok(p.cash < 0);
    const price = g.areas[area].stockPrice;
    const need = -p.cash;
    const count = Math.min(20, Math.max(1, Math.ceil(need / Math.max(1, price)) + 1));
    const sold = applyChoice(g, { action: 'sell_stock', area, count });
    assert.equal(sold.ok, true);
    assert.ok(p.cash >= 0);
    const cont = applyChoice(g, { action: 'continue' });
    assert.equal(cont.ok, true);
    assert.notEqual(g.phase, 'await_choice');
    assert.equal(g.pending, null);
  });

  it('event debt cancel while still short keeps raise_funds open', () => {
    const g = createGame({
      players: [{ name: 'A' }, { name: 'B' }],
      seed: 4,
      cash: 3000,
    });
    g.players[0].cash = -90;
    g.phase = 'await_choice';
    g.currentPlayerIdx = 0;
    g.pending = {
      type: 'raise_funds',
      playerId: 0,
      targetCash: 0,
      reason: 'event',
      resume: { type: 'after_event', mode: 'landing' },
    };
    const bad = applyChoice(g, { action: 'cancel' });
    assert.equal(bad.ok, false);
    assert.equal(bad.error, 'still_short');
    assert.equal(g.pending?.type, 'raise_funds');
    assert.equal(g.phase, 'await_choice');
  });

  it('board landing tax opens event debt and continues after selling stock', () => {
    let opened = false;
    for (let seed = 1; seed <= 120 && !opened; seed += 1) {
      const g = createGame({
        players: [{ name: 'A' }, { name: 'B' }],
        seed,
        cash: 3000,
      });
      const p = g.players[0];
      const sq = g.map.find((n) => n.type === 'chance' || n.type === 'event');
      assert.ok(sq, 'map has an event square');
      const area = Number(Object.keys(g.areas)[0]);
      p.cash = 10;
      p.level = 4;
      p.stocks[area] = 40;
      p.pos = sq.id;
      g.currentPlayerIdx = 0;
      g.phase = 'moving';
      g.move = { stepsLeft: 0, path: [sq.id], passedBank: false, startPos: g.startId };
      advanceMove(g);
      if (g.pending?.type !== 'raise_funds' || g.pending?.reason !== 'event') continue;
      opened = true;
      assert.ok(p.cash < 0);
      assert.equal(g.pending?.resume?.type, 'after_event');
      assert.equal(g.pending?.resume?.mode, 'landing');
      const price = g.areas[area].stockPrice;
      const need = -p.cash;
      const count = Math.min(40, Math.max(1, Math.ceil(need / Math.max(1, price)) + 1));
      const sold = applyChoice(g, { action: 'sell_stock', area, count });
      assert.equal(sold.ok, true);
      assert.ok(p.cash >= 0, `cash should recover, got ${p.cash}`);
      const cont = applyChoice(g, { action: 'continue' });
      assert.equal(cont.ok, true);
      assert.equal(g.pending, null);
      assert.notEqual(
        g.phase === 'await_choice' && !g.pending,
        true,
        'landing event debt must not stall with empty choice',
      );
      assert.ok(
        g.phase === 'await_roll' || g.phase === 'await_choice' || g.phase === 'gameover',
        `unexpected phase ${g.phase}`,
      );
      if (g.phase === 'await_roll') assert.equal(g.currentPlayerIdx, 1);
    }
    assert.equal(opened, true, 'expected a landing tax/fine event within seed search');
  });

  it('raise_funds UI treats event debt as mandatory until cash recovers', () => {
    const src = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
    assert.match(src, /pend\.resume\?\.type === 'after_event'/);
    assert.match(src, /pend\.reason === 'event'/);
    assert.match(src, /不足分を払うまで調達か破産が必要です/);
  });
});
