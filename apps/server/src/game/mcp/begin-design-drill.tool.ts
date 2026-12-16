import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { McpTool, type McpToolHandler, type McpToolResult } from '../../core/mcp/mcp-tool.js';
import { GameService } from '../game.service.js';

const input = z.object({});

/** 설계 훈련 화면의 "시작", "처음부터 하기", "새 회차 시작". 화면 전용이다. */
@McpTool()
@Injectable()
export class BeginDesignDrillTool implements McpToolHandler<typeof input> {
  readonly name = 'begin_design_drill';
  readonly description = '설계 훈련 화면 전용. 새 회차를 만든다. 진행 중인 회차는 버린 회차로 닫고 기록은 남긴다.';
  readonly inputSchema = input;
  readonly readOnly = false;
  readonly appOnly = true;

  constructor(private readonly game: GameService) {}

  async handle(): Promise<McpToolResult> {
    const run = await this.game.begin();
    return { text: `새 회차 ${run.id}`, data: { run } };
  }
}
