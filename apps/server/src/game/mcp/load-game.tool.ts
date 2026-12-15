import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { McpTool, type McpToolHandler, type McpToolResult } from '../../core/mcp/mcp-tool.js';
import { GameService } from '../game.service.js';

const input = z.object({});

/** 게임 화면이 열릴 때 부른다. 화면 전용이라 Claude에게는 보이지 않는다. */
@McpTool()
@Injectable()
export class LoadGameTool implements McpToolHandler<typeof input> {
  readonly name = 'load_game';
  readonly description = '게임 화면 전용. 플레이할 시나리오(복기 정보 뺌)와 가장 최근 판의 결정 목록을 돌려준다.';
  readonly inputSchema = input;
  readonly readOnly = true;
  readonly appOnly = true;

  constructor(private readonly game: GameService) {}

  async handle(): Promise<McpToolResult> {
    const { scenario, run } = await this.game.load();
    return { text: `시나리오 ${scenario.id}, 판 ${run?.id ?? '없음'}`, data: { scenario, run: run ?? null } };
  }
}
