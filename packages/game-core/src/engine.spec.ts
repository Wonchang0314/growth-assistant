import { describe, expect, it } from 'vitest';
import normalization01 from '../scenarios/normalization-01.json' with { type: 'json' };
import { playRun, type Decision } from './engine.js';
import { scenarioSchema } from './schema.js';

const scenario = scenarioSchema.parse(normalization01);

// 2026-12-15 텍스트 플레이테스트에서 사용자가 고른 경로.
const playtest: Decision[] = [
  { turnId: 't1', optionIds: ['O2', 'O3', 'O4', 'I3', 'K1'] },
  { turnId: 't2', optionIds: ['R2b'] },
  { turnId: 't3', optionIds: ['R3c'] },
  { turnId: 't4', optionIds: ['R4c'] },
  { turnId: 't6', optionIds: ['R6a'] },
];

function play(decisions: Decision[]) {
  const result = playRun(scenario, decisions);
  if (!result.ok) throw new Error(result.reason);
  return result.run;
}

describe('playRun', () => {
  it('플레이테스트 경로를 끝까지 계산한다', () => {
    const run = play(playtest);

    expect(run.next).toBeUndefined();
    expect(run.results.map((r) => r.turnId)).toEqual(['t1', 't2', 't3', 't4', 't5', 't6', 't7']);
    expect(run.metrics).toEqual({ anomalies: 0, reportSeconds: 0.05, migrations: 2, rowsTouched: 3214 });
    expect(run.results.at(-1)?.texts).toEqual(['등급이 바뀐 고객의 주문 61,300건까지 모두 일치했다.']);
  });

  it('6턴에서 집계까지 새 등급으로 맞추면 7턴 정산이 어긋난다 (복기 3번 질문)', () => {
    const run = play([...playtest.slice(0, 4), { turnId: 't6', optionIds: ['R6b'] }]);

    expect(run.metrics.anomalies).toBe(61300);
  });

  it('주문에 아무것도 남기지 않으면 대가가 뒤 턴에 쌓인다', () => {
    const run = play([
      { turnId: 't1', optionIds: [] },
      { turnId: 't2', optionIds: ['R2a'] },
      { turnId: 't3', optionIds: ['R3a'] },
      { turnId: 't4', optionIds: ['R4d'] },
      { turnId: 't6', optionIds: ['R6a'] },
    ]);

    // 3턴 과다 환불 1,120 + 지난달 매출 400,000 + 5턴 배송 이력 41,900 + 7턴 정산 61,300
    expect(run.metrics.anomalies).toBe(1120 + 400000 + 41900 + 61300);
    expect(run.metrics.reportSeconds).toBe(12);
  });

  it('결정이 모자라면 다음 결정 턴에서 멈추고, 그 사이 이벤트 턴은 지나간다', () => {
    const run = play(playtest.slice(0, 4));

    expect(run.next?.id).toBe('t6');
    expect(run.results.at(-1)?.turnId).toBe('t5');
  });

  it('되돌리기는 결정 목록을 자르고 다시 계산하는 것이다', () => {
    const rewound = play(playtest.slice(0, 2));
    const fresh = play(playtest.slice(0, 2));

    expect(rewound).toEqual(fresh);
    expect(rewound.next?.id).toBe('t3');
  });

  it.each([
    ['차례가 아닌 턴', [{ turnId: 't2', optionIds: ['R2a'] }], 't1 차례에 t2의 결정이 왔다'],
    [
      '조건이 안 맞는 선택지',
      [
        { turnId: 't1', optionIds: [] },
        { turnId: 't2', optionIds: ['R2b'] },
      ],
      '고를 수 없는 선택지: R2b',
    ],
    [
      '단일 선택에 둘',
      [
        { turnId: 't1', optionIds: ['O2'] },
        { turnId: 't2', optionIds: ['R2a', 'R2b'] },
      ],
      '하나만 골라야 한다',
    ],
    ['같은 선택지 두 번', [{ turnId: 't1', optionIds: ['O2', 'O2'] }], '같은 선택지를 두 번 골랐다'],
    ['런이 끝난 뒤의 결정', [...playtest, { turnId: 't6', optionIds: ['R6a'] }], '런이 끝난 뒤에도 결정이 남았다'],
  ])('%s는 거부한다', (_, decisions, reason) => {
    expect(playRun(scenario, decisions)).toMatchObject({ ok: false, reason });
  });
});
