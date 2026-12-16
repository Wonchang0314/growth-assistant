ALTER TABLE "game_run" ADD COLUMN "first_picks" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
-- 시나리오 형식이 바뀌어(ADR-0049) 옛 회차의 결정 목록은 새 시나리오로 다시 계산되지 않는다. 기록은 남기고 버린 회차로 닫는다.
UPDATE "game_run" SET "status" = 'ABANDONED' WHERE "status" <> 'ABANDONED';
