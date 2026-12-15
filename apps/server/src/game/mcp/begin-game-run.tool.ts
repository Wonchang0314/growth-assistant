import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { McpTool, type McpToolHandler, type McpToolResult } from '../../core/mcp/mcp-tool.js';
import { GameService } from '../game.service.js';

const input = z.object({});

/** 게임 화면의 "시작", "처음부터 하기", "새 판 시작". 화면 전용이다. */
@McpTool()
@Injectable()
export class BeginGameRunTool implements McpToolHandler<typeof input> {
  readonly name = 'begin_game_run';
  readonly description = '게임 화면 전용. 새 판을 만든다. 진행 중인 판은 버린 판으로 닫고 기록은 남긴다.';
  readonly inputSchema = input;
  readonly readOnly = false;
  readonly appOnly = true;

  constructor(private readonly game: GameService) {}

  async handle(): Promise<McpToolResult> {
    const run = await this.game.begin();
    return { text: `새 판 ${run.id}`, data: { run } };
  }
}
