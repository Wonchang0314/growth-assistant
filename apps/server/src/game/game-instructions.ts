import { loadPrompt } from '../core/llm/prompt.js';

/** MCP 서버 지침에 덧붙이는 게임·복기 진행법. 튜터 지침(교수 규칙) 뒤에 둔다. */
export const GAME_INSTRUCTIONS = loadPrompt(import.meta.dirname, 'game-instructions');
