CREATE TABLE `clients` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`name` text NOT NULL,
	`phone` text,
	`address` text,
	`gstin` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `clients_ws_name` ON `clients` (`workspace_id`,`name`);--> statement-breakpoint
CREATE TABLE `document_items` (
	`id` text PRIMARY KEY NOT NULL,
	`document_id` text NOT NULL,
	`item_type` text NOT NULL,
	`description` text NOT NULL,
	`qty` real DEFAULT 1 NOT NULL,
	`purchase_rate` integer DEFAULT 0 NOT NULL,
	`selling_rate` integer NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`document_id`) REFERENCES `documents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `documents` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`doc_type` text NOT NULL,
	`doc_number` text NOT NULL,
	`client_id` text,
	`client_name` text NOT NULL,
	`client_phone` text,
	`client_address` text,
	`client_gstin` text,
	`doc_date` text NOT NULL,
	`status` text NOT NULL,
	`notes` text,
	`total_selling` integer DEFAULT 0 NOT NULL,
	`total_purchase` integer DEFAULT 0 NOT NULL,
	`total_profit` integer GENERATED ALWAYS AS (total_selling - total_purchase) STORED,
	`amount_paid` integer DEFAULT 0 NOT NULL,
	`converted_from_id` text,
	`converted_to_id` text,
	`deleted_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "docs_status_by_type" CHECK(("documents"."doc_type" = 'ESTIMATE' AND "documents"."status" IN ('DRAFT','SENT','APPROVED','REJECTED','CONVERTED'))
       OR ("documents"."doc_type" = 'INVOICE' AND "documents"."status" IN ('UNPAID','PARTIAL','PAID')))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `docs_ws_type_number` ON `documents` (`workspace_id`,`doc_type`,`doc_number`);--> statement-breakpoint
CREATE INDEX `docs_ws_date` ON `documents` (`workspace_id`,`doc_date`);--> statement-breakpoint
CREATE TABLE `goals` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`year` integer NOT NULL,
	`label` text NOT NULL,
	`kind` text NOT NULL,
	`target` integer NOT NULL,
	`current` integer DEFAULT 0 NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `habit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`habit_id` text NOT NULL,
	`log_date` text NOT NULL,
	FOREIGN KEY (`habit_id`) REFERENCES `habits`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `habit_logs_unique` ON `habit_logs` (`habit_id`,`log_date`);--> statement-breakpoint
CREATE TABLE `habits` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`icon` text NOT NULL,
	`label` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `masters` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`tone` text DEFAULT 'slate' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `masters_ws_kind_name` ON `masters` (`workspace_id`,`kind`,`name`);--> statement-breakpoint
CREATE TABLE `payments` (
	`id` text PRIMARY KEY NOT NULL,
	`document_id` text NOT NULL,
	`amount` integer NOT NULL,
	`pay_date` text NOT NULL,
	`bank_mode` text NOT NULL,
	`transaction_id` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`document_id`) REFERENCES `documents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`tx_date` text NOT NULL,
	`description` text NOT NULL,
	`category` text NOT NULL,
	`type` text NOT NULL,
	`amount` integer NOT NULL,
	`bank_mode` text NOT NULL,
	`linked_document_id` text,
	`linked_payment_id` text,
	`deleted_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "tx_amount_pos" CHECK("transactions"."amount" >= 0)
);
--> statement-breakpoint
CREATE INDEX `tx_ws_date` ON `transactions` (`workspace_id`,`tx_date`);--> statement-breakpoint
CREATE TABLE `workspaces` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`currency` text DEFAULT 'INR' NOT NULL,
	`settings` text NOT NULL,
	`pin_hash` text,
	`failed_attempts` integer DEFAULT 0 NOT NULL,
	`locked_until` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
