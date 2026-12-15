import { pgTable, text, timestamp, index, boolean } from "drizzle-orm/pg-core";
import { users } from "./users";

/** Immutable first-touch acquisition data. One row is allowed per user. */
export const userAttributions = pgTable(
  "user_attributions",
  {
    userId: text("user_id")
      .primaryKey()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    firstSourceHost: text("first_source_host"),
    firstReferrerHost: text("first_referrer_host"),
    firstLandingPath: text("first_landing_path"),
    firstUtmSource: text("first_utm_source"),
    firstUtmMedium: text("first_utm_medium"),
    firstUtmCampaign: text("first_utm_campaign"),
    firstUtmTerm: text("first_utm_term"),
    firstUtmContent: text("first_utm_content"),
    countryCode: text("country_code"),
    status: text("status").notNull().default("pending"),
    bindingClosed: boolean("binding_closed").notNull().default(false),
    signupMethod: text("signup_method").notNull().default("unknown"),
    registrationCountry: text("registration_country"),
    registrationDevice: text("registration_device"),
    browserLanguage: text("browser_language"),
    firstMedium: text("first_medium"),
    firstCampaign: text("first_campaign"),
    firstContent: text("first_content"),
    firstTerm: text("first_term"),
    lastSource: text("last_source"),
    lastMedium: text("last_medium"),
    lastCampaign: text("last_campaign"),
    lastContent: text("last_content"),
    lastTerm: text("last_term"),
    lastCustomRef: text("last_custom_ref"),
    lastReferrerHost: text("last_referrer_host"),
    lastLandingPath: text("last_landing_path"),
    firstMethod: text("first_method"),
    lastMethod: text("last_method"),
    firstConfidence: text("first_confidence"),
    lastConfidence: text("last_confidence"),
    firstVisitAt: timestamp("first_visit_at", { withTimezone: true }),
    lastTouchAt: timestamp("last_touch_at", { withTimezone: true }),
    capturedAt: timestamp("captured_at", { withTimezone: true }),
    registeredAt: timestamp("registered_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("user_attributions_country").on(table.countryCode)],
);
