CREATE TABLE "design_choice" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "design_choice_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"project" varchar(64) NOT NULL,
	"situation" text NOT NULL,
	"question" text NOT NULL,
	"options" jsonb NOT NULL,
	"point" text NOT NULL,
	"picked" integer,
	"created_at" timestamp with time zone NOT NULL,
	"answered_at" timestamp with time zone,
	CONSTRAINT "design_choice_answered_check" CHECK (("design_choice"."picked" IS NULL) = ("design_choice"."answered_at" IS NULL))
);
