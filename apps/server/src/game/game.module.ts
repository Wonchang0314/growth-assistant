import { Module } from '@nestjs/common';
import { GameRunRepository } from './game-run.repository.js';
import { GameService } from './game.service.js';
import { BeginGameRunTool } from './mcp/begin-game-run.tool.js';
import { GetGameDebriefTool } from './mcp/get-game-debrief.tool.js';
import { LoadGameTool } from './mcp/load-game.tool.js';
import { SaveGameRunTool } from './mcp/save-game-run.tool.js';
import { StartGameTool } from './mcp/start-game.tool.js';

/**
 * 데이터 모델링 학습 게임 (ADR-0047). 채팅 카드와 전체 화면 뷰(`start_game`), 화면 전용 도구(불러오기·새 판·저장),
 * 끝난 판의 복기 자료(`get_game_debrief`). 턴 결과는 화면과 서버가 같은 game-core 엔진으로 계산한다.
 */
@Module({
  providers: [
    GameRunRepository,
    GameService,
    StartGameTool,
    LoadGameTool,
    BeginGameRunTool,
    SaveGameRunTool,
    GetGameDebriefTool,
  ],
})
export class GameModule {}
