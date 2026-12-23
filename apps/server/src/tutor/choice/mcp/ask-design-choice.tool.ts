import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';
import { McpTool, type McpToolHandler, type McpToolResult, type McpToolView } from '../../../core/mcp/mcp-tool.js';
import { type DesignChoiceDraft, designChoiceSchema } from '../design-choice.js';
import { DesignChoiceService } from '../design-choice.service.js';

@McpTool()
@Injectable()
export class AskDesignChoiceTool implements McpToolHandler<typeof designChoiceSchema> {
  readonly name = 'ask_design_choice';
  readonly description =
    '개발 작업 중 설계 갈림길을 사용자가 스스로 판단해 볼 객관식 카드로 띄운다. output style이나 사용자가 시킨 개발 작업에서만, ' +
    '갈림길을 구현하기 직전에 부른다. 사용자의 허락이나 결정을 받는 도구가 아니다. 답을 기다리지 않고 작업을 계속한다.';
  readonly inputSchema = designChoiceSchema;
  readonly readOnly = false;
  readonly view: McpToolView = {
    uri: 'ui://growth-assistant/design-choice.html',
    name: '설계 선택',
    html: readFileSync(join(import.meta.dirname, 'views', 'design-choice.html'), 'utf8'),
  };

  constructor(private readonly choices: DesignChoiceService) {}

  async handle(draft: DesignChoiceDraft): Promise<McpToolResult> {
    const card = await this.choices.ask(draft);
    return {
      text:
        `설계 선택 카드 ${card.id}번을 띄웠다. 답을 기다리지 말고 하던 작업을 바로 계속한다. ` +
        '보기·등급·이유를 채팅으로 옮기지 않는다.',
      data: card,
    };
  }
}
