import { Module } from '@nestjs/common';
import { DesignChoiceRepository } from './design-choice.repository.js';
import { DesignChoiceService } from './design-choice.service.js';
import { AnswerDesignChoiceTool } from './mcp/answer-design-choice.tool.js';
import { AskDesignChoiceTool } from './mcp/ask-design-choice.tool.js';

/** 개발 작업 중 설계 갈림길에서 띄우는 객관식 카드. 언제 부를지는 output style(`.claude/output-styles/`)이 정한다. */
@Module({
  providers: [DesignChoiceRepository, DesignChoiceService, AskDesignChoiceTool, AnswerDesignChoiceTool],
})
export class ChoiceModule {}
