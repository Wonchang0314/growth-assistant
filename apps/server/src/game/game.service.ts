import type { Decision, Scenario } from '@growth-assistant/game-core';
import { Injectable } from '@nestjs/common';
import { Clock } from '../core/clock/clock.js';
import { StudyNoteService } from '../tutor/study/study-note.service.js';
import { describeGrades, describeRewinds, describeTimeline, missedPoints, replay, rewindBetween } from './game-run.js';
import { GameRunRepository, type GameRun } from './game-run.repository.js';
import { SCENARIO, turnNumber } from './scenario.js';

/** 화면이 이어 하는 데 쓰는 회차의 상태. 결과와 판정은 화면이 같은 엔진으로 다시 계산한다. */
export type RunState = Pick<GameRun, 'id' | 'status' | 'decisions' | 'rewinds' | 'firstPicks'>;

/** 설계 훈련 (ADR-0047·0049). 회차 기록, 저장할 때 다시 계산해 검증하기, 회차가 처음 끝나면 학습 기록 남기기. */
@Injectable()
export class GameService {
  constructor(
    private readonly runs: GameRunRepository,
    private readonly studyNotes: StudyNoteService,
    private readonly clock: Clock,
  ) {}

  /** 채팅 카드에 보일 것: 시나리오 제목·턴 종류와 가장 최근 회차의 진행(지금 턴 번호, 되돌린 횟수). */
  async overview() {
    const run = await this.runs.latest(SCENARIO.id);
    return {
      title: SCENARIO.title,
      summary: SCENARIO.setting.summary,
      turns: SCENARIO.turns.map((t) => t.kind),
      run: run && { id: run.id, status: run.status, at: position(run.decisions), rewinds: run.rewinds.length },
    };
  }

  /** 화면이 쓰는 시나리오(등급 포함)와 가장 최근 회차. */
  async load(): Promise<{ scenario: Scenario; run: RunState | undefined }> {
    const run = await this.runs.latest(SCENARIO.id);
    return { scenario: SCENARIO, run: run && state(run) };
  }

  /** 새 회차. 진행 중인 회차가 있으면 버린 회차로 닫는다(기록은 남김). */
  async begin(): Promise<RunState> {
    return state(await this.runs.begin(SCENARIO.id, this.clock.now()));
  }

  /**
   * 화면이 계산해 보여 준 결정 목록을 저장한다. 화면의 결과를 믿지 않고 같은 엔진으로 다시 계산해 받지 않는 목록이면 던진다.
   * 같은 목록을 다시 보내면(재시도) 아무것도 바꾸지 않는다. 목록이 줄었으면 되돌린 경로를 하나 남긴다.
   * 처음 고른 턴의 결정은 처음 선택에 더한다. 회차가 처음 끝나면 학습 기록을 남기고, 대화 맥락에 남길 글(`context`)을 함께 돌려준다.
   */
  async save({ runId, decisions, seen }: { runId: number; decisions: Decision[]; seen?: string }) {
    const run = replay(SCENARIO, decisions);
    const latest = await this.runs.latest(SCENARIO.id);
    if (latest?.id !== runId)
      throw new Error(`지난 회차(${runId})는 고칠 수 없다. 가장 최근 회차는 ${latest?.id ?? '없음'}`);

    const now = this.clock.now();
    // 아래 콜백이 채운다. 지역 변수면 린트가 콜백 안 대입을 보지 못한다.
    const outcome = { firstFinish: false };
    const saved = await this.runs.update(
      runId,
      (stored) => {
        if (stored.status === 'ABANDONED') throw new Error(`버린 회차(${runId})는 고칠 수 없다`);
        const rewind = rewindBetween(SCENARIO, { before: stored.decisions, after: decisions, seen });
        const unchanged = rewind === undefined && stored.decisions.length === decisions.length;
        if (unchanged) return undefined;
        const finished = run.next === undefined;
        outcome.firstFinish = finished && stored.finishedAt === null;
        const decided = new Set(stored.firstPicks.map((d) => d.turnId));
        return {
          decisions,
          rewinds: rewind ? [...stored.rewinds, { ...rewind, at: now.toISOString() }] : stored.rewinds,
          firstPicks: [...stored.firstPicks, ...decisions.filter((d) => !decided.has(d.turnId))],
          status: finished ? 'FINISHED' : 'PLAYING',
          // 처음 끝난 시각. 끝난 뒤 되돌려도 지우지 않아, 다시 끝나도 학습 기록을 또 남기지 않는다.
          finishedAt: stored.finishedAt ?? (finished ? now : null),
        };
      },
      now,
    );
    if (outcome.firstFinish) await this.recordStudyNote(saved);
    return { run: state(saved), ...(saved.status === 'FINISHED' && { context: finishedContext(saved) }) };
  }

  /** 처음 선택 기준 등급과, 최선이 아닌 선택의 이유를 헷갈린 점으로 남긴다(ADR-0049). 복습 일정에도 들어간다. */
  private async recordStudyNote(run: GameRun) {
    const confusedPoints = missedPoints(SCENARIO, run.firstPicks);
    await this.studyNotes.record({
      topic: `설계 훈련: ${SCENARIO.title}`,
      summary: `설계 훈련 "${SCENARIO.title}"을 마쳤다. 처음 고른 선택 기준 턴별 등급:\n${describeGrades(SCENARIO, run.firstPicks)}`,
      confusedPoints,
      answerRevealed: false,
      concepts: [{ name: SCENARIO.concept, signal: confusedPoints.length > 0 ? 'CONFUSED' : 'DISCUSSED' }],
    });
  }
}

function state({ id, status, decisions, rewinds, firstPicks }: GameRun): RunState {
  return { id, status, decisions, rewinds, firstPicks };
}

/** 지금 고를 턴의 번호. 끝났으면 마지막 턴 번호. */
function position(decisions: readonly Decision[]): number {
  const { next } = replay(SCENARIO, decisions);
  return next ? turnNumber(SCENARIO, next.id) : SCENARIO.turns.length;
}

function finishedContext(run: GameRun): string {
  return [
    `설계 훈련 회차가 끝났다 (회차 ${run.id}, "${SCENARIO.title}", 개념: ${SCENARIO.concept}). 학습 기록은 서버가 남겼다.`,
    `처음 고른 선택 기준 등급:\n${describeGrades(SCENARIO, run.firstPicks)}`,
    `마지막 경로:\n${describeTimeline(SCENARIO, run.decisions)}`,
    `되돌린 경로: ${describeRewinds(SCENARIO, run.rewinds)}`,
  ].join('\n');
}
