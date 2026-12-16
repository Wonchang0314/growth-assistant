import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { McpTool, type McpToolHandler, type McpToolResult, type McpToolView } from '../../core/mcp/mcp-tool.js';
import { GameService } from '../game.service.js';

const input = z.object({});

@McpTool()
@Injectable()
export class StartDesignDrillTool implements McpToolHandler<typeof input> {
  readonly name = 'start_design_drill';
  readonly description =
    '설계 훈련(데이터 모델링 시나리오 퀴즈) 카드를 띄운다. 사용자가 "설계 훈련 하자", "훈련 이어서"라고 하면 부른다. ' +
    '카드에 진행 중인 회차(또는 끝난 회차)의 요약과 시작·이어 하기 버튼이 있고, 사용자는 전체 화면에서 턴마다 고르고 판정을 받는다. ' +
    '선택지·결과·정답은 돌려주지 않는다.';
  readonly inputSchema = input;
  readonly readOnly = true;
  /**
   * 빌드할 때 dist로 함께 복사하고(nest-cli.json), 그 사본에 game-core 엔진을 묶어 넣는다(scripts/inline-game-core.mjs).
   * 소스의 HTML에는 엔진 자리만 있다.
   */
  readonly view: McpToolView = {
    uri: 'ui://growth-assistant/design-drill.html',
    name: '설계 훈련',
    html: readFileSync(join(import.meta.dirname, 'views', 'game.html'), 'utf8'),
  };

  constructor(private readonly game: GameService) {}

  async handle(): Promise<McpToolResult> {
    const overview = await this.game.overview();
    return {
      text:
        `설계 훈련 카드를 띄웠다 ("${overview.title}"). ${describeRun(overview)} ` +
        '카드에서 시작하거나 이어 하라고 한 줄로만 안내한다. 선택지·결과·정답을 채팅으로 말하지 않는다.',
      data: overview,
    };
  }
}

function describeRun({ run, turns }: Awaited<ReturnType<GameService['overview']>>): string {
  if (run === undefined) return '아직 시작한 회차가 없다.';
  if (run.status === 'FINISHED')
    return `마지막 회차는 끝났다(되돌림 ${run.rewinds}번). 사용자는 카드에서 새 회차를 시작하거나 끝난 회차를 다시 볼 수 있다.`;
  return `진행 중인 회차: ${run.at}/${turns.length}턴, 되돌림 ${run.rewinds}번.`;
}
