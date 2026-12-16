import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { McpTool, type McpToolHandler, type McpToolResult } from '../../core/mcp/mcp-tool.js';
import { GameService } from '../game.service.js';

const input = z.object({});

/** 설계 훈련 화면이 열릴 때 부른다. 화면 전용이라 Claude에게는 보이지 않는다. */
@McpTool()
@Injectable()
export class LoadDesignDrillTool implements McpToolHandler<typeof input> {
  readonly name = 'load_design_drill';
  readonly description = '설계 훈련 화면 전용. 시나리오(등급 포함)와 가장 최근 회차의 결정 목록을 돌려준다.';
  readonly inputSchema = input;
  readonly readOnly = true;
  readonly appOnly = true;

  constructor(private readonly game: GameService) {}

  async handle(): Promise<McpToolResult> {
    const { scenario, run } = await this.game.load();
    return { text: `시나리오 ${scenario.id}, 회차 ${run?.id ?? '없음'}`, data: { scenario, run: run ?? null } };
  }
}
