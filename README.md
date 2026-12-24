# Save You Well Hardware Owner Dashboard

An Android-first, installable PWA shell for the shop owner. This is the read-only remote dashboard; it does not replace the cashier POS.

## Current status

- Mobile-first, installable dashboard in blue, black and white.
- Sign-in uses the owner's email and password through Supabase Auth.
- Figures come from the Supabase `owner_dashboard` function. They refresh every minute while open, and when the app returns online or to the foreground.
- The service worker caches only the app shell, not sales data.
- Only the Overview screen is built so far.

## Install on Android

1. Open https://android-app-pos-online-sync.netlify.app in Chrome on the phone.
2. Tap **Install app on this phone**. If Chrome shows no prompt, open the Chrome menu and tap **Install app** or **Add to Home screen**.
3. Open **Shop Owner** from the home screen and sign in.

The version number is shown in the app menu. Change it in `index.html` when you release a new version.

## Local preview

Serve this folder over localhost or HTTPS and open it in Chrome. Android installation as a PWA requires the app to be served from HTTPS (localhost is suitable for development). Set `OWNER_API_BASE_URL` in `config.js` only after the owner API has been deployed.

## Connection settings

`config.js` holds the Supabase project URL and publishable key. Never put the secret key or device key there.

The POS saves sales offline and sends them to the Supabase `swift-responder` function when it is online. That function and the database SQL are not stored in this repository.
