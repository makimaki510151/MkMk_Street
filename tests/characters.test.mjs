import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHARACTERS,
  characterLine,
  characterLinesFor,
  setCharacterLineOverrides,
  normalizeCharacterId,
  normalizeLobbyCharacters,
} from '../js/characters.js';
import { createGame, serializeState, restoreState } from '../js/engine.js';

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
      assert.ok(c.lines.roll);
      assert.ok(c.lines.buy);
      assert.ok(c.headFrac > 0.2 && c.headFrac < 0.8);
    }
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
});
