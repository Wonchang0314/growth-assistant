import { z } from 'zod';
import { availableOptions, playRun } from './engine.js';
import { scenarioSchema, type Condition, type Decision, type DecisionTurn, type Scenario } from './schema.js';

export type Issue = {
  code:
    | 'schema'
    | 'duplicate-id'
    | 'unknown-ref'
    | 'too-few-options'
    | 'uncovered-turn'
    | 'decisive-without-effect'
    | 'invalid-path';
  message: string;
};

export type ValidateResult = { ok: true; scenario: Scenario } | { ok: false; issues: Issue[] };

/**
 * 시나리오를 파싱하고 구조를 검사한다. 실제 DB가 없으므로 이것이 시나리오 검증의 전부이고,
 * 떨어진 시나리오는 고치지 않고 버린다(게임 설계 문서 "생성과 검증").
 * 모든 선택 경로를 끝까지 돌려 본다: 결과 규칙이 없는 턴, 고를 것이 하나뿐인 단일 선택, 대가가 드러나지 않는 결정적인 턴.
 */
export function validateScenario(input: unknown): ValidateResult {
  const parsed = scenarioSchema.safeParse(input);
  if (!parsed.success) return { ok: false, issues: [{ code: 'schema', message: z.prettifyError(parsed.error) }] };
  const scenario = parsed.data;

  const refIssues = checkRefs(scenario);
  if (refIssues.length > 0) return { ok: false, issues: refIssues };

  const issues = checkPaths(scenario);
  return issues.length > 0 ? { ok: false, issues } : { ok: true, scenario };
}

function checkRefs(scenario: Scenario): Issue[] {
  const issues: Issue[] = [];
  const unknown = (where: string, ref: string) =>
    issues.push({ code: 'unknown-ref', message: `${where}: 없는 id ${ref}` });
  const duplicates = (kind: string, ids: string[]) => {
    for (const dup of ids.filter((v, i) => ids.indexOf(v) !== i))
      issues.push({ code: 'duplicate-id', message: `${kind} id가 겹친다: ${dup}` });
  };

  const decisionTurns = scenario.turns.filter((t) => t.kind === 'decision');
  duplicates(
    '턴',
    scenario.turns.map((t) => t.id),
  );
  duplicates(
    '선택지',
    decisionTurns.flatMap((t) => t.decision.options.map((o) => o.id)),
  );
  duplicates(
    '계기판',
    scenario.metrics.map((m) => m.id),
  );
  duplicates(
    '원리',
    scenario.principles.map((p) => p.id),
  );

  const metricIds = new Set(scenario.metrics.map((m) => m.id));
  // 조건은 앞에서 나온 선택지만 가리킨다. requires는 앞 턴까지, 결과 규칙은 그 턴까지.
  const seen = new Set<string>();
  for (const turn of scenario.turns) {
    const options = turn.kind === 'decision' ? turn.decision.options : [];
    for (const option of options)
      for (const ref of conditionRefs(option.requires)) if (!seen.has(ref)) unknown(`${turn.id}/${option.id}`, ref);
    for (const option of options) seen.add(option.id);
    for (const outcome of turn.outcomes) {
      for (const ref of conditionRefs(outcome.when)) if (!seen.has(ref)) unknown(`${turn.id} 결과`, ref);
      for (const effect of outcome.effects)
        if (!metricIds.has(effect.metric)) unknown(`${turn.id} 효과`, effect.metric);
    }
  }

  const decisionTurnIds = new Set(decisionTurns.map((t) => t.id));
  for (const { turnId } of scenario.decisiveTurns)
    if (!decisionTurnIds.has(turnId)) unknown('결정적인 턴(결정 턴이어야 한다)', turnId);
  const turnIds = new Set(scenario.turns.map((t) => t.id));
  for (const principle of scenario.principles)
    for (const turnId of principle.turnIds) if (!turnIds.has(turnId)) unknown(`원리 ${principle.id}`, turnId);
  const principleIds = new Set(scenario.principles.map((p) => p.id));
  for (const question of scenario.debrief)
    for (const ref of question.principleIds) if (!principleIds.has(ref)) unknown(`복기 ${question.id}`, ref);
  return issues;
}

function conditionRefs(condition: Condition | undefined): string[] {
  if (condition === undefined) return [];
  if ('picked' in condition) return [condition.picked];
  if ('all' in condition) return condition.all.flatMap(conditionRefs);
  if ('any' in condition) return condition.any.flatMap(conditionRefs);
  return conditionRefs(condition.not);
}

function checkPaths(scenario: Scenario): Issue[] {
  const issues = new Map<string, Issue>();
  const report = (key: string, issue: Issue) => {
    if (!issues.has(key)) issues.set(key, issue);
  };
  // 결정적인 턴마다: 그 턴만 다른 경로들이 그 뒤 턴에서 다른 결과 문장을 내는가.
  // 계기판은 비교하지 않는다. 효과가 있는 선택은 무엇이든 뒤 턴의 계기판 숫자를 바꾸기 때문이다.
  const laterByRest = new Map(scenario.decisiveTurns.map((d) => [d.turnId, new Map<string, Set<string>>()]));

  const onFewOptions = (turn: DecisionTurn) => {
    report(`few:${turn.id}`, {
      code: 'too-few-options',
      message: `${turn.id}: 어떤 경로에서는 고를 수 있는 선택지가 2개보다 적다`,
    });
  };
  for (const path of allPaths(scenario, onFewOptions)) {
    const played = playRun(scenario, path);
    if (!played.ok) {
      report(`path:${played.turnId}`, { code: 'invalid-path', message: `${played.turnId}: ${played.reason}` });
      continue;
    }
    const { results } = played.run;
    for (const result of results)
      if (result.texts.length === 0)
        report(`cover:${result.turnId}`, {
          code: 'uncovered-turn',
          message: `${result.turnId}: 결과 규칙이 하나도 맞지 않는 경로가 있다 (${JSON.stringify(path)})`,
        });
    for (const [turnId, groups] of laterByRest) {
      const rest = JSON.stringify(path.filter((d) => d.turnId !== turnId));
      const later = JSON.stringify(
        results.slice(results.findIndex((r) => r.turnId === turnId) + 1).map((r) => r.texts),
      );
      groups.set(rest, (groups.get(rest) ?? new Set()).add(later));
    }
  }

  for (const [turnId, groups] of laterByRest)
    if (![...groups.values()].some((laters) => laters.size > 1))
      report(`decisive:${turnId}`, {
        code: 'decisive-without-effect',
        message: `${turnId}: 이 턴의 선택을 바꿔도 그 뒤 결과가 달라지는 경로가 없다`,
      });
  return [...issues.values()];
}

/** 고를 수 있는 모든 결정 목록. 복수 선택 턴은 고를 수 있는 선택지의 모든 부분집합을 돈다. */
function* allPaths(scenario: Scenario, onFewOptions: (turn: DecisionTurn) => void): Generator<Decision[]> {
  const turns = scenario.turns.filter((t) => t.kind === 'decision');

  function* walk(index: number, picked: ReadonlySet<string>, path: Decision[]): Generator<Decision[]> {
    const turn = turns[index];
    if (turn === undefined) {
      yield path;
      return;
    }
    const available = availableOptions(turn, picked).map((o) => o.id);
    if (turn.decision.mode === 'single' && available.length < 2) onFewOptions(turn);
    const choices = turn.decision.mode === 'single' ? available.map((o) => [o]) : subsets(available);
    for (const optionIds of choices)
      yield* walk(index + 1, new Set([...picked, ...optionIds]), [...path, { turnId: turn.id, optionIds }]);
  }
  yield* walk(0, new Set(), []);
}

function subsets(items: string[]): string[][] {
  return items.reduce<string[][]>((acc, item) => [...acc, ...acc.map((s) => [...s, item])], [[]]);
}
