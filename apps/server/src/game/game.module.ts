import { Module } from '@nestjs/common';
import { StudyModule } from '../tutor/study/study.module.js';
import { GameRunRepository } from './game-run.repository.js';
import { GameService } from './game.service.js';
import { BeginDesignDrillTool } from './mcp/begin-design-drill.tool.js';
import { LoadDesignDrillTool } from './mcp/load-design-drill.tool.js';
import { SaveDesignDrillTool } from './mcp/save-design-drill.tool.js';
import { StartDesignDrillTool } from './mcp/start-design-drill.tool.js';

/**
 * 설계 훈련 (데이터 모델링 시나리오 퀴즈, ADR-0047·0049). 채팅 카드와 전체 화면 뷰(`start_design_drill`),
 * 화면 전용 도구(불러오기·새 회차·저장). 턴 결과와 판정은 화면과 서버가 같은 game-core 엔진으로 계산하고,
 * 회차가 끝나면 서버가 학습 기록을 남긴다.
 */
@Module({
  imports: [StudyModule],
  providers: [
    GameRunRepository,
    GameService,
    StartDesignDrillTool,
    LoadDesignDrillTool,
    BeginDesignDrillTool,
    SaveDesignDrillTool,
  ],
})
export class GameModule {}
