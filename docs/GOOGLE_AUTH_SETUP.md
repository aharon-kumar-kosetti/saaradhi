# Google sign-in setup

Everything code-side is already in place. This file is the dashboard work only: Google Cloud
creates the OAuth clients, Supabase holds the client secret and verifies the result.

Two flows exist, and the app picks one at runtime:

| Where it runs | Flow | Needs |
| --- | --- | --- |
| Expo Go | Supabase-hosted Google consent in the system browser, returned to the app by deep link | Supabase provider + redirect URLs below |
| Development/production build | Native Google account picker, ID token exchanged for a session | The same, plus `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and an Android OAuth client |

No client secret is ever stored in the app; only the Supabase project knows it.

The return to the app is handled twice, so a slow or restarted phone never loses the sign-in: the
in-app browser hands the URL straight back while the app is alive, and `/auth/callback`
(`app/src/app/auth/callback.tsx`) exchanges the code when Android restarted the app in the
background. Both paths end on Home.

## 1. Google Cloud console

1. Open <https://console.cloud.google.com> and create (or pick) a project, e.g. `Saaradhi`.
2. **APIs & Services → OAuth consent screen**: user type *External*, app name `Saaradhi`, your
   support email, scopes `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
   While the app is in *Testing*, add your own Google account under **Test users**.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID → Web application.**
   - Name: `Saaradhi (Supabase)`
   - Authorized redirect URI — exactly the value shown on the Supabase Google provider page:
     `https://<project-ref>.supabase.co/auth/v1/callback`
   - Save the **Client ID** and **Client secret**; the secret goes to Supabase in step 2, nowhere else.
4. Only for the native flow on Android: **Create credentials → OAuth client ID → Android.**
   - Package name: `com.saaradhi.app` (from `app/app.json`)
   - SHA-1 of the key that signs the build. Debug key:

     ```bash
     keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey \
       -storepass android -keypass android
     ```

     On Windows the keystore is `%USERPROFILE%\.android\debug.keystore`. Add the release
     keystore's SHA-1 as well before shipping, or the release build fails sign-in.
5. Only for iOS builds: one more client of type **iOS**, bundle ID `com.saaradhi.app`. Its client
   ID is `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`; put the reversed form in `app/app.json` →
   `iosUrlScheme` (currently a placeholder).

## 2. Supabase dashboard

1. **Authentication → Providers → Google**: enable, paste the **Web** client ID and secret from
   step 1.3, save.
2. **Authentication → URL Configuration**: Site URL may stay as the project URL. Under
   **Redirect URLs** add both, exactly:

   ```
   saaradhi://auth/callback
   exp://**
   ```

   `exp://**` covers Expo Go on any LAN IP and port; the app builds its redirect with
   `Linking.createURL('auth/callback')`, so the path must stay `auth/callback`.
3. **SQL editor**: if `public.profiles` does not exist yet, paste `supabase/schema.sql` and run it.
   Sign-in works without it, but the one-profile-row-per-account write is skipped until it exists.
4. Phone OTP is unaffected by this: it keeps reporting `phone_provider_disabled` until an SMS
   provider is added under **Authentication → Providers → Phone**.

## 3. App environment

`app/.env` (git-ignored; never commit it):

```
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<publishable or anon key>

# Optional. Filled in => dev builds use the native picker. Empty => browser flow everywhere,
# which is what Expo Go uses anyway.
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<web client id>.apps.googleusercontent.com
```

Restart Metro with `npx expo start --lan --clear` after changing `.env`; Expo inlines
`EXPO_PUBLIC_*` at bundle time, so a plain reload keeps the old value.

## 4. Test

- **Expo Go**: Sign-in → *Continue with Google* → system browser → choose account → the app
  reopens by itself on Home. Settings then shows the account email.
- **Dev build**: `cd app && npx expo run:android` → *Continue with Google* → native account picker.
- Backend check: the account appears in **Authentication → Users**, and `public.profiles` has one
  row whose `id` equals that user's id.

## 5. Release build (production)

The code already takes the production path; what changes is configuration, because none of it is
inferred at runtime.

- **Return URL.** A release build returns to `saaradhi://auth/callback` (the scheme in `app.json`);
  `exp://**` is only ever used by Expo Go. Both must stay on the Supabase Redirect URLs list, so a
  build keeps working while you still test in Expo Go.
- **Native picker needs the client ID baked in at build time.** `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`
  is inlined by Expo, so it has to be present when the release bundle is built (set it in the EAS
  build profile or in `app/.env` before the build). Without it the release app still signs in, but
  through the browser flow rather than the native picker.
- **Android SHA-1 must be the release keystore's.** The debug keystore's fingerprint only covers
  debug builds. If Play App Signing is on, register both the upload key and the Play signing key
  fingerprints on the Android OAuth client.
- **iOS is not usable yet.** `app/app.json` still carries the placeholder
  `com.googleusercontent.apps.REPLACE_WITH_IOS_CLIENT_ID`; replace it with the reversed real iOS
  client ID and set `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` before an iOS build.
- **Backend must already exist.** Apply `supabase/schema.sql` before shipping: sign-in succeeds
  without it, but `public.profiles` writes fail with `PGRST205`.
- **PKCE.** On device, Hermes has no WebCrypto, so Supabase logs *"Code challenge method will
  default to use plain instead of sha256"* and uses `plain`. The exchange still requires the
  verifier stored on the device, so the flow is bound to this app; moving to `sha256` needs a
  crypto module and is a separate change.
- **Document uploads still point at localhost.** `app/app.json` → `extra.apiUrl` is
  `http://localhost:3000` and is only rewritten to the LAN host in Expo Go. A release build needs a
  real deployed API URL there before the upload features work on a phone.

## 6. When it fails

| What you see | Cause |
| --- | --- |
| `auth.googleFailed` right away | Provider not enabled/saved in Supabase, or wrong client secret (see Supabase Auth logs) |
| Google page: `redirect_uri_mismatch` | The Web client's Authorized redirect URI is missing or has a typo |
| Browser returns to the app but no session appears | `saaradhi://auth/callback` / `exp://**` not in Supabase Redirect URLs |
| Tab ends on `{"error":"requested path is invalid"}` | Supabase rejected `redirect_to` and fell back to **Site URL**, which is set to the project URL (its root only serves that 404). Add `exp://**` to Redirect URLs |
| Google button spins forever, nothing in Metro | The browser session never handed control back, usually the fallback above: Supabase sent the tab to the Site URL, so no deep link is ever fired. Close the tab and check Redirect URLs |
| Works in a dev build, fails in Expo Go | Redirect list missing `exp://**`, or the phone is on a different LAN than Metro |
| `auth.googleNeedsBuild` | Running the web build (unsupported), or a build with the native module but no client ID |
| Sign-in succeeds, no profile row | `supabase/schema.sql` not applied, or RLS blocked the insert |
