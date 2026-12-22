ALTER TABLE "combatants" ADD COLUMN "share_code" UUID;
CREATE UNIQUE INDEX "combatants_share_code_key" ON "combatants"("share_code");
