ALTER TABLE "combat_participants" ADD COLUMN "additional_armor_class" BIGINT NOT NULL DEFAULT 0;
ALTER TABLE "combat_participants" ADD CONSTRAINT "combat_participants_additional_armor_class_range" CHECK ("additional_armor_class" BETWEEN 0 AND 9999999999);
