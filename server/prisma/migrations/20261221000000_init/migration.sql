BEGIN;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "CombatantType" AS ENUM ('player', 'npc');

-- CreateTable
CREATE TABLE "app_users" (
    "id" VARCHAR(128) NOT NULL,
    "email" VARCHAR(320),
    "display_name" VARCHAR(255),
    "nickname" VARCHAR(20) NOT NULL,
    "birth_date" DATE NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "combatants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" VARCHAR(128) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "type" "CombatantType" NOT NULL,
    "character_id" VARCHAR(64),
    "maximum_hit_points" BIGINT NOT NULL,
    "armor_class" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "combatants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "combats" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" VARCHAR(128) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" VARCHAR(4000),
    "started" BOOLEAN NOT NULL DEFAULT false,
    "current_participant_id" UUID,
    "version" BIGINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "combats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "combat_participants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "combat_id" UUID NOT NULL,
    "combatant_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "current_hit_points" BIGINT NOT NULL,
    "additional_hit_points" BIGINT,
    "initiative" BIGINT,
    "natural_initiative" INTEGER,

    CONSTRAINT "combat_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "combat_participant_conditions" (
    "participant_id" UUID NOT NULL,
    "condition_id" VARCHAR(64) NOT NULL,

    CONSTRAINT "combat_participant_conditions_pkey" PRIMARY KEY ("participant_id","condition_id")
);

-- CreateIndex
CREATE INDEX "app_users_email_idx" ON "app_users"("email");

-- CreateIndex
CREATE INDEX "combatants_user_id_idx" ON "combatants"("user_id");

-- CreateIndex
CREATE INDEX "combats_user_id_idx" ON "combats"("user_id");

-- CreateIndex
CREATE INDEX "combat_participants_combatant_id_idx" ON "combat_participants"("combatant_id");

-- CreateIndex
CREATE UNIQUE INDEX "combat_participants_combat_id_id_key" ON "combat_participants"("combat_id", "id");

-- AddForeignKey
ALTER TABLE "combatants" ADD CONSTRAINT "combatants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "combats" ADD CONSTRAINT "combats_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "combats" ADD CONSTRAINT "combats_id_current_participant_id_fkey" FOREIGN KEY ("id", "current_participant_id") REFERENCES "combat_participants"("combat_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "combat_participants" ADD CONSTRAINT "combat_participants_combat_id_fkey" FOREIGN KEY ("combat_id") REFERENCES "combats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "combat_participants" ADD CONSTRAINT "combat_participants_combatant_id_fkey" FOREIGN KEY ("combatant_id") REFERENCES "combatants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "combat_participant_conditions" ADD CONSTRAINT "combat_participant_conditions_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "combat_participants"("id") ON DELETE CASCADE ON UPDATE CASCADE;


CREATE UNIQUE INDEX app_users_nickname_ci_key ON app_users (lower(nickname));
ALTER TABLE app_users ADD CONSTRAINT app_users_nickname_format CHECK (nickname ~ '^[A-Za-z0-9_]{3,20}$');
ALTER TABLE combatants ADD CONSTRAINT combatants_stats_range CHECK (maximum_hit_points BETWEEN 0 AND 9999999999 AND armor_class BETWEEN 0 AND 9999999999);
ALTER TABLE combats ADD CONSTRAINT combats_title_present CHECK (btrim(title) <> '');
ALTER TABLE combats ADD CONSTRAINT combats_version_positive CHECK (version > 0);
ALTER TABLE combat_participants ADD CONSTRAINT combat_participants_position_positive CHECK (position >= 0);
ALTER TABLE combat_participants ADD CONSTRAINT combat_participants_stats_range
  CHECK (current_hit_points BETWEEN -9999999999 AND 9999999999
    AND additional_hit_points BETWEEN 0 AND 9007199254740991
    AND initiative BETWEEN -9999999999 AND 9999999999);
ALTER TABLE combat_participants ADD CONSTRAINT combat_participants_natural_initiative CHECK (natural_initiative IN (1, 20));
COMMIT;
