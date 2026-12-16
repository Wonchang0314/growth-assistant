import type { Decision } from '@growth-assistant/game-core';
import { sql } from 'drizzle-orm';
import { bigint, check, index, jsonb, pgTable, timestamp, uniqueIndex, varchar } from 'drizzle-orm/pg-core';
import type { Rewind } from './game-run.js';

export const GAME_RUN_STATUSES = ['PLAYING', 'FINISHED', 'ABANDONED'] as const;
export type GameRunStatus = (typeof GAME_RUN_STATUSES)[number];

/**
 * 설계 훈련 회차 하나의 기록 (ADR-0047·0049). 결정 목록이 원본이고 결과는 game-core 엔진으로 다시 계산한다.
 * 되돌린 경로는 결정 목록이 줄어든 저장마다 하나씩 쌓는다. 처음 선택(`first_picks`)은 턴마다 처음 고른 결정이고,
 * 등급과 학습 기록은 이것으로 매긴다. 버린 회차(ABANDONED)도 지우지 않는다.
 */
export const gameRun = pgTable(
  'game_run',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    scenarioId: varchar('scenario_id', { length: 64 }).notNull(),
    status: varchar('status', { length: 16, enum: GAME_RUN_STATUSES }).notNull(),
    decisions: jsonb('decisions').$type<Decision[]>().notNull(),
    rewinds: jsonb('rewinds').$type<Rewind[]>().notNull(),
    firstPicks: jsonb('first_picks').$type<Decision[]>().notNull().default([]),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
    /** 처음 끝난 시각. 끝난 뒤 되돌려 진행 중이 되어도 지우지 않는다. */
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (t) => [
    // 시나리오마다 진행 중인 판은 하나다.
    uniqueIndex('uq_game_run_playing')
      .on(t.scenarioId)
      .where(sql`${t.status} = 'PLAYING'`),
    // 시나리오의 가장 최근 판을 찾는다.
    index('idx_game_run_scenario').on(t.scenarioId, t.id.desc()),
    check('game_run_status_check', sql`${t.status} IN ('PLAYING', 'FINISHED', 'ABANDONED')`),
  ],
);
