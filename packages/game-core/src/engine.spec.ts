import { describe, expect, it } from 'vitest';
import normalization01 from '../scenarios/normalization-01.json' with { type: 'json' };
import { judgeFirstPicks, metricStatus, playRun } from './engine.js';
import { scenarioSchema, type Decision } from './schema.js';

const scenario = scenarioSchema.parse(normalization01);

// 2026-12-15 텍스트 플레이테스트에서 사용자가 고른 경로(그 뒤 시나리오에서 빠진 O3는 뺐다).
const playtest: Decision[] = [
  { turnId: 't1', optionIds: ['O2', 'O4', 'I3', 'K1'] },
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
  it('플레이테스트 경로를 끝까지 계산하고 결정 턴마다 판정한다', () => {
    const run = play(playtest);

    expect(run.next).toBeUndefined();
    expect(run.results.map((r) => r.turnId)).toEqual(['t1', 't2', 't3', 't4', 't5', 't6', 't7']);
    expect(run.metrics).toEqual({ anomalies: 0, reportSeconds: 0.05, migrations: 2, rowsTouched: 3214 });
    expect(run.results.at(-1)?.texts).toEqual(['등급이 바뀐 고객의 주문 61,300건까지 모두 일치했다.']);
    expect(run.results.map((r) => r.verdict?.grade)).toEqual([
      'NOT_BAD',
      'BEST',
      'NOT_BAD',
      'BEST',
      undefined,
      'BEST',
      undefined,
    ]);
  });

  it('6턴에서 집계까지 새 등급으로 맞추면 7턴 정산이 어긋난다', () => {
    const run = play([...playtest.slice(0, 4), { turnId: 't6', optionIds: ['R6b'] }]);

    expect(run.metrics.anomalies).toBe(61300);
  });

  it('주문에 아무것도 남기지 않으면 대가가 뒤 턴에 쌓인다', () => {
    const run = play([
      { turnId: 't1', optionIds: [] },
      { turnId: 't2', optionIds: ['R2e'] },
      { turnId: 't3', optionIds: ['R3d'] },
      { turnId: 't4', optionIds: ['R4j'] },
      { turnId: 't6', optionIds: ['R6a'] },
    ]);

    // 3턴 과다 환불 1,120 + 지난달 매출 400,000 + 5턴 배송 이력 41,900 + 7턴 정산 61,300
    expect(run.metrics.anomalies).toBe(1120 + 400000 + 41900 + 61300);
    // 색인 없는 12초에 4턴 조인 비용 3배
    expect(run.metrics.reportSeconds).toBe(36);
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

describe('판정', () => {
  // 1턴에서 넣어야 하는 보기: O2, O4, I3, K1, K2, K3. 넣지 않아도 되는 보기: C1, C2.
  it.each([
    ['넣어야 할 것만 모두', ['O2', 'O4', 'I3', 'K1', 'K2', 'K3'], 'BEST', []],
    ['하나 빠뜨림', ['O2', 'O4', 'I3', 'K1', 'K2'], 'NOT_BAD', ['K3']],
    ['하나 빠뜨리고 하나 더 넣음', ['O2', 'O4', 'I3', 'K1', 'K2', 'C1'], 'NOT_BAD', ['K3', 'C1']],
    ['넷 틀림', ['O2', 'O4', 'K1', 'K2', 'C1', 'C2'], 'WORST', ['I3', 'K3', 'C1', 'C2']],
  ])('복수 선택 턴은 틀린 보기 수로 등급을 매긴다: %s', (_, optionIds, grade, wrong) => {
    const [first] = play([{ turnId: 't1', optionIds }]).results;

    expect(first?.verdict).toEqual({ grade, wrong });
  });

  it('등급과 학습 기록은 턴마다 처음 고른 결정으로 매긴다', () => {
    const firstPicks: Decision[] = [
      { turnId: 't1', optionIds: ['O2', 'O4', 'I3', 'K1', 'K2', 'K3'] },
      { turnId: 't2', optionIds: ['R2c'] },
    ];

    expect(judgeFirstPicks(scenario, firstPicks)).toEqual([
      { ...firstPicks[0], verdict: { grade: 'BEST', wrong: [] } },
      { ...firstPicks[1], verdict: { grade: 'WORST', wrong: [] } },
    ]);
  });

  it.each([
    [99, 'OK'],
    [100, 'WARN'],
    [1000, 'BAD'],
  ])('지표는 낮을수록 좋고 문턱값부터 주의·장애다: %d건', (value, status) => {
    expect(metricStatus({ warn: 100, bad: 1000 }, value)).toBe(status);
  });
});
