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

/** 결과 규칙. `when`이 참이면(없으면 늘) 문장을 보여 주고 계기판에 효과를 더한다. 맞는 규칙은 모두 적용한다. */
const outcomeSchema = z.strictObject({
  when: conditionSchema.optional(),
  text,
  effects: z.array(effectSchema).default([]),
});

const optionSchema = z.strictObject({
  id,
  label: text,
  /** 이 선택지가 무엇인지 쉬운 말로 한 줄. 왜 필요한지는 쓰지 않는다(그건 플레이어가 판단할 몫). */
  plain: text,
  /** 앞 턴의 선택이 이 조건을 만족할 때만 고를 수 있다. */
  requires: conditionSchema.optional(),
});

const turnBase = {
  id,
  title: text,
  situation: text,
  /** 판단 재료: 이 서비스가 하는 일, 숫자. */
  facts: z.array(text).default([]),
  outcomes: z.array(outcomeSchema).min(1),
};

const turnSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('decision'),
    ...turnBase,
    /** 지금 정할 것. */
    task: text,
    // 복수 선택은 구조 검사가 모든 부분집합을 돌리므로 8개로 묶는다.
    decision: z.discriminatedUnion('mode', [
      z.strictObject({ mode: z.literal('single'), options: z.array(optionSchema).min(2) }),
      z.strictObject({ mode: z.literal('multi'), options: z.array(optionSchema).min(1).max(8) }),
    ]),
  }),
  /** 고를 것 없이 앞선 선택의 결과만 보여 주는 턴. */
  z.strictObject({ kind: z.literal('event'), ...turnBase }),
]);

export const scenarioSchema = z.strictObject({
  schemaVersion: z.literal(1),
  id,
  topic: id,
  title: text,
  setting: z.strictObject({ summary: text, scale: z.array(text).min(1) }),
  /** 처음부터 있는 테이블과 컬럼(조립하지 않음). */
  baseSchema: z.array(z.strictObject({ table: text, columns: z.array(text).min(1) })).min(1),
  metrics: z.array(z.strictObject({ id, label: text, unit: text, initial: z.number() })).min(1),
  turns: z.array(turnSchema).min(1),
  /** 나중에 대가가 돌아오는 턴. 복기에서만 공개한다. */
  decisiveTurns: z.array(z.strictObject({ turnId: id, why: text })).min(1),
  principles: z
    .array(
      z.strictObject({
        id,
        statement: text,
        wrongBeliefs: z.array(text).min(1),
        /** 이 원리가 드러나는 턴. */
        turnIds: z.array(id).min(1),
      }),
    )
    .min(3)
    .max(5),
  debrief: z
    .array(
      z.strictObject({
        id,
        question: text,
        principleIds: z.array(id).min(1),
        /** 답이 빗나가면 하나씩 보여 주고 다시 쓰게 한다. */
        hints: z.array(text).min(1),
      }),
    )
    .min(2)
    .max(3),
});

/** 한 턴에서 고른 선택지. 런 기록은 이것의 목록이고, 되돌리기는 목록을 그 턴 앞에서 자르는 것이다. */
export const decisionSchema = z.strictObject({ turnId: z.string(), optionIds: z.array(z.string()) });
export type Decision = z.infer<typeof decisionSchema>;

export type Scenario = z.infer<typeof scenarioSchema>;
export type Turn = Scenario['turns'][number];
export type DecisionTurn = Extract<Turn, { kind: 'decision' }>;
export type Option = DecisionTurn['decision']['options'][number];
export type Outcome = Turn['outcomes'][number];
