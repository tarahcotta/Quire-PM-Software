ALTER TABLE "calendar_events" ADD COLUMN "owner_uid" text;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "owner_uid" text;--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "owner_uid" text;--> statement-breakpoint
CREATE INDEX "calendar_events_owner_uid_idx" ON "calendar_events" USING btree ("owner_uid");--> statement-breakpoint
CREATE INDEX "documents_owner_uid_idx" ON "documents" USING btree ("owner_uid");--> statement-breakpoint
CREATE INDEX "workspaces_owner_uid_idx" ON "workspaces" USING btree ("owner_uid");