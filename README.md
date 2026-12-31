# ridesharing

Expo / React Native commuter carpooling app.

## Local setup

Use Node.js 24.12 or later. The Firestore Emulator Suite used by the
current Firebase CLI also requires JDK 25 for `npm run test:rules`.

1. Install the root dependencies with `npm install`.
2. Install the Functions dependencies with `npm --prefix functions ci`.
3. Create an ignored `.env` file with the public Firebase app configuration:

   ```dotenv
   EXPO_PUBLIC_FIREBASE_API_KEY=
   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
   EXPO_PUBLIC_PROJECT_ID=
   EXPO_PUBLIC_APP_ID=
   EXPO_PUBLIC_STORAGE_BUCKET=
   EXPO_PUBLIC_MESSAGING_SENDER_ID=
   EXPO_PUBLIC_MEASUREMENT_ID=
   EXPO_PUBLIC_DATABASE_URL=
   ```

4. Start Expo with `npm start`; use `npm run ios`, `npm run android`, or `npm run web` as needed.

Firebase client configuration is included in mobile app bundles; it is not a service-account secret. Never put service-account keys, Admin SDK credentials, or other private secrets in the app or `.env` values prefixed with `EXPO_PUBLIC_`. Restrict Firebase API keys in the console and configure App Check before public launch.

## Validation

- `npm run typecheck`
- `npm run lint`
- `npm run build:functions`
- `npm run test:rules` (Firestore Emulator; requires JDK 25)
- `npm run test:lifecycle` (builds Functions and verifies transactional
  seat limits with the Firestore Emulator; requires JDK 25)

The root dependency audit has no high or critical findings, but still
reports five moderate advisories; three are in the production dependency
tree. The separate Cloud Functions dependency audit currently reports no
findings. Review upstream updates before public launch.

The repository-wide `npm run lint` still fails Prettier checks in 13
pre-existing, untouched files. Changed files pass targeted ESLint and
Prettier checks; the remaining baseline formatting issues are not
silently treated as passing.

## Firebase backend

The app's privileged ride/request lifecycle and account deletion operations use callable Cloud Functions in `europe-west1`. Firestore client writes to trip and request collections are denied by [firestore.rules](./firestore.rules); deploy the functions, rules, and indexes together:

```powershell
npx firebase deploy --only functions,firestore:rules,firestore:indexes --project YOUR_FIREBASE_PROJECT_ID
```

Use separate Firebase projects for development, staging, and production. Confirm billing, IAM, App Check, backups, budget alerts, support and moderation procedures before enabling public registration. This repository does not contain production project IDs or credentials.

The app supports 18+ self-attestation without collecting date of birth. Self-attestation is not age verification. Approved Terms, Privacy, safety, retention and cost-sharing policies, a public web deletion-request resource, legal/insurance review, and physical-device/store checks remain launch gates.
