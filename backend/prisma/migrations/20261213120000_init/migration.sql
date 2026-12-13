-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "booking_status" AS ENUM ('CONFIRMED', 'CANCELLED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "user_role" NOT NULL DEFAULT 'USER',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" UUID NOT NULL,
    "event_code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "venue" VARCHAR(200) NOT NULL,
    "category" VARCHAR(100) NOT NULL,
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "ticket_price" DECIMAL(10,2) NOT NULL,
    "seats_available" INTEGER NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bookings" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "ticket_count" INTEGER NOT NULL,
    "ticket_price_at_booking" DECIMAL(10,2) NOT NULL,
    "total_price" DECIMAL(21,2) NOT NULL,
    "status" "booking_status" NOT NULL DEFAULT 'CONFIRMED',
    "booked_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelled_at" TIMESTAMPTZ(6),

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "events_event_code_key" ON "events"("event_code");

-- CreateIndex
CREATE INDEX "events_name_idx" ON "events"("name");

-- CreateIndex
CREATE INDEX "events_venue_idx" ON "events"("venue");

-- CreateIndex
CREATE INDEX "events_category_idx" ON "events"("category");

-- CreateIndex
CREATE INDEX "events_ticket_price_idx" ON "events"("ticket_price");

-- CreateIndex
CREATE INDEX "events_deleted_at_starts_at_idx" ON "events"("deleted_at", "starts_at");

-- CreateIndex
CREATE INDEX "bookings_user_id_booked_at_idx" ON "bookings"("user_id", "booked_at");

-- CreateIndex
CREATE INDEX "bookings_event_id_status_idx" ON "bookings"("event_id", "status");

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Enforce values that cannot be expressed in the Prisma schema DSL.
ALTER TABLE "users"
  ADD CONSTRAINT "users_email_nonempty_check" CHECK (length(btrim("email")) > 0),
  ADD CONSTRAINT "users_password_hash_nonempty_check" CHECK (length(btrim("password_hash")) > 0);

ALTER TABLE "events"
  ADD CONSTRAINT "events_event_code_nonempty_check" CHECK (length(btrim("event_code")) > 0),
  ADD CONSTRAINT "events_name_nonempty_check" CHECK (length(btrim("name")) > 0),
  ADD CONSTRAINT "events_venue_nonempty_check" CHECK (length(btrim("venue")) > 0),
  ADD CONSTRAINT "events_category_nonempty_check" CHECK (length(btrim("category")) > 0),
  ADD CONSTRAINT "events_ticket_price_nonnegative_check" CHECK ("ticket_price" >= 0),
  ADD CONSTRAINT "events_seats_available_nonnegative_check" CHECK ("seats_available" >= 0);

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_ticket_count_positive_check" CHECK ("ticket_count" >= 1),
  ADD CONSTRAINT "bookings_ticket_price_at_booking_nonnegative_check" CHECK ("ticket_price_at_booking" >= 0),
  ADD CONSTRAINT "bookings_total_price_nonnegative_check" CHECK ("total_price" >= 0),
  ADD CONSTRAINT "bookings_total_price_matches_count_check" CHECK ("total_price" = "ticket_count" * "ticket_price_at_booking"),
  ADD CONSTRAINT "bookings_cancelled_at_matches_status_check" CHECK (("status" = 'CONFIRMED' AND "cancelled_at" IS NULL) OR ("status" = 'CANCELLED' AND "cancelled_at" IS NOT NULL));