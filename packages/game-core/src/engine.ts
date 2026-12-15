import { z } from 'zod';
import type { Condition, DecisionTurn, Option, Outcome, Scenario } from './schema.js';

/** 한 턴에서 고른 선택지. 런 기록은 이것의 목록이고, 되돌리기는 목록을 그 턴 앞에서 자르는 것이다. */
export const decisionSchema = z.strictObject({ turnId: z.string(), optionIds: z.array(z.string()) });
export type Decision = z.infer<typeof decisionSchema>;

export type Metrics = Record<string, number>;

export type TurnResult = {
  turnId: string;
  /** 이 턴에서 고른 선택지. 이벤트 턴은 빈 배열. */
  picked: string[];
  /** 맞은 결과 규칙의 문장, 시나리오에 적힌 순서대로. */
  texts: string[];
  /** 이 턴을 마친 뒤의 계기판. */
  metrics: Metrics;
};

export type Run = {
  results: TurnResult[];
  metrics: Metrics;
  /** 다음에 고를 턴. 없으면 런이 끝났다. */
  next: DecisionTurn | undefined;
};

export type PlayResult = { ok: true; run: Run } | { ok: false; turnId: string; reason: string };

export function holds(condition: Condition, picked: ReadonlySet<string>): boolean {
  if ('picked' in condition) return picked.has(condition.picked);
  if ('all' in condition) return condition.all.every((c) => holds(c, picked));
  if ('any' in condition) return condition.any.some((c) => holds(c, picked));
  return !holds(condition.not, picked);
}

/** 앞 턴까지 고른 것으로 지금 고를 수 있는 선택지. */
export function availableOptions(turn: DecisionTurn, picked: ReadonlySet<string>): Option[] {
  return turn.decision.options.filter((o) => o.requires === undefined || holds(o.requires, picked));
}

/**
 * 결정 목록으로 런을 처음부터 다시 계산한다. 같은 시나리오와 같은 결정이면 결과도 늘 같다.
 * 이벤트 턴은 고를 것이 없으므로 앞 결정 뒤에 저절로 지나간다. 결정이 남은 턴보다 적으면 다음 결정 턴에서 멈춘다.
 */
export function playRun(scenario: Scenario, decisions: readonly Decision[]): PlayResult {
  const picked = new Set<string>();
  let metrics: Metrics = Object.fromEntries(scenario.metrics.map((m) => [m.id, m.initial]));
  const results: TurnResult[] = [];
  let pending = 0;

  for (const turn of scenario.turns) {
    let turnPicks: string[] = [];
    if (turn.kind === 'decision') {
      const decision = decisions[pending];
      if (decision === undefined) return { ok: true, run: { results, metrics, next: turn } };
      if (decision.turnId !== turn.id)
        return { ok: false, turnId: turn.id, reason: `${turn.id} 차례에 ${decision.turnId}의 결정이 왔다` };
      const problem = invalidPick(turn, decision.optionIds, picked);
      if (problem !== undefined) return { ok: false, turnId: turn.id, reason: problem };
      turnPicks = decision.optionIds;
      pending += 1;
    }
    for (const optionId of turnPicks) picked.add(optionId);

    const matched = turn.outcomes.filter((o) => o.when === undefined || holds(o.when, picked));
    metrics = applyEffects(
      metrics,
      matched.flatMap((o) => o.effects),
    );
    results.push({ turnId: turn.id, picked: turnPicks, texts: matched.map((o) => o.text), metrics });
  }

  if (pending < decisions.length)
    return { ok: false, turnId: decisions[pending]?.turnId ?? '', reason: '런이 끝난 뒤에도 결정이 남았다' };
  return { ok: true, run: { results, metrics, next: undefined } };
}

function invalidPick(turn: DecisionTurn, optionIds: string[], picked: ReadonlySet<string>): string | undefined {
  const available = new Set(availableOptions(turn, picked).map((o) => o.id));
  const unknown = optionIds.filter((o) => !available.has(o));
  if (unknown.length > 0) return `고를 수 없는 선택지: ${unknown.join(', ')}`;
  if (new Set(optionIds).size !== optionIds.length) return '같은 선택지를 두 번 골랐다';
  if (turn.decision.mode === 'single' && optionIds.length !== 1) return '하나만 골라야 한다';
  return undefined;
}

function applyEffects(metrics: Metrics, effects: Outcome['effects']): Metrics {
  const next = { ...metrics };
  for (const { metric, op, value } of effects) {
    const current = next[metric] ?? 0;
    switch (op) {
      case 'add':
        next[metric] = current + value;
        break;
      case 'multiply':
        next[metric] = current * value;
        break;
      case 'set':
        next[metric] = value;
        break;
      default: {
        const exhaustive: never = op;
        throw new Error(`알 수 없는 효과: ${String(exhaustive)}`);
      }
    }
  }
  return next;
}
