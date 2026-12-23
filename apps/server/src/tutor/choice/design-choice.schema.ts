import { sql } from 'drizzle-orm';
import { bigint, check, integer, jsonb, pgTable, text, timestamp, varchar } from 'drizzle-orm/pg-core';
import type { DesignChoiceDraft } from './design-choice.js';

/**
 * 개발 작업 중 띄운 설계 선택 카드 하나 (설계 문서 5.9). 보기는 화면에 보인 순서(섞은 뒤)로 저장한다.
 * 답하지 않고 지나간 카드도 남겨 얼마나 답하는지 본다. 숙련도와 복습 일정에는 반영하지 않는다.
 */
export const designChoice = pgTable(
  'design_choice',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    project: varchar('project', { length: 64 }).notNull(),
    situation: text('situation').notNull(),
    question: text('question').notNull(),
    options: jsonb('options').$type<DesignChoiceDraft['options']>().notNull(),
    point: text('point').notNull(),
    /** 처음 고른 보기의 번호(1부터). 아직 고르지 않았으면 없다. */
    picked: integer('picked'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    answeredAt: timestamp('answered_at', { withTimezone: true }),
  },
  (t) => [check('design_choice_answered_check', sql`(${t.picked} IS NULL) = (${t.answeredAt} IS NULL)`)],
);
