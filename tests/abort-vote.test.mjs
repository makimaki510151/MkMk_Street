/**
 * 中断投票は参加者より1人少ない賛成で可決し、途中結果を残す。
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame,
  startAbortVote,
  castAbortVote,
  abortVoteNeeded,
  buildGameResults,
  formatGameResultsExport,
  serializeState,
  restoreState,
} from '../js/engine.js';

describe('abort vote', () => {
  it('needs one fewer yes vote than human participants', () => {
    const g = createGame({
      players: [
        { name: 'A' },
        { name: 'B' },
        { name: 'C', isCPU: true },
        { name: 'D' },
      ],
      seed: 1,
    });
    assert.equal(abortVoteNeeded(g), 2);
  });

  it('passes when yes votes reach participants minus one and records results', () => {
    const g = createGame({
      players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }],
      seed: 2,
      cash: 1800,
    });
    g.players[1].cash = 2600;
    const started = startAbortVote(g, 0);
    assert.equal(started.ok, true);
    assert.equal(g.phase === 'gameover', false);
    assert.equal(g.abortVote?.yes.length, 1);
    const voted = castAbortVote(g, 1, true);
    assert.equal(voted.ok, true);
    assert.equal(voted.passed, true);
    assert.equal(g.phase, 'gameover');
    assert.equal(g.endedByAbort, true);
    assert.equal(g.abortVote, null);
    assert.equal(g.winnerId, 1);
    const results = buildGameResults(g);
    assert.equal(results.endedByAbort, true);
    assert.equal(results.ranking[0].id, 1);
    const payload = formatGameResultsExport(results, { mapId: g.mapId, mapName: g.mapName });
    assert.equal(payload.endedByAbort, true);
    const restored = restoreState(serializeState(g));
    assert.equal(restored.endedByAbort, true);
    assert.equal(restored.phase, 'gameover');
  });

  it('rejects when remaining votes cannot reach the threshold', () => {
    const g = createGame({
      players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }],
      seed: 3,
    });
    assert.equal(startAbortVote(g, 0).ok, true);
    assert.equal(castAbortVote(g, 1, false).rejected, undefined);
    const no = castAbortVote(g, 2, false);
    assert.equal(no.ok, true);
    assert.equal(no.rejected, true);
    assert.equal(g.abortVote, null);
    assert.notEqual(g.phase, 'gameover');
  });

  it('lets a lone human abort immediately', () => {
    const g = createGame({
      players: [{ name: 'A' }, { name: 'CPU', isCPU: true }],
      seed: 4,
    });
    assert.equal(abortVoteNeeded(g), 0);
    const started = startAbortVote(g, 0);
    assert.equal(started.passed, true);
    assert.equal(g.phase, 'gameover');
    assert.equal(g.endedByAbort, true);
  });
});
