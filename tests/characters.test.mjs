import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHARACTERS,
  characterLine,
  characterLinesFor,
  characterLineFromStore,
  sanitizeCharLines,
  setCharacterLineOverrides,
  normalizeCharacterId,
  normalizeLobbyCharacters,
} from '../js/characters.js';
import { createGame, serializeState, restoreState } from '../js/engine.js';
import {
  ACTION_POSE,
  FRAME_KEYS,
  boardFrameIndex,
  cardPoseKey,
  frameCell,
  poseForAction,
} from '../js/charSprites.js';
import { LINE_ACTIONS } from '../js/characters.js';
import { existsSync } from 'node:fs';

describe('characters', () => {
  it('ships unique characters with sprites, lines, and head scale', () => {
    assert.equal(CHARACTERS.length, 15);
    const ids = new Set(CHARACTERS.map((c) => c.id));
    assert.equal(ids.size, 15);
    for (const id of ['akari', 'lira', 'sena', 'kuru', 'iwa']) {
      assert.ok(CHARACTERS.some((c) => c.id === id));
    }
    assert.equal(CHARACTERS.find((c) => c.id === 'yoru')?.float, true);
    assert.equal(CHARACTERS.find((c) => c.id === 'leaf')?.scale, 0.5);
    for (const c of CHARACTERS) {
      assert.match(c.sprite, /assets\/chars\//);
      assert.ok(existsSync(new URL(`../${c.sprite.replace(/^\.\//, '')}`, import.meta.url)));
      assert.ok(c.lines.roll);
      assert.ok(c.lines.buy);
      assert.ok(c.headFrac > 0.2 && c.headFrac < 0.8);
    }
  });

  it('maps every speech action onto the shared 15-frame sheet', () => {
    assert.equal(FRAME_KEYS.length, 15);
    for (const act of LINE_ACTIONS) {
      assert.ok(ACTION_POSE[act.id], act.id);
      assert.ok(FRAME_KEYS.includes(poseForAction(act.id)));
    }
    assert.deepEqual(frameCell(0), { index: 0, col: 0, row: 0 });
    assert.deepEqual(frameCell(14), { index: 14, col: 4, row: 2 });
    assert.equal(boardFrameIndex({ moving: true, now: 0 }), 1);
    assert.equal(boardFrameIndex({
      moving: true,
      now: 0,
      poseKey: 'surprised',
      poseUntil: 99999,
    }), 1);
    assert.equal(boardFrameIndex({ bankrupt: true }), 14);
    assert.equal(boardFrameIndex({ acting: true }), 0);
    assert.equal(cardPoseKey({ lucky: true }), 'joy');
    assert.equal(cardPoseKey({ acting: true }), 'idle');
    assert.equal(poseForAction('fivebuy'), 'attack');
    assert.equal(poseForAction('seize'), 'angry');
    assert.equal(poseForAction('stocksell'), 'worried');
    assert.equal(poseForAction('mgloss'), 'sad');
    assert.equal(poseForAction('warp'), 'surprised');
    assert.ok(LINE_ACTIONS.length >= 28);
    assert.equal(characterLine('mira', 'invest'), 'このお店、もっと強くするよ');
  });

  it('prevents duplicate picks and falls back to a free character', () => {
    assert.equal(normalizeCharacterId('mira', 0, []), 'mira');
    assert.equal(normalizeCharacterId('mira', 1, ['mira']), 'haku');
    const seats = normalizeLobbyCharacters([
      { characterId: 'kai' },
      { characterId: 'kai' },
      { characterId: 'nope' },
    ]);
    assert.deepEqual(seats.map((s) => s.characterId), ['kai', 'mira', 'haku']);
  });

  it('uses custom speech when provided, otherwise action default', () => {
    setCharacterLineOverrides({});
    assert.equal(characterLine('mira', 'roll'), 'えいっ、出ろっ！');
    assert.equal(characterLine('mira', 'roll', '指定のセリフ'), '指定のセリフ');
  });

  it('picks randomly when one condition has multiple lines', () => {
    setCharacterLineOverrides({ mira: { roll: ['いち', 'に'] } });
    assert.deepEqual(characterLinesFor('mira', 'roll'), ['いち', 'に']);
    const seen = new Set();
    for (let i = 0; i < 40; i++) seen.add(characterLine('mira', 'roll'));
    assert.ok([...seen].every((line) => line === 'いち' || line === 'に'));
    assert.equal(seen.size, 2);
    setCharacterLineOverrides({});
  });

  it('uses each owner store instead of the shared override table', () => {
    setCharacterLineOverrides({ mira: { roll: ['ホストのセリフ'] } });
    const guestStore = sanitizeCharLines({
      mira: { roll: ['ゲストのセリフ', ''] },
      nope: { roll: ['無効'] },
    });
    assert.deepEqual(guestStore.mira.roll, ['ゲストのセリフ']);
    assert.equal(guestStore.nope, undefined);
    assert.equal(characterLineFromStore(guestStore, 'mira', 'roll'), 'ゲストのセリフ');
    assert.equal(characterLine('mira', 'roll'), 'ホストのセリフ');
    setCharacterLineOverrides({});
  });

  it('createGame stores unique characterId and restore keeps it', () => {
    const g = createGame({
      players: [
        { name: 'A', characterId: 'shion' },
        { name: 'B', characterId: 'shion' },
      ],
      seed: 1,
    });
    assert.equal(g.players[0].characterId, 'shion');
    assert.notEqual(g.players[1].characterId, 'shion');
    const snap = restoreState(serializeState(g));
    assert.equal(snap.players[0].characterId, 'shion');
    assert.equal(snap.players[1].characterId, g.players[1].characterId);
  });

  it('createGame keeps each player line store and drops it for CPU', () => {
    const g = createGame({
      players: [
        { name: 'A', characterId: 'mira', charLines: { mira: { roll: ['Aの出目'] } } },
        { name: 'B', characterId: 'haku', isCPU: true, charLines: { haku: { roll: ['CPUには残さない'] } } },
      ],
      seed: 2,
    });
    assert.deepEqual(g.players[0].charLines.mira.roll, ['Aの出目']);
    assert.deepEqual(g.players[1].charLines, {});
    const snap = restoreState(serializeState(g));
    assert.deepEqual(snap.players[0].charLines.mira.roll, ['Aの出目']);
  });
});
