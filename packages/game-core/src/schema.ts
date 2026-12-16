import { z } from 'zod';

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/i);
const text = z.string().min(1);

/** 지금까지 고른 선택지(id)로 참·거짓이 정해지는 조건. 재귀라서 타입을 직접 적는다. */
export type Condition = { picked: string } | { all: Condition[] } | { any: Condition[] } | { not: Condition };

export const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    z.strictObject({ picked: id }),
    z.strictObject({ all: z.array(conditionSchema).min(1) }),
    z.strictObject({ any: z.array(conditionSchema).min(1) }),
    z.strictObject({ not: conditionSchema }),
  ]),
);

const effectSchema = z.strictObject({
  metric: id,
  op: z.enum(['add', 'multiply', 'set']),
  value: z.number(),
});

/** 결과 규칙. `when`이 참이면(없으면 늘) 문장을 보여 주고 지표에 효과를 더한다. 맞는 규칙은 모두 적용한다. */
const outcomeSchema = z.strictObject({
  when: conditionSchema.optional(),
  text,
  effects: z.array(effectSchema).default([]),
});

/** 선택지 등급 (ADR-0049). 최선은 한 턴에 여러 개일 수 있다. */
export const GRADES = ['BEST', 'NOT_BAD', 'WORST'] as const;
export type Grade = (typeof GRADES)[number];

const optionBase = {
  id,
  label: text,
  /** 이 선택지가 무엇인지 쉬운 말로 한 줄. 왜 필요한지는 쓰지 않는다(그건 플레이어가 판단할 몫). */
  plain: text,
  /** 앞 턴의 선택이 이 조건을 만족할 때만 고를 수 있다. */
  requires: conditionSchema.optional(),
  /** 판정 이유. 고른 뒤에 보인다. 나중 턴에 드러날 대가도 여기서 미리 말한다. */
  why: text,
};

const turnBase = {
  id,
  title: text,
  /** 판단에 쓰이는 사실을 모두 담은 상황 문단. 핵심 수치·정책은 `**굵게**` 쓴다. */
  situation: text,
  outcomes: z.array(outcomeSchema).min(1),
};

const turnSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('decision'),
    ...turnBase,
    /** 지금 정할 것. */
    task: text,
    /** 판정에 함께 보이는 이 턴의 핵심 한 문장. */
    point: text,
    // 복수 선택은 구조 검사가 모든 부분집합을 돌리므로 8개로 묶는다.
    decision: z.discriminatedUnion('mode', [
      z.strictObject({
        mode: z.literal('single'),
        options: z.array(z.strictObject({ ...optionBase, grade: z.enum(GRADES) })).min(2),
      }),
      z.strictObject({
        mode: z.literal('multi'),
        /** 보기마다 넣어야 하는지(`include`). 턴 등급은 틀린 보기 수로 매긴다(engine `judge`). */
        options: z
          .array(z.strictObject({ ...optionBase, include: z.boolean() }))
          .min(1)
          .max(8),
      }),
    ]),
  }),
  /** 고를 것 없이 앞선 선택의 결과만 보여 주는 턴. */
  z.strictObject({ kind: z.literal('event'), ...turnBase }),
]);

/** 지표. 모두 낮을수록 좋다. 값이 `warn` 이상이면 주의, `bad` 이상이면 장애다. */
const metricSchema = z
  .strictObject({ id, label: text, unit: text, initial: z.number(), warn: z.number(), bad: z.number() })
  .refine((m) => m.warn < m.bad, { message: 'warn은 bad보다 작아야 한다' });

export const scenarioSchema = z.strictObject({
  schemaVersion: z.literal(2),
  id,
  topic: id,
  /** 회차가 끝나면 학습 기록을 남길 개념 이름(시드 개념 그대로). */
  concept: text,
  title: text,
  setting: z.strictObject({ summary: text, scale: z.array(text).min(1) }),
  /** 처음부터 있는 테이블과 컬럼(조립하지 않음). */
  baseSchema: z.array(z.strictObject({ table: text, columns: z.array(text).min(1) })).min(1),
  metrics: z.array(metricSchema).min(1),
  turns: z.array(turnSchema).min(1),
  /** 끝 화면에 보이는 핵심 원리. */
  principles: z
    .array(
      z.strictObject({
        id,
        statement: text,
        /** 이 원리가 드러나는 턴. */
        turnIds: z.array(id).min(1),
      }),
    )
    .min(3)
    .max(5),
});

/** 한 턴에서 고른 선택지. 런 기록은 이것의 목록이고, 되돌리기는 목록을 그 턴 앞에서 자르는 것이다. */
export const decisionSchema = z.strictObject({ turnId: z.string(), optionIds: z.array(z.string()) });
export type Decision = z.infer<typeof decisionSchema>;

export type Scenario = z.infer<typeof scenarioSchema>;
export type Turn = Scenario['turns'][number];
export type DecisionTurn = Extract<Turn, { kind: 'decision' }>;
export type Option = DecisionTurn['decision']['options'][number];
export type Outcome = Turn['outcomes'][number];
export type Metric = Scenario['metrics'][number];
