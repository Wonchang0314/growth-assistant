import {
  judgeFirstPicks,
  playRun,
  type Decision,
  type Grade,
  type Option,
  type Run,
  type Scenario,
} from '@growth-assistant/game-core';
import { z } from 'zod';
import { turnNumber } from './scenario.js';

/** 되돌린 경로 하나: `from` 턴까지 본 뒤 `to` 턴부터 다시 골랐다. 둘이 같으면 그 턴을 다시 고른 것이다. */
export const rewindSchema = z.strictObject({ from: z.string(), to: z.string(), at: z.iso.datetime() });
export type Rewind = z.infer<typeof rewindSchema>;

/** 결정 목록으로 런을 다시 계산한다. 엔진이 받지 않는 목록(차례가 틀림, 고를 수 없는 선택지 등)이면 던진다. */
export function replay(scenario: Scenario, decisions: readonly Decision[]): Run {
  const result = playRun(scenario, decisions);
  if (!result.ok) throw new Error(`${result.turnId}: ${result.reason}`);
  return result.run;
}

/**
 * 저장된 결정 목록(before)이 새 목록(after)으로 바뀔 때 되돌린 경로. before를 그대로 두고 덧붙였으면 없다.
 * `seen`은 화면이 되돌리기 직전에 보고 있던 턴이다. before로 결과가 나온 턴이 아니면 마지막으로 결과가 나온 턴으로 본다.
 */
export function rewindBetween(
  scenario: Scenario,
  { before, after, seen }: { before: readonly Decision[]; after: readonly Decision[]; seen?: string },
): Omit<Rewind, 'at'> | undefined {
  const kept = before.findIndex((d, i) => !sameDecision(d, after[i]));
  const redone = before[kept];
  if (redone === undefined) return undefined;
  const shown = replay(scenario, before).results.map((r) => r.turnId);
  const from = seen !== undefined && shown.includes(seen) ? seen : shown.at(-1);
  return { from: from ?? redone.turnId, to: redone.turnId };
}

function sameDecision(a: Decision, b: Decision | undefined): boolean {
  return (
    b !== undefined &&
    a.turnId === b.turnId &&
    a.optionIds.length === b.optionIds.length &&
    a.optionIds.every((o) => b.optionIds.includes(o))
  );
}

export const GRADE_LABEL: Record<Grade, string> = { BEST: '최선', NOT_BAD: '낫배드', WORST: '최악' };

/** 처음 선택 기준 턴별 등급 (예: "1턴 오픈 전날: 스키마 확정 · 낫배드"). */
export function describeGrades(scenario: Scenario, firstPicks: readonly Decision[]): string {
  return judgeFirstPicks(scenario, firstPicks)
    .map((p) => `${turnNumber(scenario, p.turnId)}턴 ${titleOf(scenario, p.turnId)} · ${GRADE_LABEL[p.verdict.grade]}`)
    .join('\n');
}

/**
 * 최선이 아닌 처음 선택마다 고른 것과 그 이유. 학습 기록의 헷갈린 점이 되어 다음 복습 문제가 겨냥한다.
 * 복수 선택 턴은 틀린 보기마다(넣지 않아도 되는데 넣음, 넣어야 하는데 빠뜨림) 하나씩이다.
 */
export function missedPoints(scenario: Scenario, firstPicks: readonly Decision[]): string[] {
  return judgeFirstPicks(scenario, firstPicks).flatMap(({ turnId, optionIds, verdict }) => {
    const turn = scenario.turns.find((t) => t.id === turnId);
    if (turn?.kind !== 'decision' || verdict.grade === 'BEST') return [];
    const head = `${turnNumber(scenario, turnId)}턴 ${turn.title}`;
    const options: readonly Option[] = turn.decision.options;
    if (turn.decision.mode === 'single') {
      const chosen = options.find((o) => o.id === optionIds[0]);
      return chosen ? [`${head}: "${chosen.label}"을 골랐다(${GRADE_LABEL[verdict.grade]}). ${chosen.why}`] : [];
    }
    return options
      .filter((o) => verdict.wrong.includes(o.id))
      .map((o) => `${head}: "${o.label}"을 ${optionIds.includes(o.id) ? '넣었다' : '넣지 않았다'}. ${o.why}`);
  });
}

function titleOf(scenario: Scenario, turnId: string): string {
  return scenario.turns.find((t) => t.id === turnId)?.title ?? turnId;
}

/** 턴마다 고른 선택지와 결과 문장. 대화 맥락에 쓰는 글이다. */
export function describeTimeline(scenario: Scenario, decisions: readonly Decision[]): string {
  const run = replay(scenario, decisions);
  return run.results
    .map(({ turnId, picked, texts }) => {
      const turn = scenario.turns.find((t) => t.id === turnId);
      const labels =
        turn?.kind === 'decision'
          ? picked.map((id) => turn.decision.options.find((o) => o.id === id)?.label ?? id)
          : [];
      const choice = labels.length > 0 ? ` / 고름: ${labels.join(', ')}` : '';
      return `${turnNumber(scenario, turnId)}턴 ${turn?.title ?? turnId}${choice}\n  결과: ${texts.join(' ')}`;
    })
    .join('\n');
}

/** 되돌린 경로를 한 줄로 (예: "7턴에서 6턴으로, 6턴에서 4턴으로"). 없으면 "되돌리지 않음". */
export function describeRewinds(scenario: Scenario, rewinds: readonly Pick<Rewind, 'from' | 'to'>[]): string {
  if (rewinds.length === 0) return '되돌리지 않음';
  return rewinds
    .map(({ from, to }) =>
      from === to
        ? `${turnNumber(scenario, to)}턴을 다시 고름`
        : `${turnNumber(scenario, from)}턴에서 ${turnNumber(scenario, to)}턴으로`,
    )
    .join(', ');
}
