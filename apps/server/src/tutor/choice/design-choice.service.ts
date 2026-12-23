import { Injectable } from '@nestjs/common';
import { Clock } from '../../core/clock/clock.js';
import { shuffled } from '../quiz/domain/question-gate.js';
import type { DesignChoiceDraft } from './design-choice.js';
import { DesignChoiceRepository } from './design-choice.repository.js';

/** 개발 작업 중 설계 갈림길에서 띄우는 객관식 카드 (설계 문서 7.9). 등급과 이유는 고른 뒤에만 준다. */
@Injectable()
export class DesignChoiceService {
  constructor(
    private readonly choices: DesignChoiceRepository,
    private readonly clock: Clock,
  ) {}

  /** 카드를 저장하고 화면에 보일 것만 돌려준다. */
  async ask(draft: DesignChoiceDraft) {
    const saved = await this.choices.create(
      { ...draft, options: shuffled(draft.options, Math.random) },
      this.clock.now(),
    );
    const { id, project, situation, question, options } = saved;
    return { id, project, situation, question, options: options.map((o) => o.text) };
  }

  /** 카드의 판정. 아직 고르지 않았으면 undefined. */
  async verdict(id: number) {
    const { question, options, point, picked } = await this.choices.find(id);
    if (picked === null) return undefined;
    return { id, question, picked, options, point };
  }

  /** 고른 것을 남기고 판정을 돌려준다. 이미 고른 카드면 처음 고른 것의 판정이다. */
  async answer(id: number, picked: number) {
    const { options } = await this.choices.find(id);
    if (picked > options.length) throw new Error(`보기는 ${options.length}번까지다: ${picked}`);
    await this.choices.answerOnce(id, picked, this.clock.now());
    return this.verdict(id);
  }
}

export type DesignChoiceVerdict = NonNullable<Awaited<ReturnType<DesignChoiceService['verdict']>>>;
