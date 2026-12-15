import type { Decision } from '@growth-assistant/game-core';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { connectTestDb } from '../../test/db/test-db.js';
import { FixedClock } from '../../test/fakes/fixed-clock.js';
import { replay } from './game-run.js';
import { GameRunRepository } from './game-run.repository.js';
import { GameService } from './game.service.js';
import { SCENARIO } from './scenario.js';

const testDb = connectTestDb();
const clock = new FixedClock(new Date('2026-12-15T08:00:00Z'));
const game = new GameService(new GameRunRepository(testDb.db), clock);

beforeEach(() => testDb.truncateAll());
afterAll(() => testDb.close());

// game-core engine.spec.ts의 플레이테스트 경로. 6턴만 바꾸면 7턴 정산 결과가 달라진다.
const path: Decision[] = [
  { turnId: 't1', optionIds: ['O2', 'O3', 'O4', 'I3', 'K1'] },
  { turnId: 't2', optionIds: ['R2b'] },
  { turnId: 't3', optionIds: ['R3c'] },
  { turnId: 't4', optionIds: ['R4c'] },
  { turnId: 't6', optionIds: ['R6a'] },
];
const otherT6: Decision = { turnId: 't6', optionIds: ['R6b'] };

/** 화면처럼 한 턴씩 저장한다. */
async function playTurns(runId: number, decisions: Decision[]) {
  for (let i = 1; i <= decisions.length; i++) await game.save({ runId, decisions: decisions.slice(0, i) });
}

describe('GameService', () => {
  it('끝난 판에서 6턴으로 되돌려 다른 것을 고르면 7턴 결과가 달라지고, 7턴에서 6턴으로 되돌린 경로가 남는다', async () => {
    const { id } = await game.begin();
    await playTurns(id, path);
    const firstEnding = replay(SCENARIO, path).results.at(-1);

    const rewound = await game.save({ runId: id, decisions: path.slice(0, 4), seen: 't7' });
    const replayed = await game.save({ runId: id, decisions: [...path.slice(0, 4), otherT6] });

    expect(rewound.run.status).toBe('PLAYING');
    expect(replayed.run).toMatchObject({
      status: 'FINISHED',
      decisions: [...path.slice(0, 4), otherT6],
      rewinds: [{ from: 't7', to: 't6', at: clock.now().toISOString() }],
    });
    const secondEnding = replay(SCENARIO, replayed.run.decisions).results.at(-1);
    expect(secondEnding?.turnId).toBe('t7');
    expect(secondEnding?.texts).not.toEqual(firstEnding?.texts);
    expect(replayed.context).toContain('7턴에서 6턴으로');
  });

  it('같은 목록을 다시 보내면(저장 재시도) 아무것도 바꾸지 않는다', async () => {
    const { id } = await game.begin();
    const first = await game.save({ runId: id, decisions: path.slice(0, 2) });
    clock.advance(1000);

    const retried = await game.save({ runId: id, decisions: path.slice(0, 2) });

    expect(retried.run).toEqual(first.run);
    expect((await game.load()).run).toEqual(first.run);
  });

  it.each([
    ['차례가 아닌 턴', [{ turnId: 't2', optionIds: ['R2b'] }]],
    ['없는 선택지', [{ turnId: 't1', optionIds: ['없음'] }]],
    ['단일 선택에 둘', [path[0], { turnId: 't2', optionIds: ['R2a', 'R2b'] }]],
  ] as [string, Decision[]][])('엔진이 받지 않는 결정 목록(%s)은 저장하지 않는다', async (_, decisions) => {
    const { id } = await game.begin();

    await expect(game.save({ runId: id, decisions })).rejects.toThrow();
    expect((await game.load()).run?.decisions).toEqual([]);
  });

  it('끝나기 전에는 복기 자료(결정적인 턴·핵심 원리·질문)를 주지 않는다', async () => {
    expect(await game.debrief()).toEqual({ kind: 'NO_RUN' });
    const { id } = await game.begin();
    await playTurns(id, path.slice(0, 4));

    expect(await game.debrief()).toEqual({ kind: 'NOT_FINISHED', at: 6 });

    await game.save({ runId: id, decisions: path });
    const ready = await game.debrief();
    expect(ready.kind).toBe('READY');
    const text = ready.kind === 'READY' ? ready.text : '';
    for (const p of SCENARIO.principles) expect(text).toContain(p.statement);
    for (const q of SCENARIO.debrief) expect(text).toContain(q.question);
  });

  it('새 판을 시작하면 진행 중인 판은 버린 판으로 닫히고, 지난 판은 고칠 수 없으며, 새 판이 끝나기 전에는 복기 자료를 주지 않는다', async () => {
    const old = await game.begin();
    await playTurns(old.id, path);

    const fresh = await game.begin();

    expect(fresh).toMatchObject({ status: 'PLAYING', decisions: [], rewinds: [] });
    expect((await game.load()).run?.id).toBe(fresh.id);
    expect(await game.debrief()).toEqual({ kind: 'NOT_FINISHED', at: 1 });
    await expect(game.save({ runId: old.id, decisions: path.slice(0, 1) })).rejects.toThrow('지난 판');
    expect(await testDb.count('game_run')).toBe(2);
  });

  it('카드 요약은 진행 중인 턴 번호와 되돌린 횟수다', async () => {
    expect((await game.overview()).run).toBeUndefined();
    const { id } = await game.begin();
    await playTurns(id, path.slice(0, 3));
    await game.save({ runId: id, decisions: path.slice(0, 2) });

    expect((await game.overview()).run).toEqual({ id, status: 'PLAYING', at: 3, rewinds: 1 });
  });
});
