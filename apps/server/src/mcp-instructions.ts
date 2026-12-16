import { GAME_INSTRUCTIONS } from './game/game-instructions.js';
import { STUDY_INSTRUCTIONS } from './tutor/study/study-instructions.js';

/** 연결할 때 Claude에 전달하는 사용 지침: 튜터(도구를 부르는 때, 교수 규칙) 뒤에 설계 훈련 진행법. */
export const MCP_INSTRUCTIONS = `${STUDY_INSTRUCTIONS}\n\n${GAME_INSTRUCTIONS}`;
