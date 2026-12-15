import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { McpTool, type McpToolHandler, type McpToolResult } from '../../core/mcp/mcp-tool.js';
import { GameService } from '../game.service.js';

const input = z.object({});

@McpTool()
@Injectable()
export class GetGameDebriefTool implements McpToolHandler<typeof input> {
  readonly name = 'get_game_debrief';
  readonly description =
    '데이터 모델링 게임의 가장 최근 판을 복기할 자료를 가져온다. 사용자가 게임 뒤에 "복기하자"라고 하면 부른다. ' +
    '끝난 판에만 타임라인·되돌린 경로·복기 질문과 단계별 힌트·결정적인 턴·핵심 원리와 흔한 틀린 믿음을 돌려준다. ' +
    '서버 지침의 복기 순서대로 쓰고, 질문을 마치기 전에는 결정적인 턴과 핵심 원리를 말하지 않는다.';
  readonly inputSchema = input;
  readonly readOnly = true;

  constructor(private readonly game: GameService) {}

  async handle(): Promise<McpToolResult> {
    const debrief = await this.game.debrief();
    switch (debrief.kind) {
      case 'NO_RUN':
        return { text: '아직 플레이한 판이 없다. 사용자에게 start_game으로 게임을 먼저 하자고 한다.' };
      case 'NOT_FINISHED':
        return {
          text: `가장 최근 판이 아직 진행 중이다(${debrief.at}턴). 끝난 판만 복기할 수 있으니 게임 카드에서 판을 끝내자고 한다.`,
        };
      case 'READY':
        return { text: debrief.text };
      default: {
        const _exhaustive: never = debrief;
        return _exhaustive;
      }
    }
  }
}
