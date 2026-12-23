import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DB, type Db } from '../../core/db/db.module.js';
import { type DesignChoiceDraft, gradedOptionsSchema } from './design-choice.js';
import { designChoice } from './design-choice.schema.js';

export type DesignChoice = typeof designChoice.$inferSelect;

@Injectable()
export class DesignChoiceRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async create(draft: DesignChoiceDraft, now: Date): Promise<DesignChoice> {
    const [row] = await this.db
      .insert(designChoice)
      .values({ ...draft, createdAt: now })
      .returning();
    if (!row) throw new Error('설계 선택 카드를 저장하지 못했다');
    return parse(row);
  }

  async find(id: number): Promise<DesignChoice> {
    const [row] = await this.db.select().from(designChoice).where(eq(designChoice.id, id));
    if (!row) throw new Error(`설계 선택 카드가 없다: ${id}`);
    return parse(row);
  }

  /** 처음 고른 것만 남긴다. 이미 고른 카드는 바꾸지 않는다. */
  async answerOnce(id: number, picked: number, now: Date): Promise<void> {
    await this.db
      .update(designChoice)
      .set({ picked, answeredAt: now })
      .where(and(eq(designChoice.id, id), isNull(designChoice.picked)));
  }
}

function parse(row: DesignChoice): DesignChoice {
  return { ...row, options: gradedOptionsSchema.parse(row.options) };
}
