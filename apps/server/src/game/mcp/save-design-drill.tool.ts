import { decisionSchema } from '@growth-assistant/game-core';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { McpTool, type McpToolHandler, type McpToolResult } from '../../core/mcp/mcp-tool.js';
import { GameService } from '../game.service.js';

const input = z.object({
  runId: z.number().int().positive(),
  decisions: z.array(decisionSchema).describe('처음부터 지금까지 고른 것 전부. 되돌렸으면 잘린 목록'),
  seen: z.string().optional().describe('되돌리기 직전에 화면이 보고 있던 턴 id'),
});

/**
 * 설계 훈련 화면이 턴마다(되돌릴 때도) 결정 목록 전체를 보내 저장한다. 화면은 결과를 이미 보여 줬고, 서버는 같은 엔진으로
 * 다시 계산해 검증한다. 같은 목록을 다시 보내도 결과가 같아 화면이 실패한 저장을 그대로 다시 보낼 수 있다. 화면 전용이다.
 */
@McpTool()
@Injectable()
export class SaveDesignDrillTool implements McpToolHandler<typeof input> {
  readonly name = 'save_design_drill';
  readonly description = '설계 훈련 화면 전용. 회차의 결정 목록을 저장한다.';
  readonly inputSchema = input;
  readonly readOnly = false;
  readonly appOnly = true;

  constructor(private readonly game: GameService) {}

  async handle(args: z.output<typeof input>): Promise<McpToolResult> {
    const saved = await this.game.save(args);
    return { text: `회차 ${saved.run.id} 저장 (${saved.run.status})`, data: saved };
  }
}
