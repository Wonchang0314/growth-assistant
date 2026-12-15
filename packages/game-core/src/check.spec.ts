import { describe, expect, it } from 'vitest';
import normalization01 from '../scenarios/normalization-01.json' with { type: 'json' };
import { validateScenario } from './check.js';
import { scenarioSchema, type DecisionTurn, type Scenario, type Turn } from './schema.js';

/** 정상 시나리오를 새로 파싱해(새 객체) 한 곳만 고친다. */
function broken(change: (s: Scenario) => void): Scenario {
  const copy = scenarioSchema.parse(normalization01);
  change(copy);
  return copy;
}

function turn(s: Scenario, id: string): Turn {
  const found = s.turns.find((t) => t.id === id);
  if (found === undefined) throw new Error(`턴 ${id} 없음`);
  return found;
}

function decisionTurn(s: Scenario, id: string): DecisionTurn {
  const found = turn(s, id);
  if (found.kind !== 'decision') throw new Error(`${id}는 결정 턴이 아니다`);
  return found;
}

function option(s: Scenario, turnId: string, id: string) {
  const found = decisionTurn(s, turnId).decision.options.find((o) => o.id === id);
  if (found === undefined) throw new Error(`선택지 ${id} 없음`);
  return found;
}

describe('validateScenario', () => {
  it('손으로 쓴 정규화 시나리오는 모든 검사를 통과한다', () => {
    expect(validateScenario(normalization01)).toMatchObject({ ok: true });
  });

  it.each<[string, string, Scenario]>([
    [
      'schema',
      '제목이 비었다',
      broken((s) => {
        s.title = '';
      }),
    ],
    [
      'duplicate-id',
      '선택지 id가 겹친다',
      broken((s) => {
        option(s, 't2', 'R2d').id = 'R2a';
      }),
    ],
    [
      'unknown-ref',
      '결과 규칙이 뒤 턴의 선택지를 가리킨다',
      broken((s) => {
        turn(s, 't1').outcomes.push({ when: { picked: 'R4b' }, text: '미래를 본다', effects: [] });
      }),
    ],
    [
      'too-few-options',
      '배송지 칸이 없으면 2턴에 고를 것이 하나뿐이다 (플레이테스트에서 찾은 결함)',
      broken((s) => {
        option(s, 't2', 'R2d').requires = { picked: 'O2' };
      }),
    ],
    [
      'uncovered-turn',
      '5턴에 배송지를 남긴 경로의 결과 규칙이 없다',
      broken((s) => {
        turn(s, 't5').outcomes.pop();
      }),
    ],
    [
      'decisive-without-effect',
      '3턴은 뒤 턴의 결과를 바꾸지 않는데 결정적인 턴이라고 적었다',
      broken((s) => {
        s.decisiveTurns.push({ turnId: 't3', why: '틀린 표시' });
      }),
    ],
  ])('%s: %s', (code, _, scenario) => {
    const result = validateScenario(scenario);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.map((i) => i.code)).toContain(code);
  });
});
