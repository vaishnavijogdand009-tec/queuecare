# QueueCare

A multi-service queue management and nearby-provider discovery app.
Customers find providers on a map, take a live queue token or book an appointment slot, and follow
their place in the queue in real time. Providers manage services, run the queue and see reports.

- **Mobile:** Expo (React Native) + TypeScript + Expo Router, neumorphic (soft UI) design
- **Backend:** Node.js + Express, JWT auth, Zod validation
- **Database:** MongoDB (Mongoose), GeoJSON `2dsphere` index for nearby search
- **Live updates:** Socket.IO (authenticated)
- **Images:** Cloudinary signed uploads (the API secret stays on the server)
- **Maps:** `react-native-maps` + Google Maps directions link

## Verification status (latest local verification: 2026-10-22)

This section records what was actually executed against the project ZIP in the available environment. Passing static checks does **not** prove that the app works on a phone or against a real database.

| Check | Actual result | What it proves / does not prove |
| --- | --- | --- |
| `node tools/run-all.js` | **5/5 check groups passed** | Offline checks completed successfully; see the detailed counts below. |
| Backend static checks | **59 JavaScript files syntax-checked; 53 modules loaded with stubbed packages; 0 wiring problems** | Syntax and route/import wiring only. Third-party packages are stubbed for this check. |
| Backend tests (`cd backend && npm test`) | **27 total: 26 passed, 0 failed, 1 skipped** | Unit and in-memory password-reset logic tests passed. MongoDB integration test was skipped because `TEST_MONGODB_URI` was not configured. |
| Mobile static checks | **53 TypeScript files, 34 screens, 56 route references checked; 0 reported problems** | Static structure/import/route checks only, not runtime UI behaviour. |
| Mobile logic tests | **9 passed, 0 failed, 0 skipped** | The included formatting and push-routing logic tests passed. |
| Mobile stubbed type-check | **Passed in `tools/run-all.js`** | Checks project code against simplified stand-in types, not the real Expo/React Native type definitions. |
| Real mobile TypeScript check (`cd mobile && npm run typecheck`) | **Could not be completed** | Dependency installation timed out because npm registry DNS lookup failed (`EAI_AGAIN`). The follow-up command ran without installed dependencies and reported missing `expo/tsconfig.base`, React/Expo modules, and related type declarations. Treat these as an environment/dependency blocker, not confirmed app-code errors. |
| Dependency installation | **Not completed** | `npm install --no-audit --no-fund` timed out for both `mobile` and `backend`; npm logs show registry DNS failure. No lockfiles were present in the ZIP. |
| Real MongoDB integration tests | **Not run; integration test skipped** | No local `mongod`/`mongosh` executable or safe `TEST_MONGODB_URI` was available. No database was connected to or modified. |
| Phone/emulator end-to-end checks | **Not run** | No phone/emulator was available for this verification run. |
| SMTP, Expo push delivery, Cloudinary, Socket.IO live delivery, maps and location permission | **Not verified end-to-end** | These require installed runtime dependencies and, depending on feature, external credentials and/or a physical device. |

### Latest offline test counts

- Backend tests: 26 passed, 0 failed, 1 skipped (the real MongoDB integration suite).
- Mobile logic tests: 9 passed, 0 failed, 0 skipped.
- Backend and mobile static checks: 0 reported problems.
- Overall offline runner: 5/5 check groups passed.

### Current verification conclusion

The ZIP contains substantial customer/provider screens, backend API and domain logic, database models, and test coverage. The checks available here did not identify a confirmed source-code bug, so no speculative code changes were made. This is **not** proof that every screen/action works. The project still needs dependency installation in a network-enabled environment, a real mobile type-check, isolated MongoDB integration tests, and the manual device/integration checklist below.

Re-run offline checks with `node tools/run-all.js`. Do not run the integration suite against a production database: the suite drops the database in the `TEST_MONGODB_URI` connection before tests. Use only a disposable database whose name contains `test`.

## Folder structure

```
QueueCare/
├── README.md
├── backend/
│   ├── package.json
│   ├── .env.example
│   ├── src/
│   │   ├── server.js            HTTP + Socket.IO start-up, graceful shutdown
│   │   ├── app.js               Express app, security middleware, routes
│   │   ├── config/              env, database, Cloudinary
│   │   ├── models/              User, Provider, Service, Token, Counter, Slot,
│   │   │                        Appointment, QueueEvent, Notification
│   │   ├── middleware/          auth + roles + ownership, validation, rate limits, errors
│   │   ├── routes/              auth, providers, services, uploads, tokens, appointments, me
│   │   ├── controllers/         request handlers
│   │   ├── services/            token queue logic, appointment logic, Cloudinary, notifications
│   │   ├── socket/              authenticated Socket.IO rooms and emit helpers
│   │   ├── utils/               DTOs, state machines, geo, availability, slots, errors
│   │   └── scripts/seed.js      demo data
│   │   (new: services/mailer.js, services/push.js, utils/resetCode.js, utils/push.js, utils/authTokens.js)
│   └── tests/
│       ├── logic.test.js                 unit tests (no database)
│       ├── reset-and-push.test.js        reset-code and push helper unit tests
│       ├── reset-flow.test.js            reset controller flow test (in-memory fake model)
│       └── api.integration.test.js       integration tests (needs MongoDB)
├── tools/                       all offline checks: node tools/run-all.js
└── mobile/
    ├── package.json, app.config.js, tsconfig.json, .env.example
    ├── app/                     Expo Router screens
    │   ├── _layout.tsx, index.tsx, welcome.tsx
    │   ├── (auth)/              login, register, forgot-password, reset-password
    │   ├── (customer)/
    │   │   ├── (tabs)/          home, search, map, activity, profile
    │   │   ├── provider/[id], service/[id], book-token, book-appointment
    │   │   ├── queue/[id]       live token tracking
    │   │   └── notifications, history
    │   └── (provider)/
    │       ├── (tabs)/          dashboard, queue, services, appointments, settings
    │       └── profile-setup, location-setup, service-form/[id],
    │           service-image/[id], reports
    ├── components/              neu.tsx (neumorphic kit), Screen, cards, states,
    │                            ImageUploadBox, provider helpers
    └── lib/                     theme, api client, auth, socket, hooks, upload,
                                 location, format, config, types, push, pushRoute
```

## Setup

### Requirements
- Node.js 18 or newer (20+ recommended)
- A MongoDB database: local MongoDB, or a free MongoDB Atlas cluster
- A Cloudinary account (free tier is enough) for image uploads
- A Google Maps API key (Android and iOS Maps SDK) for map tiles in your own builds.
  Expo Go works for trying the maps without one.
- Expo Go on your phone, or an Android emulator / iOS simulator

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env
```
Edit `.env`:
- `MONGODB_URI`: your connection string
- `JWT_SECRET`: a long random string. Generate one with
  `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `QUEUE_TIMEZONE`: your IANA time zone (it defines when a queue day starts)
- For testing at any hour, set `ENFORCE_SERVICE_HOURS=false`

Then:
```bash
npm run seed        # demo customers, 7 providers, services and appointment slots
npm run dev         # http://localhost:4000, health check at /health
```
Seed logins (password `Password123`): `customer@queuecare.demo`, `provider1@queuecare.demo` to
`provider7@queuecare.demo`. The seed places providers around `SEED_LAT`/`SEED_LNG`
(default New Delhi). Set those to your own area before seeding to see providers near you.
Seeded images use placeholder URLs, so seeded services show images but uploading a new image
needs Cloudinary.

### 2. Mobile app
```bash
cd mobile
npm install
npx expo install --fix       # aligns package versions with your Expo SDK
cp .env.example .env
```
Edit `.env`:
- `EXPO_PUBLIC_API_URL`:
  - Physical phone: `http://<your computer's LAN IP>:4000` (phone and computer on the same Wi-Fi)
  - Android emulator: `http://10.0.2.2:4000`
  - iOS simulator: `http://localhost:4000`
- `EXPO_PUBLIC_DEFAULT_LAT` / `EXPO_PUBLIC_DEFAULT_LNG`: map centre when location is off
- `GOOGLE_MAPS_API_KEY`: needed for production/dev builds

```bash
npx expo start
```
Scan the QR code with Expo Go (Android) or the Camera app (iOS). Press `a` or `i` for an emulator.

Notes:
- The neumorphic shadows use React Native's `boxShadow` style, which requires the New Architecture.
  It is on by default in Expo SDK 54 (including Expo Go). On older setups shadows will not appear.
- If `expo install --fix` reports different versions than `package.json`, keep what it chooses.
- Before publishing to the stores you will need to add an app icon and splash image.

### 3. Tests
```bash
cd backend
npm test                                  # unit tests (always run)
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/queuecare_test npm test   # also runs integration tests
```
The integration suite drops the database it connects to, so the name must contain `test`.

## Try the full flow (two devices or one device plus an emulator)
1. Sign in as `provider1@queuecare.demo`. Open **Queue**, choose a service.
2. Sign in as `customer@queuecare.demo` on another device. Open a provider, pick a service, **Get a token**.
3. Watch **Live queue** on the customer device. On the provider device tap **Call next customer**.
   The customer screen should change to "Called" without refreshing.

## API overview (all under `/api`)
| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PATCH /auth/me`, `POST /auth/forgot-password`, `POST /auth/reset-password` |
| Providers | `GET /providers/search`, `GET /providers/nearby`, `GET /providers/mine`, `POST /providers`, `GET/PATCH /providers/:id`, `PATCH /providers/:id/location` |
| Services | `GET/POST /providers/:id/services`, `GET/PATCH/DELETE /services/:id`, `GET/POST /services/:id/slots` |
| Uploads | `POST /uploads/signature` |
| Tokens | `POST /tokens`, `GET /tokens/:id`, `PATCH /tokens/:id/status`, `POST /tokens/:id/cancel` |
| Provider queue | `GET /providers/:id/queue`, `POST /providers/:id/queue/call-next` |
| Appointments | `POST /appointments`, `PATCH /appointments/:id/status`, `POST /appointments/:id/cancel`, `GET /providers/:id/appointments`, `GET /providers/:id/slots` |
| Dashboard and reports | `GET /providers/:id/dashboard`, `GET /providers/:id/reports/summary` |
| Customer data | `GET /me/tokens`, `/me/appointments`, `/me/history`, `/me/notifications`, `PATCH /me/notifications/:id/read`, `POST /me/notifications/read-all`, `POST /me/push-token`, `POST /me/push-token/unregister` |

Responses use `{ data, meta?, message? }` on success and `{ error: { code, message, details? } }` on failure.

Socket.IO events: server to client `token:updated`, `queue:updated` (anonymous counts only),
`queue:changed` and `appointment:changed` (provider), `appointment:updated`, `notification:new`.
Clients send `queue:join` / `queue:leave`; the server only allows joining a queue where the customer
holds an active token. Room names are built on the server.

## Design decisions that matter
- **Token numbers** come from an atomic per provider/service/day counter; a unique index backs it up.
  Retried requests carry an idempotency key, so a flaky network cannot create two tokens.
- **Appointment slots** are individual documents. Booking is one conditional update
  (`open` to `booked`), so two simultaneous requests cannot both succeed.
- **Status changes** follow a state machine and are applied with a conditional update to avoid races.
- **Roles and ownership** are enforced on the server for every protected route; hiding buttons in
  the app is only cosmetic.
- **Images:** the app uploads straight to Cloudinary using a short-lived signature. The server then
  asks Cloudinary for the real asset and checks owner folder, format and size before saving it, and a
  service cannot be published without one.
- **Wait times** are shown as approximate, and are hidden when the provider has not set a service duration.
- **Location** is requested only when the person asks for nearby results, foreground only, and is not stored.
  Distances are straight-line, not by road, and the app says so.

## Password reset

How it works (mobile: Login, then "Forgot password?"):
1. The person enters their email. The server **always answers the same way**, whether or not an account exists.
2. If the account exists, a random **6-digit code** is emailed. Only an HMAC of the code (tied to that email and the
   server secret) is stored, never the code. It expires after 15 minutes (`RESET_CODE_MINUTES`).
3. At most one new code per 60 seconds per account; asking again replaces the old code.
4. The person enters the code and a new password (same rules as registration). Every guess is counted before it is
   checked, and after 5 wrong guesses (`RESET_MAX_ATTEMPTS`) the code stops working even if correct.
5. A code can be used once. On success the password is replaced, the code is deleted, and `passwordChangedAt` is set,
   so **every JWT issued earlier is rejected** (the person is signed out on all devices).
6. Both endpoints are rate limited per IP (5 code requests and 20 reset attempts per 15 minutes).

What you must set up for real emails (`backend/.env`):
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`. Any SMTP provider works
  (Gmail app password, SendGrid, Mailgun, Amazon SES, Brevo...). Use a sender address your provider has verified.
- **Without `SMTP_HOST`** the code is printed in the backend console, **only when `NODE_ENV` is not `production`**.
  That is how to try the feature locally. In production without SMTP, no email is sent and nothing secret is logged.

## Push notifications setup

What is implemented: after sign-in the app asks for notification permission, gets an Expo push token and saves it
(`POST /me/push-token`, up to 5 devices per account; a phone's token moves to whoever signs in next, and is removed on
sign-out). The backend sends through the Expo push service whenever it creates a customer notification (token called,
token status changed, appointment booked/changed) and tells a provider about each new appointment. Dead tokens
(`DeviceNotRegistered`) are deleted automatically. While the app is open, no banner is shown (screens update live over
the socket). Tapping a notification opens the token screen, Activity, or the provider's appointments (ids from the
payload are validated first).

**What you must do before it can work** (none of this can be done from the code):

1. **A physical phone.** Simulators and emulators cannot receive remote push.
2. **An Expo account and project ID.** In `mobile/`: `npx eas-cli login`, then `npx eas-cli init`. Put the printed
   project ID in `mobile/.env` as `EAS_PROJECT_ID=...`. Without it the app skips push setup and logs a warning.
3. **Android:** Expo Go on Android no longer supports remote push (since SDK 53), so you need a **development build**:
   - Create a Firebase project, add an Android app with package name `com.queuecare.app`, download
     `google-services.json`, and set `GOOGLE_SERVICES_JSON=./google-services.json` in `mobile/.env`.
   - Upload an FCM V1 service-account key to Expo: `npx eas-cli credentials` (Android, then Google Service Account
     Key for Push Notifications).
   - Build and install: `npx eas-cli build --profile development --platform android`, then `npx expo start --dev-client`.
4. **iOS:** push needs an **Apple Developer Program** membership (paid). `npx eas-cli credentials` can create the
   APNs key. Build with `npx eas-cli build --profile development --platform ios`. Whether Expo Go on iOS is enough for
   quick tests is something to confirm in Expo's current "Push notifications setup" documentation; I have not verified it.
5. **Backend:** `PUSH_ENABLED=true` (default). `EXPO_ACCESS_TOKEN` is only needed if you turn on enhanced push
   security in your Expo account. The server needs outbound internet access to `exp.host`.
6. **Try it:** sign in on the phone and check that `pushTokens` appears on the user in MongoDB. Send a test from
   <https://expo.dev/notifications> using that token, then trigger a real one by calling the next token as a provider.

`mobile/eas.json` and the `expo-dev-client` dependency were added for the development build. They have not been built
or run. After `npm install`, run `npx expo install --fix` so every Expo package matches your SDK.

## Known limitations
- Push notifications need credentials and a development build before they can work (see below). Providers
  receive a push only for new appointments, not for every new token.
- Passwords use `bcryptjs` (pure JavaScript) rather than native `bcrypt`, to avoid native build problems.
- No email verification or admin role yet. Password reset needs a working email (SMTP) setup.
- The forgot-password endpoint gives the same answer for every email, but a request for a real account
  does slightly more work, so a very precise timing measurement could in theory tell them apart.
- Appointment slot times are entered in the provider phone's local time.
- Provider has one organisation per account.

## Manual test checklist (from the report's 30 test cases)
Mark each one after you run it.

- [ ] TC-01 Register with valid data; response has no password data
- [ ] TC-02 Register with an existing email is rejected
- [ ] TC-03 Wrong password fails
- [ ] TC-04 A customer token cannot call provider queue endpoints (403)
- [ ] TC-05 Provider profile without name, category or address is rejected
- [ ] TC-06 Latitude 95 or longitude 200 is rejected
- [ ] TC-07 Service cannot be published without an image
- [ ] TC-08 Upload a JPEG in the app; image appears on the service
- [ ] TC-09 Upload a non-image or an over-5 MB file; clear error shown
- [ ] TC-10 Image replacement failure keeps the old image (needs a forced DB error)
- [ ] TC-11 Location saved as GeoJSON `[longitude, latitude]` (check in MongoDB)
- [ ] TC-12 Nearby search returns only active providers with a location, inside the radius
- [ ] TC-13 Deny location permission; the map screen offers manual search and does not crash
- [ ] TC-14 Markers appear at the right places
- [ ] TC-15 Get directions opens Google Maps; test with Maps not installed
- [ ] TC-16 Token booking assigns a server number and starts as Waiting
- [ ] TC-17 Retried request and simultaneous requests give no duplicates
- [ ] TC-18 Call next moves exactly one token to Called
- [ ] TC-19 Completed to Waiting is rejected; customer cannot change provider statuses
- [ ] TC-20 Two customers booking the same slot: one wins, one gets a conflict
- [ ] TC-21 Socket connection with no or an invalid token is rejected
- [ ] TC-22 Customer screen updates live when the provider changes status
- [ ] TC-23 Provider A cannot change Provider B's services or queue
- [ ] TC-24 Customer A cannot read Customer B's token
- [ ] TC-25 Turn Wi-Fi off and on during a queue; screen refetches the current state
- [ ] TC-26 Malformed JSON or an invalid ID returns a safe error with no stack trace
- [ ] TC-27 Deactivated provider disappears from search and cannot take new bookings
- [ ] TC-28 Cancel own appointment inside the policy window; another user's is denied
- [ ] TC-29 Many rapid login or token requests get a 429 response
- [ ] TC-30 A service with no duration shows "Not available" instead of a wait time

### Password reset and push checklist (new)
- [ ] PR-01 With no SMTP set, request a code; it appears in the backend console and the app moves to the code screen
- [ ] PR-02 An unknown email shows the same screen and message, and nothing is sent
- [ ] PR-03 A wrong code is refused; after 5 wrong codes even the right one is refused
- [ ] PR-04 The right code and a valid new password work; the same code a second time is refused
- [ ] PR-05 A weak new password, or mismatched confirmation, is refused with a clear message
- [ ] PR-06 After a reset, a phone that was already signed in is sent back to sign-in on its next request
- [ ] PR-07 The resend button waits 60 seconds; a new code makes the old one stop working
- [ ] PR-08 With real SMTP, the email arrives and the code in it works
- [ ] PN-01 Sign in on a physical phone; the permission prompt appears and `pushTokens` is saved on the user
- [ ] PN-02 Deny permission: the app keeps working and shows no error
- [ ] PN-03 With the app in the background, "Call next customer" delivers a push to the customer's phone
- [ ] PN-04 Tapping that push opens the live queue screen for that token (also from a fully closed app)
- [ ] PN-05 With the app open, no banner appears and the screen still updates
- [ ] PN-06 Sign out, then sign in as someone else on the same phone: the first account no longer receives pushes
- [ ] PN-07 Uninstall the app, trigger a push: the dead token is removed from the user
- [ ] PN-08 A new appointment booking sends a push to the provider's phone
