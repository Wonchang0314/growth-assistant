import type { Decision } from '@growth-assistant/game-core';
import { Injectable } from '@nestjs/common';
import { Clock } from '../core/clock/clock.js';
import { describeRewinds, describeTimeline, replay, rewindBetween } from './game-run.js';
import { GameRunRepository, type GameRun } from './game-run.repository.js';
import { PLAY_SCENARIO, SCENARIO, turnNumber, type PlayScenario } from './scenario.js';

/** 화면이 이어 하는 데 쓰는 판의 상태. 결과는 화면이 같은 엔진으로 다시 계산한다. */
export type RunState = Pick<GameRun, 'id' | 'status' | 'decisions' | 'rewinds'>;

export type Debrief = { kind: 'NO_RUN' } | { kind: 'NOT_FINISHED'; at: number } | { kind: 'READY'; text: string };

@Injectable()
export class GameService {
  constructor(
    private readonly runs: GameRunRepository,
    private readonly clock: Clock,
  ) {}

  /** 채팅 카드에 보일 것: 시나리오 제목·턴 종류와 가장 최근 판의 진행(지금 턴 번호, 되돌린 횟수). */
  async overview() {
    const run = await this.runs.latest(SCENARIO.id);
    return {
      title: SCENARIO.title,
      summary: SCENARIO.setting.summary,
      turns: SCENARIO.turns.map((t) => t.kind),
      run: run && { id: run.id, status: run.status, at: position(run.decisions), rewinds: run.rewinds.length },
    };
  }

  /** 화면이 플레이에 쓰는 시나리오(복기 정보 뺌)와 가장 최근 판. */
  async load(): Promise<{ scenario: PlayScenario; run: RunState | undefined }> {
    const run = await this.runs.latest(SCENARIO.id);
    return { scenario: PLAY_SCENARIO, run: run && state(run) };
  }

  /** 새 판. 진행 중인 판이 있으면 버린 판으로 닫는다(기록은 남김). */
  async begin(): Promise<RunState> {
    return state(await this.runs.begin(SCENARIO.id, this.clock.now()));
  }

  /**
   * 화면이 계산해 보여 준 결정 목록을 저장한다. 화면의 결과를 믿지 않고 같은 엔진으로 다시 계산해 받지 않는 목록이면 던진다.
   * 같은 목록을 다시 보내면(재시도) 아무것도 바꾸지 않는다. 목록이 줄었으면 되돌린 경로를 하나 남긴다.
   * 판이 끝났으면 대화 맥락에 남길 글(`context`)을 함께 돌려준다.
   */
  async save({ runId, decisions, seen }: { runId: number; decisions: Decision[]; seen?: string }) {
    const run = replay(SCENARIO, decisions);
    const latest = await this.runs.latest(SCENARIO.id);
    if (latest?.id !== runId)
      throw new Error(`지난 판(${runId})은 고칠 수 없다. 가장 최근 판은 ${latest?.id ?? '없음'}`);

    const now = this.clock.now();
    const saved = await this.runs.update(
      runId,
      (stored) => {
        if (stored.status === 'ABANDONED') throw new Error(`버린 판(${runId})은 고칠 수 없다`);
        const rewind = rewindBetween(SCENARIO, { before: stored.decisions, after: decisions, seen });
        const unchanged = rewind === undefined && stored.decisions.length === decisions.length;
        if (unchanged) return undefined;
        const finished = run.next === undefined;
        return {
          decisions,
          rewinds: rewind ? [...stored.rewinds, { ...rewind, at: now.toISOString() }] : stored.rewinds,
          status: finished ? 'FINISHED' : 'PLAYING',
          finishedAt: finished ? (stored.finishedAt ?? now) : null,
        };
      },
      now,
    );
    return { run: state(saved), ...(saved.status === 'FINISHED' && { context: finishedContext(saved) }) };
  }

  /** 가장 최근 판의 복기 자료. 끝나지 않은 판에는 결정적인 턴·핵심 원리·질문을 주지 않는다. */
  async debrief(): Promise<Debrief> {
    const run = await this.runs.latest(SCENARIO.id);
    if (!run) return { kind: 'NO_RUN' };
    if (run.status !== 'FINISHED') return { kind: 'NOT_FINISHED', at: position(run.decisions) };
    const n = (turnId: string) => turnNumber(SCENARIO, turnId);
    const text = [
      `데이터 모델링 게임 복기 자료 (판 ${run.id}, "${SCENARIO.title}", ${SCENARIO.turns.length}턴)`,
      `## 타임라인\n${describeTimeline(SCENARIO, run.decisions)}`,
      `## 되돌린 경로\n${describeRewinds(SCENARIO, run.rewinds)}`,
      `## 복기 질문 (하나씩 묻고, 답이 빗나갈 때만 힌트를 한 단계씩)\n${SCENARIO.debrief
        .map((q, i) => `${i + 1}. ${q.question}\n${q.hints.map((h, j) => `   힌트 ${j + 1}: ${h}`).join('\n')}`)
        .join('\n')}`,
      `## 결정적인 턴 (질문을 마친 뒤 공개)\n${SCENARIO.decisiveTurns.map((d) => `- ${n(d.turnId)}턴: ${d.why}`).join('\n')}`,
      `## 핵심 원리 (질문을 마친 뒤 공개, 판정 기준)\n${SCENARIO.principles
        .map(
          (p) =>
            `- ${p.statement} (드러나는 턴: ${p.turnIds.map((t) => `${n(t)}턴`).join(', ')})\n` +
            `  흔한 틀린 믿음: ${p.wrongBeliefs.join(' / ')}`,
        )
        .join('\n')}`,
    ].join('\n\n');
    return { kind: 'READY', text };
  }
}

function state({ id, status, decisions, rewinds }: GameRun): RunState {
  return { id, status, decisions, rewinds };
}

/** 지금 고를 턴의 번호. 끝났으면 마지막 턴 번호. */
function position(decisions: readonly Decision[]): number {
  const { next } = replay(SCENARIO, decisions);
  return next ? turnNumber(SCENARIO, next.id) : SCENARIO.turns.length;
}

function finishedContext(run: GameRun): string {
  return [
    `데이터 모델링 게임 판이 끝났다 (판 ${run.id}, "${SCENARIO.title}", 주제: ${SCENARIO.topic}).`,
    describeTimeline(SCENARIO, run.decisions),
    `되돌린 경로: ${describeRewinds(SCENARIO, run.rewinds)}`,
    '사용자가 "복기하자"라고 하면 get_game_debrief를 불러 복기한다. 그 전에는 결정적인 턴이나 정답을 말하지 않는다.',
  ].join('\n');
}
