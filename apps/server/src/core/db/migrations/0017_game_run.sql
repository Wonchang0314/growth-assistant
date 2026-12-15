CREATE TABLE "game_run" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "game_run_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"scenario_id" varchar(64) NOT NULL,
	"status" varchar(16) NOT NULL,
	"decisions" jsonb NOT NULL,
	"rewinds" jsonb NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	CONSTRAINT "game_run_status_check" CHECK ("game_run"."status" IN ('PLAYING', 'FINISHED', 'ABANDONED'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "uq_game_run_playing" ON "game_run" USING btree ("scenario_id") WHERE "game_run"."status" = 'PLAYING';--> statement-breakpoint
CREATE INDEX "idx_game_run_scenario" ON "game_run" USING btree ("scenario_id","id" DESC NULLS LAST);