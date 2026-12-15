import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { Clock } from '../../core/clock/clock.js';
import { McpTool, type McpToolHandler, type McpToolResult } from '../../core/mcp/mcp-tool.js';

const input = z.object({ sentAt: z.number().describe('화면이 부른 시각(epoch ms). 그대로 돌려준다') });

/**
 * 게임 화면 시험(try_game_view)이 화면에서 서버 도구를 부를 수 있는지(callServerTool)와 왕복 시간을 재는 임시 도구.
 * 화면 전용이라 Claude에게는 보이지 않는다. 확인이 끝나면 지운다 (ADR-0047).
 */
@McpTool()
@Injectable()
export class PingGameServerTool implements McpToolHandler<typeof input> {
  readonly name = 'ping_game_server';
  readonly description = '게임 화면 시험용. 서버 시각을 돌려준다. 화면만 부른다.';
  readonly inputSchema = input;
  readonly readOnly = true;
  readonly appOnly = true;

  constructor(private readonly clock: Clock) {}

  handle({ sentAt }: z.output<typeof input>): Promise<McpToolResult> {
    const serverTime = this.clock.now().toISOString();
    return Promise.resolve({ text: `서버 시각 ${serverTime}`, data: { sentAt, serverTime } });
  }
}
