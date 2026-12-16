import { scenarioSchema, type Scenario } from '@growth-assistant/game-core';
import normalization01 from '@growth-assistant/game-core/scenarios/normalization-01.json' with { type: 'json' };

/**
 * 지금 하는 시나리오. 손으로 쓴 하나뿐이다(ADR-0047). 화면이 고르는 즉시 판정하도록 등급까지 통째로 화면에 넘긴다(ADR-0049).
 */
export const SCENARIO: Scenario = scenarioSchema.parse(normalization01);

/** 사람이 읽는 턴 번호(1부터). */
export function turnNumber(scenario: Pick<Scenario, 'turns'>, turnId: string): number {
  return scenario.turns.findIndex((t) => t.id === turnId) + 1;
}
