# Save You Well Hardware Owner Dashboard

An Android-first, installable PWA shell for the shop owner. This is the read-only remote dashboard; it does not replace the cashier POS.

## Current status

- Mobile-first dashboard overview and installable PWA manifest are in place.
- The dashboard is hidden behind the owner sign-in screen; credential fields unlock only after a secure HTTPS owner API is configured.
- The service worker caches only the app shell. It does not cache API responses or sales data. It loads the newest files first and uses the saved copy when offline or on a very slow connection, so new uploads reach installed phones on their own.
- Live figures are intentionally blank until the shop has a secure online POS service.
- After sign-in, the dashboard refreshes hourly while open, and when the app returns online or to the foreground.
- Android Studio, npm and a deployed API are not currently configured in this workspace, so this is not yet a signed APK or a live-connected application.

## Install on Android

1. Open https://android-app-pos-online-sync.netlify.app in Chrome on the phone.
2. Tap **Install app on this phone**. If Chrome shows no prompt, open the Chrome menu and tap **Install app** or **Add to Home screen**.
3. Open **Shop Owner** from the home screen and sign in.

The version number is shown in the app menu. Change it in `index.html` when you release a new version.

## Local preview

Serve this folder over localhost or HTTPS and open it in Chrome. Android installation as a PWA requires the app to be served from HTTPS (localhost is suitable for development). Set `OWNER_API_BASE_URL` in `config.js` only after the owner API has been deployed.

## Recommended hosting

- **Cloudflare Pages** for the static PWA files.
- **Supabase** for PostgreSQL storage, owner authentication, and the secure POS sync/dashboard API.
- Start on Supabase Free while prototyping. Do not rely on Free for live shop records: low-activity projects can pause after a week, and automatic backups are not included. Supabase currently lists Pro from $25/month, with daily backups retained for 7 days; confirm the current plan details before launch.

The Android app can first be installed from the hosted PWA in Chrome. A signed native APK can be added later if Play Store distribution or native Android functions become necessary. No custom domain is required for the first prototype; it can be connected later.

## Owner API contract

The app checks `GET {OWNER_API_BASE_URL}/v1/auth/session`, signs in with `POST /v1/auth/login` (JSON username/password), and signs out with `POST /v1/auth/logout`. The server should issue a secure, HttpOnly, same-site session cookie. After sign-in, the app requests `GET {OWNER_API_BASE_URL}/v1/owner/dashboard` using that authenticated session. The server should return a response shaped like:

```json
{
  "currency": "USD",
  "lastSyncedAt": "2026-11-19T10:30:00Z",
  "summary": {
    "salesToday": 0,
    "transactionsToday": 0,
    "averageSale": 0,
    "itemsSold": 0
  },
  "recentSales": []
}
```

The API still needs to be built. For the owner to use the same username and password as the POS, both clients must authenticate against one central account service. The current POS profile and password hash are stored only in local IndexedDB; do not upload or reuse that hash as a cloud password. The owner account must be securely enrolled in the central service, then the POS login must be connected to that same identity while retaining an offline unlock for already-authorized tills. The server must enforce read-only owner access, validate and deduplicate POS sync events, and serve owner data only over HTTPS. Prefer serving the dashboard and API from the same site so session cookies can use `Secure`, `HttpOnly`, and `SameSite` protections. A `401` response is treated as a sign-in-required state.

## Next implementation stages

1. Build the authenticated backend and durable database.
2. Connect POS sync to the backend, including offline retry and idempotent writes.
3. Connect both POS and owner app to the shared identity provider, then wire overview, sales list, reports and activity screens to authenticated API endpoints.
4. Configure Android tooling and package/sign the app if a Play Store or APK distribution is needed.
