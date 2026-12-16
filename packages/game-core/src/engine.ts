// 엔진은 게임 화면(브라우저)에도 묶여 들어가므로 타입만 import한다. zod를 런타임에 끌어오면 화면이 수백 KB 커진다.
import type { Condition, Decision, DecisionTurn, Grade, Metric, Option, Outcome, Scenario } from './schema.js';

export type Metrics = Record<string, number>;

/** 결정 하나의 판정. 복수 선택은 틀린 보기(넣어야 했는데 빠뜨림 + 넣지 않아도 됐는데 넣음)도 준다. */
export type Verdict = { grade: Grade; wrong: string[] };

export type TurnResult = {
  turnId: string;
  /** 이 턴에서 고른 선택지. 이벤트 턴은 빈 배열. */
  picked: string[];
  /** 맞은 결과 규칙의 문장, 시나리오에 적힌 순서대로. */
  texts: string[];
  /** 이 턴을 마친 뒤의 지표. */
  metrics: Metrics;
  /** 결정 턴의 판정. 이벤트 턴은 없다. */
  verdict: Verdict | undefined;
};

export type MetricStatus = 'OK' | 'WARN' | 'BAD';

/** 지표는 모두 낮을수록 좋다. `warn` 이상이면 주의, `bad` 이상이면 장애. */
export function metricStatus(metric: Pick<Metric, 'warn' | 'bad'>, value: number): MetricStatus {
  if (value >= metric.bad) return 'BAD';
  if (value >= metric.warn) return 'WARN';
  return 'OK';
}

/**
 * 결정을 판정한다 (ADR-0049). 단일 선택은 고른 선택지의 등급이다.
 * 복수 선택은 고를 수 있었던 보기마다 넣어야 했는지와 비교해 틀린 수가 0이면 최선, 1~2면 낫배드, 3 이상이면 최악이다.
 */
export function judge(turn: DecisionTurn, optionIds: readonly string[], pickedBefore: ReadonlySet<string>): Verdict {
  if (turn.decision.mode === 'single') {
    const grade = turn.decision.options.find((o) => o.id === optionIds[0])?.grade;
    if (grade === undefined) throw new Error(`${turn.id}: 고르지 않았거나 없는 선택지 ${optionIds.join(', ')}`);
    return { grade, wrong: [] };
  }
  const shown = new Set(availableOptions(turn, pickedBefore).map((o) => o.id));
  const wrong = turn.decision.options
    .filter((o) => shown.has(o.id) && o.include !== optionIds.includes(o.id))
    .map((o) => o.id);
  return { grade: gradeByWrongCount(wrong.length), wrong };
}

export type JudgedPick = Decision & { verdict: Verdict };

/**
 * 턴마다 처음 고른 결정의 판정 (ADR-0049, 되돌려 다시 골라도 기록은 처음 선택으로 한다). 시나리오 순서대로 돌려준다.
 * 처음 선택들은 되돌리기 때문에 한 경로가 아닐 수 있어, 앞 턴들의 처음 선택을 고른 것으로 보고 판정한다.
 */
export function judgeFirstPicks(scenario: Scenario, firstPicks: readonly Decision[]): JudgedPick[] {
  const picked = new Set<string>();
  const judged: JudgedPick[] = [];
  for (const turn of scenario.turns) {
    const first = firstPicks.find((d) => d.turnId === turn.id);
    if (turn.kind !== 'decision' || first === undefined) continue;
    judged.push({ ...first, verdict: judge(turn, first.optionIds, picked) });
    for (const optionId of first.optionIds) picked.add(optionId);
  }
  return judged;
}

function gradeByWrongCount(count: number): Grade {
  if (count === 0) return 'BEST';
  if (count <= 2) return 'NOT_BAD';
  return 'WORST';
}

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
    let verdict: Verdict | undefined;
    if (turn.kind === 'decision') {
      const decision = decisions[pending];
      if (decision === undefined) return { ok: true, run: { results, metrics, next: turn } };
      if (decision.turnId !== turn.id)
        return { ok: false, turnId: turn.id, reason: `${turn.id} 차례에 ${decision.turnId}의 결정이 왔다` };
      const problem = invalidPick(turn, decision.optionIds, picked);
      if (problem !== undefined) return { ok: false, turnId: turn.id, reason: problem };
      turnPicks = decision.optionIds;
      verdict = judge(turn, turnPicks, picked);
      pending += 1;
    }
    for (const optionId of turnPicks) picked.add(optionId);

    const matched = turn.outcomes.filter((o) => o.when === undefined || holds(o.when, picked));
    metrics = applyEffects(
      metrics,
      matched.flatMap((o) => o.effects),
    );
    results.push({ turnId: turn.id, picked: turnPicks, texts: matched.map((o) => o.text), metrics, verdict });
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
