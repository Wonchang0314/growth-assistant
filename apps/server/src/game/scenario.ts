import { scenarioSchema, type Scenario } from '@growth-assistant/game-core';
import normalization01 from '@growth-assistant/game-core/scenarios/normalization-01.json' with { type: 'json' };
import type { z } from 'zod';

/** 지금 플레이하는 시나리오. 손으로 쓴 하나뿐이다(ADR-0047). */
export const SCENARIO: Scenario = scenarioSchema.parse(normalization01);

/** 화면에 넘기는 시나리오. 결정적인 턴·핵심 원리·복기 질문은 끝난 판의 복기(`get_game_debrief`)에서만 공개한다. */
const playScenarioSchema = scenarioSchema.omit({ decisiveTurns: true, principles: true, debrief: true }).strip();
export type PlayScenario = z.infer<typeof playScenarioSchema>;
export const PLAY_SCENARIO: PlayScenario = playScenarioSchema.parse(SCENARIO);

/** 사람이 읽는 턴 번호(1부터). */
export function turnNumber(scenario: Pick<Scenario, 'turns'>, turnId: string): number {
  return scenario.turns.findIndex((t) => t.id === turnId) + 1;
}
