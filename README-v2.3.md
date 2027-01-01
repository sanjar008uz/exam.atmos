# Exam Atmos v2.3 — release candidate (not production)
Owner-approved scope: academic profile, 29 existing universities, verified faculty/program/subject catalog, simpler exam start, no public bank totals, redesigned light-first interface, privacy-preserving admin analytics, incoming campaign attribution, announcements and security.

## This branch
- Profile stores validated institution/faculty/subject IDs in existing preferences; previous text-only preferences still work. Select catalog subjects even if their bank is empty. Learners with saved subjects skip institution/faculty during setup. Legacy/directory route remains for profiles not configured or retrying past attempts. Server checks subject/faculty relationships.
- Public catalog returns readiness and topic names, not bank IDs/counts. Attempt count setting remains an actual platform limit, not bank size; selection requests exceeding actual supply fail atomically.
- Migration 007 adds tab-session traffic and announcement tables without deleting existing data. Traffic first-touch source category + campaign slug only; no raw referrer URL, IP, account identifier, fingerprint or free-text event payload. Do Not Track and local privacy-page opt-out honored. Same-origin validation and existing Worker rate limiting apply. Traffic numbers are approximate tab sessions, **not unique persons or confirmed new registrations**. Session activity retained for up to 90 days after last seen, purged on new traffic; arrange independent scheduled cleanup for a fully idle service. Campaign slug may not contain personal information; use identifiers such as promo_02. Privacy page includes analytics notice and opt-out; policy and applicable consent requirements must be independently reviewed before production.
- Admin overview shows 30-day traffic, anonymous/signed-in tab sessions, recent activity, source, hours in Asia/Tashkent and campaign breakdown. No historical data before deployment, no invented values.
- Admin can publish plain-text all-user notifications with a confirmation; students can mark read, admin can see read counts. Role checks server-side. Targeting/scheduling not yet implemented.
- Existing dark mode, languages and exam history retained. Light visual refresh and existing images, not a completed new visual system or interactive 3D assets.

## Release gates — not yet met
- Complete evidence-backed faculty, program, academic curriculum and elective mapping for all 29 existing universities. Do not import the draft as production; existing catalogue offerings still provide the profile choices. Separate academic curriculum from shared question banks to prevent cross-program content mistakes.
- Add academic onboarding enforcement only after catalogue coverage is sufficient; currently unconfigured profiles can use legacy setup.
- Complete DAU/WAU/MAU, registered conversion and retention cohorts, visit duration, event funnel, geographic/device aggregates, targeted/scheduled notices and forecast validation. Respect consent and data minimization; no predictive claims without historical data.
- Full mobile/desktop visual QA, real/new licensed images and optimized interactive 3D if desired. Accessibility, three-language verification and security review.
- Run build, unit/integration, Playwright, Worker dry run, staging database migration and backup/restore; test sign-in and rollback. No production migrations or deployment until validated. Existing 29 OTM IDs and user/exam history must remain untouched.

## Database
Run `npm run migrate:007` with the migration credential only in staging first; then perform API/server/browser checks. Back up database before migration. Deploy only after release gates pass.
