import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { McpTool, type McpToolHandler, type McpToolResult, type McpToolView } from '../../core/mcp/mcp-tool.js';

const input = z.object({});

/** 빌드할 때 dist로 함께 복사한다 (nest-cli.json). */
const VIEW: McpToolView = {
  uri: 'ui://growth-assistant/game-spike.html',
  name: '게임 화면 시험',
  html: readFileSync(join(import.meta.dirname, 'views', 'game-spike.html'), 'utf8'),
  entryTitle: '데이터 모델링 게임 (시험)',
};

/**
 * 게임 화면을 MCP Apps로 만들 수 있는지 아이폰 Claude 앱에서 확인하는 임시 도구 (ADR-0047). 가짜 턴 하나를 그리고
 * 전체 화면 전환, 화면에서 서버 도구 부르기, 대화로 메시지 보내기를 시험한다. 확인이 끝나면 지운다.
 */
@McpTool()
@Injectable()
export class TryGameViewTool implements McpToolHandler<typeof input> {
  readonly name = 'try_game_view';
  readonly description =
    '게임 화면 시험용 임시 도구. 가짜 데이터로 게임 턴 화면을 띄워 모바일에서 전체 화면·서버 호출이 되는지 확인한다. ' +
    '사용자가 "게임 화면 시험"이라고 할 때만 부른다. 학습·복습에는 쓰지 않는다.';
  readonly inputSchema = input;
  readonly readOnly = true;
  readonly view = VIEW;

  handle(): Promise<McpToolResult> {
    return Promise.resolve({
      text:
        '게임 화면 시험 카드를 띄웠다. 사용자가 카드에서 시험한 결과(크기, 전체 화면, 서버 호출 시간 등)는 다음 메시지 때 ' +
        '맥락으로 들어온다. 사용자가 물으면 그 결과를 그대로 알려 준다. 카드가 보이지 않으면 이 앱에서 화면을 그리지 못한다고 알린다.',
    });
  }
}
