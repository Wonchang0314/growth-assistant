import { Module } from '@nestjs/common';
import { PingGameServerTool } from './mcp/ping-game-server.tool.js';
import { TryGameViewTool } from './mcp/try-game-view.tool.js';

/**
 * 데이터 모델링 학습 게임 (ADR-0046·0047). 지금은 MCP Apps 화면이 아이폰에서 되는지 확인하는 시험 도구 둘뿐이다.
 * 실기기 확인이 끝나면 시험 도구를 지우고 게임 도구·런 기록을 더한다.
 */
@Module({ providers: [TryGameViewTool, PingGameServerTool] })
export class GameModule {}
