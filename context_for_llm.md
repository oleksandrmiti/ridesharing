Ride-Sharing Commuting App

LLM Context Brief: Product, Architecture, Requirements, Status and
Launch Roadmap

Prepared from the December 2025 project thesis, with current project
context and a proposed production roadmap.

## 1. Executive summary

This project is a cross-platform mobile application for everyday
carpooling and commuting in Ireland. It connects people who are already
travelling by car with people whose origin, destination and travel times
are compatible. The aim is to make it easier to share existing journeys,
reduce the cost of commuting, increase vehicle occupancy, and reduce
unnecessary single-occupancy trips and pressure on parking and roads.

The original university thesis framed the product around MTU students
and campus parking. Treat that as the academic origin of the project,
not as the current product boundary. The intended product is a general
commuter platform for Ireland: employees, students, shift workers and
other commuters may use it. Do not require an MTU email address, class
number, college timetable or campus destination in the general product
design.

The thesis primarily documents research, requirements, architecture,
planning and a Figma interactive UI prototype. It explicitly says that
backend functionality had not been implemented at the time of writing. A
later development context identifies an Expo/React Native application
and Firebase-oriented stack, but the thesis alone does not prove which
features are now fully implemented or production-ready. Therefore,
feature status below distinguishes documented thesis work from
implementation that must be verified against the current repository and
deployed Firebase project.

## 2. Product vision and problem

### Problem being solved

-   Many commuters travel alone on similar routes at similar times,
    while other people need a lift or face expensive, slow or poorly
    connected public transport.
-   Finding a suitable carpool is fragmented: people rely on personal
    contacts, social media or informal arrangements. Coordination,
    reliability and trust make adoption difficult.
-   Drivers have spare seats and may be willing to share fuel and
    running costs, but need an easy way to discover compatible
    passengers without taking on the role of a paid taxi service.
-   A successful platform should reduce the effort of arranging a lift
    while preserving flexibility: people should not need to commit to
    sharing every day or follow a rigid timetable.

### Product principles

-   Commuter-first, not campus-first: support journeys between homes,
    towns, workplaces, education sites and other common destinations
    across Ireland.
-   Carpooling rather than on-demand taxi/ride-hailing: the driver is
    already making the journey and may share reasonable journey costs.
    Do not assume the app sets fares or pays drivers.
-   Trust and safety by design: verified accounts where appropriate,
    clear profiles, privacy controls, user reporting and blocking, and a
    transparent ride-request lifecycle.
-   Simple coordination first: reliable ride listings and requests are
    more important for the MVP than complex automatic optimisation.
-   Cross-platform: one shared mobile codebase for iOS and Android.
-   Privacy-conscious location handling: collect only what is needed,
    avoid exposing exact home addresses publicly, and explain how
    location data is used.

## 3. Users and core journeys

### User types

-   Driver: creates a planned trip, supplies origin/destination or
    pickup/drop-off points, date/time, available seats and relevant
    preferences; reviews and responds to requests.
-   Passenger: searches for trips, reviews driver and trip information,
    requests a seat, and receives the outcome.
-   Both: manage a profile, preferences, upcoming/past trips,
    notifications and safety/reporting controls.

### Primary user journey

1.  Create an account and verify the email address or other chosen
    identity method.
2.  Complete a basic profile and optionally add vehicle details and
    travel preferences.
3.  Offer a ride or search for rides using origin, destination,
    date/time and an acceptable pickup window.
4.  Review matching listings and the relevant trip details without
    exposing unnecessary personal information.
5.  Send a join request. The driver accepts or declines; capacity and
    request state must be updated safely.
6.  After acceptance, both parties receive confirmation and the minimum
    contact/meeting information needed to coordinate.
7.  Receive trip reminders, cancel when necessary, mark the trip
    complete, and optionally leave a rating or report a concern.

## 4. Functional requirements

| ID / area \| Requirement \| Priority for public MVP \| Notes /
  acceptance direction \|

| --- \| --- \| --- \| --- \|

| FR-01 Accounts \| Register, log in, log out, verify account/email,
  recover password and manage session. \| Must \| Do not use a
  university-domain restriction for the Ireland-wide product. Decide
  whether email verification alone is sufficient or whether additional
  verification is required. \|

| FR-02 Profile \| Edit display name, profile information, optional
  vehicle details and travel preferences; deactivate account. \| Must \|
  Private contact details must not be publicly exposed by default. \|

| FR-03 Offer a ride \| Create, edit, cancel and view a driver trip with
  date/time, origin, destination, seats and notes/preferences. \| Must
  \| Validate dates, seat counts, required fields and state transitions.
  \|

| FR-04 Find a ride \| Search/filter rides by route/location, date and
  time; show relevant results. \| Must \| A simple radius/location
  search is not enough for route compatibility in a national product;
  define route and detour behaviour. \|

| FR-05 Join request \| Passenger requests a seat; driver accepts or
  declines; passenger can withdraw; driver/passenger can cancel
  according to policy. \| Must \| Prevent duplicate requests,
  overbooking, self-joining, stale requests and race conditions. \|

| FR-06 Trip lifecycle \| Track
  pending/accepted/declined/cancelled/completed states and available
  seats. \| Must \| State transitions must be enforced securely, not
  just hidden in the UI. \|

| FR-07 Notifications \| Notify users about request outcomes,
  cancellations and upcoming trips. \| Must \| Push delivery and
  foreground/in-app notification behaviour need testing on iOS and
  Android. \|

| FR-08 Privacy and safety \| Privacy settings, report/block, clear
  safety guidance and moderation/admin process. \| Must before public
  launch \| A rating system alone is not a safety system. \|

| FR-09 Ratings \| Allow appropriate post-trip feedback for driver and
  passenger; display trustworthy aggregates. \| Should \| Only allow
  ratings after a completed/eligible trip; prevent abuse and retaliation
  where possible. \|

| FR-10 Flexible time window \| Allow earliest/latest acceptable pickup
  time or a time range. \| Should \| Useful for commute variability;
  model times consistently and handle Irish time zone/DST. \|

| FR-11 Schedule import \| Import a recurring timetable or work schedule
  and manually edit it. \| Later / optional \| The thesis described
  import by class number. Replace with optional work/education
  schedules, calendar import or recurring commute templates; do not make
  it a prerequisite. \|

| FR-12 Automatic matching \| Recommend compatible rides based on route,
  timing, seats and detour tolerance. \| Later \| Start with explainable
  filters/ranking before advanced optimisation. \|

| FR-13 In-app chat \| Allow accepted participants to communicate
  without exposing phone numbers by default. \| Later, high value \|
  Requires abuse reporting, blocking, retention and notification design.
  \|

| FR-14 Route suggestions \| Suggest pickup order or route for multiple
  passengers. \| Later \| Requires routing provider, detour limits, cost
  and privacy assessment. \|

| FR-15 Live pickup suggestions \| Find nearby passengers while a driver
  is already travelling. \| Later / high complexity \| Requires
  foreground/background location design, explicit consent, battery and
  safety analysis. \|

## 5. Non-functional requirements and launch-quality targets

| Area \| Original thesis target / intent \| Production interpretation
  \|

| --- \| --- \| --- \|

| Performance \| Primary screens under 2 seconds; matching results under
  3 seconds. \| Measure on representative devices and real networks;
  define p95 targets, pagination and loading/error states. \|

| Platforms \| Support Android and iOS. \| Test physical devices, OS
  versions, permissions, deep links, keyboard/safe areas and push
  notifications on both. \|

| Security \| Secure storage, verified users, restricted access,
  sensitive data not public without consent. \| Review Firebase Auth
  configuration, Firestore Rules, callable/server functions, secrets,
  abuse controls and least privilege. \|

| Privacy / GDPR \| Explicit GDPR requirement. \| Document
  controller/processor roles, lawful basis, privacy notice,
  retention/deletion, access requests, data minimisation, processors and
  international transfers as applicable. \|

| Reliability \| 99% availability during operational hours; dependable
  notifications. \| Define an operational SLO, monitoring/alerts,
  backup/restore and incident process. Third-party push delivery cannot
  be guaranteed absolutely. \|

| Scale \| At least 300 users without degradation. \| Use load tests and
  query/cost monitoring. Design for a measured pilot, not an unsupported
  scale claim. \|

| Usability \| Intuitive for new users. \| Moderated usability tests
  with commuters; test no-results, cancellations, low connectivity and
  accessibility. \|

| Location \| Geospatial search in design. \| Test inaccurate GPS,
  manual location entry, location permissions denied, geohash query
  boundaries and private address handling. \|

## 6. Architecture

### Architecture described in the thesis

The thesis proposes a client--server architecture with a cross-platform
React Native client and managed Firebase services. The client handles UI
and local state; Firebase provides authentication, persistence,
geospatial querying and event-driven notifications. The thesis also
sketches a possible future Node.js or Python backend if advanced
matching/routing or operational needs justify it.

| Layer / component \| Role in the design \| Important implementation
  considerations \|

| --- \| --- \| --- \|

| Mobile client: React Native \| Authentication screens, profile, ride
  creation/search, request management and notifications. \| Current
  project context indicates Expo + React Native, React Navigation,
  NativeWind and Zustand. Confirm actual versions and current folder
  structure from the repository. \|

| Local state/cache \| Zustand for session and in-memory application
  state; AsyncStorage was proposed for selected cached data/basic
  offline behaviour. \| Do not treat local state as authoritative. Avoid
  caching sensitive data unnecessarily; handle stale cached rides and
  sign-out cleanup. \|

| Firebase Authentication \| Account creation/login, email verification
  and ID tokens. \| The original requirement was MTU-domain-only
  verification. Replace this with an Ireland-wide account policy and
  decide whether stronger identity checks are needed. \|

| Cloud Firestore \| Documents for users, rides, join requests and
  notifications; real-time listeners for updates. \| Define indexes,
  pagination, ownership, lifecycle state, data retention and Rules.
  Avoid unbounded listeners and broad public reads. \|

| Geospatial search / GeoFirestore \| Store latitude/longitude and
  geohash and query nearby rides. \| Nearby radius is only a first
  filter. A commute product needs origin/destination direction, route
  overlap and acceptable detour logic. \|

| Cloud Functions \| React to Firestore changes and perform trusted
  server-side operations such as request notifications and state
  validation. \| All privileged transitions and sensitive operations
  should be validated server-side; make handlers idempotent and protect
  against duplicate triggers. \|

| Firebase Cloud Messaging (FCM) \| Push notifications to registered
  devices; device token stored with the user record in the design. \|
  For Expo, confirm the actual push implementation and credentials. Test
  permission prompts, token refresh, foreground/background/killed states
  and both platforms. \|

| Optional future API \| Node.js or Python service, suggested in the
  thesis as a possible later extension. \| Only add when there is a
  concrete need for complex matching, routing, external integrations, or
  logic that is awkward in Functions. \|

### Conceptual data model

-   users/{userId}: display/profile data, account status, preferences,
    verification metadata and device token references. Keep private
    contact details in restricted fields/documents.
-   rides/{rideId}: driverId, origin/destination, location
    coordinates/geohashes, departure date/time, time window, seats,
    notes/preferences, status and timestamps.
-   rideRequests/{requestId} or rides/{rideId}/requests/{requestId}:
    rideId, passengerId, status, timestamps and any minimal coordination
    details.
-   notifications/{notificationId} or a user-scoped notification
    subcollection: recipient, type, related ride/request, created/read
    timestamps.
-   ratings/{ratingId}: eligible trip, author, target, score/comment and
    moderation metadata; enforce one valid rating per eligible
    participant/relationship.
-   reports/blocks (future but recommended before public launch):
    reporter, reported user, trip/context, category, status and
    moderation audit data. This is a conceptual model derived from the
    thesis and current product needs, not a claim that these exact
    collections already exist in the live database. Verify collection
    names, fields and security rules against the current code and
    Firebase project.

### Security boundaries

-   The mobile client is untrusted. Never rely on hidden buttons or
    client-side checks to protect records.
-   Use Firestore Security Rules to enforce authentication, ownership
    and allowed field/state changes. Test rules with the Firebase
    Emulator Suite.
-   Do not let passengers modify driver-owned ride fields, let users
    change another user's request, or let a client self-approve a
    request.
-   Use server-side logic for capacity enforcement and state transitions
    where concurrent writes could cause overbooking.
-   Do not store service-account credentials or private API keys in the
    app bundle or repository.
-   Use least-privilege Firebase IAM, separate
    development/staging/production projects, and review logs for
    personal data.

## 7. What the thesis says was done versus what remains unverified

| Area \| Status supported by the thesis \| How to treat it now \|

| --- \| --- \| --- \|

| Research and problem analysis \| Completed as part of the thesis:
  literature review of carpooling, commuter behaviour, trust, existing
  platforms and Irish examples. \| Keep the general lessons:
  convenience, flexibility, trust, cost transparency and low
  coordination effort matter. \|

| Requirements \| Functional and non-functional requirements were
  documented, including account verification, schedule import, time
  windows, rides, search, requests, profiles, ratings and notifications.
  \| Re-scope for commuters across Ireland. Student email and
  class-number timetable import are not general-product requirements. \|

| Architecture \| High-level architecture and use cases were designed;
  Firebase-based client/server model described. \| Architecture is a
  proposal in the thesis. Confirm current code and deployed services
  before calling each component implemented. \|

| UI \| Figma wireframes and an interactive navigation prototype were
  created for main screen, create ride, timetable, settings and account
  settings. \| The thesis explicitly says the prototype had no backend
  functionality at that stage. \|

| Automated matching, chat, route optimisation, live pickup \| Listed as
  optional/future objectives rather than completed thesis features. \|
  Treat as not implemented in the thesis unless current code proves
  otherwise. \|

| Evaluation \| Functional/usability testing approach and success
  metrics were planned. \| The thesis does not establish that the tests
  were completed or that performance/reliability targets were met. \|

| App Store / Play Store release \| No public release is evidenced by
  the thesis. \| Treat production release, store compliance, support and
  operations as outstanding until verified. \|

The current repository is an Expo/React Native application using React
19, React Navigation, NativeWind, Zustand, Firebase Authentication,
Firestore, geohashes, and callable Cloud Functions. Repository changes
now provide Ireland-wide signup, password recovery, 18+ self-attestation
without DOB collection, user-selected locations, report/block flows,
accepted-trip contact retrieval, and in-app account deletion. Privileged
trip operations are handled by callable Functions; direct client writes
to trip and lifecycle collections are denied by Firestore Rules.

Seven Firestore Emulator rule tests pass, and TypeScript plus the
Functions build pass. A separate emulator test invokes the transactional
ride-request callable concurrently and confirms a one-seat ride cannot
be overbooked. These results establish only local code behavior:
broader callable lifecycle/error/retry paths, physical-device flows,
push notifications, store readiness, and production deployment have not
been verified. Changed files pass targeted lint/format checks, but the
repository-wide lint command still reports Prettier violations in 13
pre-existing, untouched files.

## 8. Requirements-to-implementation audit to perform next

The repository audit and initial hardening are complete; the following
gates remain before public launch:

1.  **Callable lifecycle tests:** extend emulator coverage for creation,
    duplicate prevention, accept/reject, cancel/withdraw, access checks,
    account deletion, malformed legacy records, and retry behavior. One
    concurrent one-seat acceptance test already verifies transactional
    seat protection; add cases for other lifecycle races.
2.  **Native journeys:** test signup, email verification, password
    recovery, profile completion, manual location selection, trip
    creation/search, accepted contact, reporting/blocking, and deletion
    on physical iOS and Android devices.
3.  **Notifications and reliability:** verify whether trip status
    notifications are implemented; test delivery/token lifecycle on
    both platforms. Exercise offline, retry, loading, empty, stale-listing,
    accessibility, and low-end device behavior.
4.  **Privacy and safety operations:** obtain qualified Irish
    legal/insurance advice; publish and require acceptance of Terms,
    Privacy, safety, retention, and cost-sharing policies. Assign
    moderation ownership and escalation/appeals procedures, add a public
    support contact and web deletion-request resource, and confirm any
    legally required retention before deleting report records.
5.  **Production Firebase:** verify separate dev/staging/production
    projects, deployment ownership, least-privilege IAM, App Check
    enforcement, billing, indexes, backups/restore, monitoring, alerts,
    secrets, and incident response. No production project or deployment
    was supplied for this work.
6.  **Store release:** configure application identifiers and signing;
    publish support/privacy URLs; complete store privacy/data-safety,
    deletion, and content disclosures; prepare reviewer access; and test
    release builds and permissions.
7.  **Dependency follow-up:** the root npm audit reports no high or
    critical advisories but still reports five moderate advisories,
    including three in the production dependency tree. The separate
    Cloud Functions dependency audit is clean. Review upstream fixes
    before launch rather than force-downgrading the Expo SDK.
8.  **Launch evidence:** define pilot corridors and measurable
    performance, safety-response, accessibility, and reliability
    targets; retain test evidence and conduct a controlled pilot before
    expanding.

Local validation currently uses Node.js 24.12 or later. The Firebase
Emulator Suite bundled with the current Firebase CLI requires JDK 25 for
the rule-test command.

## 9. Proposed roadmap to public launch in Ireland

| Phase \| Main work \| Exit criteria \|

| --- \| --- \| --- \|

| 0. Product and legal definition \| Define target users, initial launch
  geography, carpooling model, cost-sharing policy, minimum age policy,
  user eligibility, support model, privacy policy and safety policy.
  Review Irish transport/taxi rules, insurance and consumer obligations
  with qualified advice. \| Written product scope and risk register; no
  unresolved blocker around whether the service could be treated as a
  regulated paid passenger service. \|

| 1. Code and architecture audit \| Map the current repo to
  requirements; document app flows, Firebase collections, Rules,
  Functions, environment variables, known bugs and gaps. Fix auth/email
  verification gating first. \| Repeatable local setup; feature matrix;
  no critical auth or data-integrity defect. \|

| 2. Reliable MVP \| Finish account/profile, create/search rides, join
  request lifecycle, cancellations, seat capacity, basic notifications
  and privacy controls. Implement manual origin/destination entry as a
  fallback to GPS. \| All must-have acceptance tests pass; no critical
  security-rule failures; both driver and passenger journeys work. \|

| 3. Commuter-grade matching \| Improve route-aware matching:
  origin/destination compatibility, time range, detour tolerance, seats
  and filters. Keep timetable/recurring commute optional. Add route
  preview through a mapping provider if justified. \| Search results are
  relevant and explainable; response-time targets measured on realistic
  data. \|

| 4. Safety, privacy and GDPR \| Threat model; report/block; moderation
  and appeals process; safety guidance; privacy notice;
  retention/deletion; data-subject request workflow; vendor/processor
  review; logging minimisation. \| Documented privacy/security review
  and tested user report/block/deletion workflows. \|

| 5. Testing and pilot \| Automated tests, Firebase Rules tests,
  integration/E2E, device matrix, accessibility/usability testing and a
  small closed pilot with real commuters. Gather feedback and measure
  supply/demand balance. \| No P0/P1 bugs; clear incident contact;
  success metrics and pilot feedback reviewed; operational cost
  estimate. \|

| 6. Production operations \| Separate dev/staging/prod Firebase
  projects; monitoring, crash reporting, analytics with consent/privacy
  review, budget alerts, backups, restore drill, support email,
  terms/privacy/safety pages and release process. \| Production
  readiness checklist signed off; rollback/recovery process rehearsed.
  \|

| 7. Store preparation \| Create Apple Developer and Google Play
  developer accounts; configure bundle/package IDs, app icons,
  screenshots, descriptions, age/content ratings, privacy disclosures,
  data safety forms, app privacy details, permission explanations and
  reviewer demo account if needed. \| Store submissions complete;
  permissions and disclosures match actual app behaviour; no misleading
  claims. \|

| 8. Staged release and iteration \| Use internal testing/TestFlight and
  Google Play internal/closed testing, then staged rollout. Monitor
  crashes, onboarding conversion, ride completion, cancellations,
  reports and cost. \| Stable release with support and incident
  response; release gates and rollback decision documented. \|

## 10. Suggested launch scope: build now versus later

### MVP required for launch

-   Account creation, verification, login/logout, recovery and safe
    account deletion/deactivation.
-   Profile with privacy-conscious defaults and optional vehicle
    details.
-   Create, edit, view and cancel a ride offer; search rides by
    route/date/time; basic filters.
-   Request a seat; accept/decline/withdraw; cancellations; accurate
    seat capacity and trip states.
-   Clear pickup/meeting details and a way to coordinate after
    acceptance.
-   Push/in-app notifications for request outcomes and cancellations;
    reminders if dependable.
-   Report/block, safety guidance, support contact, privacy policy,
    terms and cost-sharing policy.
-   Secure Firebase Rules and server-side validation, analytics/crash
    monitoring with appropriate privacy controls, automated tests and
    production environment separation.

### Defer until the core is trusted

-   Advanced AI/optimisation or multi-passenger route planning.
-   Live driver tracking and real-time pickup suggestions.
-   Full in-app chat if it delays the safe launch; a privacy-preserving
    basic coordination method may be needed first.
-   Mandatory timetable import. For Ireland-wide commuters, use optional
    recurring commute templates or calendar integrations instead.
-   Payments, fare setting or monetisation that could change the
    legal/regulatory classification of the service.

## 11. Ireland-specific product decisions to resolve

-   Geography and launch strategy: begin with one region/corridor or
    open nationally? A concentrated pilot is easier because carpooling
    depends on enough drivers and passengers travelling similar routes.
-   Identity and eligibility: open to all adults, verified email only,
    employer/community verification, or a combination? Avoid assuming a
    university email is available.
-   Cost-sharing: define what drivers can request, whether amounts are
    displayed, and how the product avoids presenting itself as a paid
    taxi/ride-hailing service. Obtain current Irish legal/insurance
    advice; the thesis's interpretation is not legal advice.
-   Insurance and driver responsibility: explain that drivers must hold
    the appropriate licence, tax/NCT where applicable, and insurance
    that permits the intended use; establish a process for user
    education and complaints. Verify exact requirements with
    authoritative Irish sources before launch.
-   Location and addresses: permit pin/manual entry, obscure exact home
    locations until necessary, and set rules for location retention.
-   Trust: decide what verification is proportionate, how ratings are
    moderated, how reports are triaged, and what happens after a serious
    safety complaint.
-   Market liquidity: choose launch routes, recruit both drivers and
    passengers, and measure matches and completed rides---not just
    downloads.

## 12. Metrics and validation

| Metric \| Why it matters \|

| --- \| --- \|

| Activation rate \| Percentage of sign-ups that verify their account
  and complete a usable profile. \|

| Supply/demand balance \| Active ride offers versus passenger
  searches/requests by route, time and region. \|

| Search-to-request conversion \| Whether search results are relevant
  enough to prompt a request. \|

| Request acceptance rate and time to decision \| Measures trust,
  relevance and responsiveness. \|

| Completed ride rate \| More meaningful than downloads or ride listings
  alone. \|

| Cancellation / no-show rate \| Indicates reliability and coordination
  quality. \|

| Repeat usage \| Shows whether the app works for recurring commuting,
  not just one-off curiosity. \|

| Safety reports per completed ride and resolution time \| Tracks safety
  signals and response effectiveness; interpret carefully with low
  volumes. \|

| Crash-free sessions, screen latency and search latency \| Measures
  technical quality against the original 2-second/3-second aspirations.
  \|

| Cost per active user / completed ride \| Keeps Firebase, maps,
  messaging and support costs sustainable. \|

## 13. Decisions and instructions for future LLM sessions

-   Treat this document as the product context. The project is an
    Ireland-wide commuting carpool app, not an MTU-only app.
-   Separate facts from assumptions. If the current repository, package
    files or Firebase configuration are available, inspect them before
    asserting implementation status.
-   Use three statuses consistently: Implemented and verified; Partially
    implemented / needs testing; Not implemented / planned. Do not infer
    completion from a design diagram or use-case description.
-   Prioritise a secure, reliable and legally well-defined MVP over
    advanced matching features.
-   When suggesting code changes, fit the existing Expo/React Native
    architecture and current versions rather than proposing a rewrite
    without evidence.
-   Keep the original goals---convenience, cost sharing, trust,
    flexibility and fewer solo journeys---but adapt requirements to
    commuters with different schedules and destinations.
-   Do not claim the app is GDPR-compliant, secure, scalable, or
    store-ready until evidence and review support that claim.

## 14. Source and confidence notes

Primary source: Oleksandr Mitichkin, "Ride-sharing Commuting App",
Bachelor of Science in Software Development thesis, December 2025. The
thesis provides the motivation, literature review, requirements,
architecture proposal, use cases, evaluation plan and Figma prototype
status.

The thesis explicitly states that its interactive Figma prototype
simulated navigation but had no backend functionality at that point. It
describes Firebase Authentication, Firestore, geospatial querying, Cloud
Functions and FCM as the proposed architecture; these should not
automatically be interpreted as deployed services.

The Ireland-wide scope, proposed public-launch roadmap and
recommendations in this brief are product adaptations and engineering
recommendations, not claims made by the thesis. Current stack details
noted in this brief come from the more recent project context and should
be confirmed against the current repository. This document is a
technical planning aid, not legal advice.
