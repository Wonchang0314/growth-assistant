import { decisionSchema } from '@growth-assistant/game-core';
import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, ne } from 'drizzle-orm';
import { z } from 'zod';
import { DB, type Db, type Tx } from '../core/db/db.module.js';
import { rewindSchema } from './game-run.js';
import { gameRun } from './game-run.schema.js';

type Row = typeof gameRun.$inferSelect;

/** jsonb 열은 game-core·게임 모듈 스키마로 읽을 때 한 번 파싱한다. */
const jsonColumns = z.object({
  decisions: z.array(decisionSchema),
  rewinds: z.array(rewindSchema),
  firstPicks: z.array(decisionSchema),
});

export type GameRun = Omit<Row, keyof z.infer<typeof jsonColumns>> & z.infer<typeof jsonColumns>;

@Injectable()
export class GameRunRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** 시나리오의 가장 최근 판(버린 판 제외). 버린 판은 새 판을 만들 때만 생기므로 그 뒤에 늘 새 판이 있다. */
  async latest(scenarioId: string): Promise<GameRun | undefined> {
    const [row] = await this.db
      .select()
      .from(gameRun)
      .where(and(eq(gameRun.scenarioId, scenarioId), ne(gameRun.status, 'ABANDONED')))
      .orderBy(desc(gameRun.id))
      .limit(1);
    return row && parse(row);
  }

  /** 진행 중인 판을 버린 판으로 닫고 새 판을 만든다. */
  async begin(scenarioId: string, now: Date): Promise<GameRun> {
    return this.db.transaction(async (tx) => {
      await tx
        .update(gameRun)
        .set({ status: 'ABANDONED', updatedAt: now })
        .where(and(eq(gameRun.scenarioId, scenarioId), eq(gameRun.status, 'PLAYING')));
      const [row] = await tx
        .insert(gameRun)
        .values({ scenarioId, status: 'PLAYING', decisions: [], rewinds: [], startedAt: now, updatedAt: now })
        .returning();
      if (!row) throw new Error('새 판을 만들지 못했다');
      return parse(row);
    });
  }

  /** 판 하나를 잠그고 읽은 뒤 [change]가 돌려준 값으로 고친다. 같은 판을 동시에 저장해도 차례로 처리한다. */
  async update(
    id: number,
    change: (
      run: GameRun,
    ) => Pick<GameRun, 'status' | 'decisions' | 'rewinds' | 'firstPicks' | 'finishedAt'> | undefined,
    now: Date,
  ): Promise<GameRun> {
    return this.db.transaction(async (tx) => {
      const run = await this.lock(tx, id);
      const next = change(run);
      if (next === undefined) return run;
      const [row] = await tx
        .update(gameRun)
        .set({ ...next, updatedAt: now })
        .where(eq(gameRun.id, id))
        .returning();
      if (!row) throw new Error(`판 ${id}을 고치지 못했다`);
      return parse(row);
    });
  }

  private async lock(tx: Tx, id: number): Promise<GameRun> {
    const [row] = await tx.select().from(gameRun).where(eq(gameRun.id, id)).for('update');
    if (!row) throw new Error(`판이 없다: ${id}`);
    return parse(row);
  }
}

function parse(row: Row): GameRun {
  return { ...row, ...jsonColumns.parse(row) };
}
