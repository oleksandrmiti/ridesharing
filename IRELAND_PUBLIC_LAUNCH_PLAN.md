# Ireland-Wide Public Launch Plan

## Purpose and scope

Prepare this project to serve commuters across Ireland, not only MTU
students. The app should not require an MTU address or student details.
Make the product available to eligible users across Ireland, while using
a focused initial pilot to build enough drivers and passengers on real
routes.

This is a plan, not evidence that the app, backend, legal model, or store
submission is already production-ready. App Store and Google Play
approval cannot be guaranteed; check current requirements again before
submission.

## Current project assessment

The repository and `context_for_llm.md` support the Ireland-wide product
direction, but the inspected code has material gaps:

- `screens/auth/signup.tsx` rejects email addresses outside
  `@mycit.ie` and `@mymtu.ie`; `screens/auth/signin.tsx` still describes
  MTU email as required.
- `screens/auth/onboarding.tsx` requires course and year.
- `screens/app/main.tsx` uses MTU Bishopstown as the default destination;
  `components/CreateTripSheet.tsx` labels trips as to/from campus.
- `utils/firestoreWrites.ts` checks ride capacity client-side before
  batching updates. Concurrent accepts need trusted transactional
  enforcement.
- `screens/app/main.tsx` subscribes to all open rides or lift requests
  rather than a bounded, paginated search.
- `screens/app/userPreferences.tsx` deletes a profile document and
  Firebase Auth user directly, but the inspected flow does not show
  complete cleanup/retention handling for related rides and requests or
  a web deletion-request path.
- `app.json` does not show store bundle/package identifiers or location
  permission copy. `package.json` has no test/build/release scripts.
- No Firebase Rules, Functions, or deployment configuration appeared in
  the inspected checked-in project layout. This does not establish what
  is configured in the Firebase console; audit deployed services
  separately.

Use the project’s `context_for_llm.md` as the product baseline, but
verify every implementation and deployment claim against current code,
tests, and Firebase configuration.

## Phased plan

| Phase | Work | Exit gate |
| --- | --- | --- |
| **0. Decide scope and legal model** | Define eligibility and minimum age, initial pilot corridors, support and moderation coverage, and a clear cost-sharing model. Get qualified Irish advice on insurance, transport/taxi classification, consumer obligations, and any limits on cost contributions before launch. | Written decisions and risk register; no unresolved legal blocker to the proposed operating model. |
| **1. Audit and define launch acceptance** | Inventory current flows, Firestore collections, deployed rules/functions, permissions, and store dependencies. Build a requirement-to-evidence matrix from `context_for_llm.md`. Confirm actual Firebase projects, indexes, backups, and deployment ownership. | Known implementation and deployment status; critical gaps and acceptance tests agreed. |
| **2. Make the product Ireland-wide** | Remove the `mycit.ie`/`mymtu.ie` sign-up restriction and update both auth screens. Replace student-only onboarding with a minimal commuter profile; make education details optional or remove them. Replace campus defaults and labels with user-selected origins and destinations. Make location permission optional and provide manual location entry. | A non-student can register, complete onboarding, find/create a non-campus trip, and use the core flow without granting location access. |
| **3. Harden auth, validation, and trip lifecycle** | Add password recovery and clear auth errors. Validate profile fields, dates, time windows, seats, text lengths, and Irish/local date-time and DST behavior. Define allowed ride/request state transitions. Move capacity-sensitive accepts and other privileged transitions to trusted server-side transactional logic; prevent duplicates, self-joining, stale actions, and overbooking under concurrency. | Automated tests cover normal and adversarial lifecycle cases; concurrent requests cannot exceed seat capacity. |
| **4. Secure and scale Firebase** | Check in and test Firestore Rules; enforce ownership, field-level privacy, and valid transitions server-side. Add required indexes, bounded queries/pagination, and route/date/time search rather than a whole-country live feed. Separate dev, staging, and prod; configure least-privilege IAM, App Check, secrets, abuse controls, and cost alerts. | Emulator rule tests pass for allowed and denied access; production data is not exposed through client assumptions; queries have tested bounds and cost expectations. |
| **5. Complete safety, privacy, and deletion** | Require acceptance of Terms/user rules before users post rides or messages. Add in-app report/block flows, a staffed moderation and escalation process, safety guidance, and visible support contact details. Minimise exposure of precise locations and phone numbers. Publish a privacy notice and retention policy; document data flows/processors and operationalize access/deletion requests. Implement full in-app deletion plus a web deletion-request path, with clear handling of records retained for legitimate reasons. | Report/block and deletion flows are exercised end-to-end; moderation has an owner and response process; disclosures match actual data practices. |
| **6. Make the user journey reliable** | Test account creation through trip completion with separate driver/passenger accounts. Improve empty, loading, offline, retry, cancellation, stale-listing, and permission-denied experiences. Add in-app/push status notifications only after delivery and token lifecycle are tested. Validate route relevance and location privacy with commuters, including accessibility and low-end devices. | Critical journeys work on physical iOS and Android devices; pilot usability feedback and agreed performance targets are met. |
| **7. Operate production and run a controlled pilot** | Add crash/error monitoring, privacy-conscious analytics, alerts, backup/restore drills, incident response, support coverage, and rollback procedures. Start with a closed commuter pilot on selected corridors, track supply/demand and completed trips, then expand coverage based on evidence. | No unresolved critical/high defects; recovery and support procedures are rehearsed; pilot metrics justify expanding access. |
| **8. Prepare and submit store releases** | Configure app name, bundle/package IDs, signing, icons, screenshots, accurate descriptions, age/content ratings, support/privacy URLs, App Store privacy details, and Google Play Data safety/deletion declarations. Explain location use before requesting permission. Give reviewers working account access or suitable demo access and keep backend services available during review. | Store disclosures match actual collection and sharing; reviewers can reach all account-gated features; release candidate passes device and policy checks. |

## Store-review considerations

Because users can publish rides and trip notes—and any later chat would
add more user content—moderation belongs in launch scope.

- Apple’s [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
  require safeguards for user-generated content, including reporting,
  blocking, moderation, and contact information.
- Google Play’s [User Generated Content policy](https://support.google.com/googleplay/android-developer/answer/9876937?hl=en)
  requires terms acceptance and in-app reporting/blocking appropriate to
  the content and interactions.
- Google Play’s [account deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en)
  require both an in-app deletion path and a web resource for deletion
  requests when users can create accounts.
- Google’s [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en)
  covers sensitive data, including location. Privacy disclosures and
  permission prompts must match actual data practices.
- Provide App Review with access to account-gated features and keep
  backend services available during review. Store metadata must describe
  the actual product accurately.

Recheck each platform’s current policies and console forms immediately
before submission. Approval cannot be guaranteed in advance.

## Ireland-specific product decisions

Resolve these before opening public registration:

1. **Eligibility and age:** define who may join and the minimum age,
   based on legal advice and the service risk assessment.
2. **Launch geography:** make the service Ireland-wide in product scope,
   but start in corridors where both driver and passenger supply can be
   built.
3. **Cost sharing:** define whether and how journey costs may be shared.
   Avoid fare-setting, payments, or monetisation until the legal and
   insurance implications are assessed.
4. **Driver responsibilities:** provide accurate guidance on licence,
   vehicle, tax/NCT, and insurance responsibilities, verified against
   authoritative Irish sources and qualified advice.
5. **Location privacy:** support manual entry; avoid exposing exact home
   locations publicly; define retention and access rules for coordinates.
6. **Trust and response:** define verification expectations, report
   triage, moderation actions, appeals, and escalation for serious
   safety concerns.

## Launch scope: do now versus later

### Required for public launch

- Ireland-wide registration without student-domain restrictions.
- Minimal commuter profile, password recovery, and safe account deletion.
- Create, search, view, edit/cancel rides; request, accept/decline,
  withdraw/cancel, and maintain correct seat capacity.
- Clear meeting/pickup coordination and trip status notifications.
- Report/block, moderation process, safety guidance, support contact,
  privacy policy, Terms, and cost-sharing policy.
- Tested Firebase Rules and server-side validation for sensitive
  operations.
- Production environment separation, monitoring, recovery plan, and
  automated critical-flow tests.

### Defer until the core is trusted

- AI or multi-passenger route optimization.
- Live driver tracking and real-time pickup suggestions.
- Full chat if it delays safety and moderation readiness.
- Mandatory timetable import; consider optional recurring commute
  templates later.
- Payments, fare setting, or monetisation until the legal model is
  reviewed.

## Pilot and production measures

Track outcomes that show whether the service works, not only downloads:

- Signup-to-verified-account and profile completion rates.
- Active ride offers and passenger demand by route, time, and region.
- Search-to-request conversion; acceptance rate and decision time.
- Completed rides, cancellations, no-shows, repeat usage, and safety
  reports/resolution time.
- Crash-free sessions, screen/search latency, and cost per active user
  or completed ride.

Set measurable targets before the pilot. Use representative devices and
networks, and retain evidence for release decisions.

## Official policy references

- [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- [Google Play User Generated Content policy](https://support.google.com/googleplay/android-developer/answer/9876937?hl=en)
- [Google Play account deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en)
- [Google Play User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en)

This document is an engineering/product planning aid, not legal advice.
