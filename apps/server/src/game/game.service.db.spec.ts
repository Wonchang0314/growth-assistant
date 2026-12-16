import type { Decision } from '@growth-assistant/game-core';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { connectTestDb } from '../../test/db/test-db.js';
import { FixedClock } from '../../test/fakes/fixed-clock.js';
import { ConceptRepository } from '../core/knowledge/concept.repository.js';
import { ConceptService } from '../core/knowledge/concept.service.js';
import { ExperienceRepository } from '../core/memory/experience.repository.js';
import { MasteryRepository } from '../tutor/mastery/mastery.repository.js';
import { MasteryService } from '../tutor/mastery/mastery.service.js';
import { StudyNoteRepository } from '../tutor/study/study-note.repository.js';
import { studyNote } from '../tutor/study/study-note.schema.js';
import { StudyNoteService } from '../tutor/study/study-note.service.js';
import { replay } from './game-run.js';
import { GameRunRepository } from './game-run.repository.js';
import { GameService } from './game.service.js';
import { SCENARIO } from './scenario.js';

const testDb = connectTestDb();
const clock = new FixedClock(new Date('2026-12-15T08:00:00Z'));
const concepts = new ConceptService(new ConceptRepository(testDb.db));
const mastery = new MasteryService(new MasteryRepository(testDb.db), concepts);
const studyNotes = new StudyNoteService(
  new StudyNoteRepository(testDb.db),
  new ExperienceRepository(testDb.db),
  concepts,
  mastery,
  clock,
);
const game = new GameService(new GameRunRepository(testDb.db), studyNotes, clock);

beforeEach(() => testDb.truncateAll());
afterAll(() => testDb.close());

// 1턴 낫배드(K2·K3 빠뜨림), 2턴 최선, 3턴 낫배드, 4턴 최선, 6턴 최선. 6턴만 바꾸면 7턴 정산 결과가 달라진다.
const path: Decision[] = [
  { turnId: 't1', optionIds: ['O2', 'O4', 'I3', 'K1'] },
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
  it('끝난 회차에서 6턴으로 되돌려 다른 것을 고르면 7턴 결과가 달라지고, 되돌린 경로는 남되 처음 선택은 그대로다', async () => {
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
      firstPicks: path,
    });
    const secondEnding = replay(SCENARIO, replayed.run.decisions).results.at(-1);
    expect(secondEnding?.turnId).toBe('t7');
    expect(secondEnding?.texts).not.toEqual(firstEnding?.texts);
    expect(replayed.context).toContain('7턴에서 6턴으로');
    expect(replayed.context).toContain('6턴 분기 등급 재산정 · 최선');
  });

  it('회차가 처음 끝날 때만 처음 선택 기준으로 학습 기록을 남기고, 최선이 아닌 선택의 이유를 헷갈린 점으로 쓴다', async () => {
    const { id } = await game.begin();
    await playTurns(id, path.slice(0, 4));
    expect(await testDb.count('study_note')).toBe(0);

    await game.save({ runId: id, decisions: path });
    await game.save({ runId: id, decisions: path.slice(0, 4), seen: 't7' });
    await game.save({ runId: id, decisions: [...path.slice(0, 4), otherT6] });

    const notes = await testDb.db.select().from(studyNote);
    expect(notes).toHaveLength(1);
    expect(notes[0]?.topic).toBe('설계 훈련: 반찬 정기배송');
    expect(notes[0]?.summary).toContain('1턴 오픈 전날: 스키마 확정 · 낫배드');
    expect(notes[0]?.confusedPoints).toEqual([
      expect.stringMatching(/^1턴 오픈 전날: 스키마 확정: "인덱스 orders\(customer_id\)"을 넣지 않았다\. /),
      expect.stringMatching(/^1턴 오픈 전날: 스키마 확정: "인덱스 orders\(ordered_at\)"을 넣지 않았다\. /),
      expect.stringMatching(/^3턴 가격 인상 공지: "가격 이력 테이블"을 골랐다\(낫배드\)\. /),
    ]);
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

  it('새 회차를 시작하면 진행 중인 회차는 버린 회차로 닫히고, 지난 회차는 고칠 수 없다', async () => {
    const old = await game.begin();
    await playTurns(old.id, path.slice(0, 2));

    const fresh = await game.begin();

    expect(fresh).toMatchObject({ status: 'PLAYING', decisions: [], rewinds: [], firstPicks: [] });
    expect((await game.load()).run?.id).toBe(fresh.id);
    await expect(game.save({ runId: old.id, decisions: path.slice(0, 1) })).rejects.toThrow('지난 회차');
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
