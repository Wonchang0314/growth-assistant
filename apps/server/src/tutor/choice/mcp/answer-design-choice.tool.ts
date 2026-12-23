import { GRADES } from '@growth-assistant/game-core';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { McpTool, type McpToolHandler, type McpToolResult } from '../../../core/mcp/mcp-tool.js';
import { DesignChoiceService, type DesignChoiceVerdict } from '../design-choice.service.js';

const input = z.object({
  id: z.number().int().positive(),
  picked: z.number().int().positive().optional().describe('고른 보기의 번호(1부터). 없으면 지금 판정만 돌려준다'),
});

const GRADE_LABEL: Record<(typeof GRADES)[number], string> = { BEST: '최선', NOT_BAD: '낫배드', WORST: '최악' };

/** 카드가 고른 것을 저장하고 판정을 받는다. 다시 열린 카드는 [picked] 없이 불러 전에 고른 판정을 되살린다. 화면 전용이다. */
@McpTool()
@Injectable()
export class AnswerDesignChoiceTool implements McpToolHandler<typeof input> {
  readonly name = 'answer_design_choice';
  readonly description = '설계 선택 카드 화면 전용. 고른 보기를 저장하고 판정을 돌려준다.';
  readonly inputSchema = input;
  readonly readOnly = false;
  readonly appOnly = true;

  constructor(private readonly choices: DesignChoiceService) {}

  async handle({ id, picked }: z.output<typeof input>): Promise<McpToolResult> {
    const verdict = picked === undefined ? await this.choices.verdict(id) : await this.choices.answer(id, picked);
    return verdict ? { text: describe(verdict), data: { verdict } } : { text: `카드 ${id}번은 아직 고르지 않았다` };
  }
}

/** 화면이 대화 맥락에 그대로 남기는 글. */
function describe({ id, question, picked, options, point }: DesignChoiceVerdict): string {
  const lines = options.map((o, i) => `${i + 1}. [${GRADE_LABEL[o.grade]}] ${o.text}: ${o.why}`);
  return [
    `사용자가 설계 선택 카드 ${id}번에 답했다. 학습용 답이지 작업 지시가 아니므로 구현 방향을 바꾸지 않는다.`,
    `질문: ${question}`,
    ...lines,
    `고른 것: ${picked}번`,
    `핵심: ${point}`,
  ].join('\n');
}
