## Why

Sign-in is moving out of the dashboard into a separate app at `auth.rixl.com` (`rixlhq/auth`, change `add-auth-app`). The SDK keeps its tokens in cookies with no `domain`, so only the exact host that set them can read them — a session created on `auth.rixl.com` is invisible on `dash.rixl.com`. For Phase A the auth app hands the session back in the URL fragment: `target#rixl_handoff=1&rixl_at=…&rixl_rt=…&rixl_exp=…` plus optional `rixl_signin` and `rixl_passkey` keys.

Today nothing on the target side reads that fragment, and nothing on `auth.rixl.com` can produce it: `getToken()` exposes only the access token, and there is no way to read and end the stored sign-in in one step. The SDK is the one place both sides can share: every app already runs `connect()` before its guards read `isLogged`, so consuming the handoff inside startup reaches every app that turns it on with one config flag (`acceptHandoff`), and no app reimplements the parsing.

## What Changes

- **Consume the handoff in startup, when asked.** For consumers that set `acceptHandoff: true` (the dashboard; never `auth.rixl.com`, the sender), inside `initClient`, before provider-callback handling and before `initDeferred` resolves: read `location.hash`, and when it carries `rixl_handoff=1`, validate it and settle it, so that when `connect()` resolves the tab is signed in with the handed-over sign-in or the handoff has been discarded.
- **Strip the `rixl_*` keys first.** Remove the six `rixl_*` keys from the fragment with `history.replaceState`, keeping all other fragment content byte-identical. Otherwise the tokens sit in the address bar, and in whatever reads `location.href` next. Consumers call `connect()` before their router and telemetry start.
- **Validate.** Keys match literally; `rixl_exp` is stripped and ignored; `rixl_at` must decode with non-empty string `id`, `sign_in_id` and `org_id`; malformed percent-encoding never throws. A malformed handoff is ignored, and still stripped.
- **Store only the gateway's answer.** Present `rixl_rt` to the gateway once, in startup, and store the backend-signed pair it returns, as an interactive sign-in is stored, only when it names the sign-in `rixl_at` claims. Nothing from the fragment itself is ever stored, so a forged access token can't set the shown identity or the held sign-in. Presenting `rixl_rt` also spends it, so the copy browser history keeps dies at once.
- **Never replace a held sign-in on the fragment's word.** On a tab that holds a sign-in: a replay of that sign-in is left alone; another user's handoff is discarded with no request; a new sign-in of the held user is verified and, if the gateway confirms it, replaces the held one before the app starts, whether the held one was live or dead.
- **Export `takeSession()`** for the auth app: get a valid access token, then under the sign-in's lock read the tokens and end the browser's sign-in, without calling logout, so the server never revokes what is being handed over. Marked `@experimental` and the one owner-approved exception to the never-return-a-token rule. `null` when there is no sign-in; it rejects with a typed `TakeSessionError` (or the refresh's own error), clearing nothing, when the read can't be done safely, and may be called again.
- **Bound and retry the verification.** One 10-second deadline covers the queue, the lock and the request; a network error or 5xx is retried once inside it.
- **Report the outcome in one atom.** `handoff`: `{result, reason?, status?, signedIn, passkeyCredentialId?}`, settled before `connect()` resolves, so the dashboard can tell a failed or discarded handoff from none, say why, and report it. `signedIn` (`rixl_signin=1`) and the `rixl_passkey` credential ID are set only with the gateway's stored pair, so unauthenticated fragment claims can't open the passkey prompt.

## Non-goals

- The auth app itself (`rixlhq/auth`), the dashboard's switch to external login (stage 8), and Zipsy's migration to `@rixl/sdk` — separate changes.
- Phase B/C: the one-time code exchange, the server-side redirect list and SSO. The fragment handoff is deliberately temporary.
- Binding the handoff to the tab that asked (`state`) — declined by the owner until Phase C (auth design D19). Signed-out victims of a forged handoff remain unprotected in Phase A; signed-in victims are protected by the verification above.
- `redirectToLogin` / `loginRedirectUrl` — verified dead code today (never called, never exported); adding `redirect_url` to it was dropped after review (design S-D9). Whether to wire, export or delete it is a follow-up for the owner.
- Cookie flags (`Secure`) and other SDK hardening unrelated to the handoff.
- Redaction of the tokens in the target app's own telemetry (Sentry strips `?`/`#` already; confirmed at stage 8), and logout semantics — `logout()` is unchanged.

## Impact

- **New code**: `src/auth/handoff-fragment.ts` (parse, strip, validate), `src/auth/handoff.ts` (classify, verify, the `handoff` atom), `src/auth/take-session.ts`; tests and the `fake-gateway.ts` helper under `src/__tests__/`.
- **Modified code**: `src/auth/init.ts` (strip first, verify and store before the provider callback), `src/auth/refresh-lock.ts` (a lock wait that fails instead of running unlocked, with an abort signal), `src/auth/api/refresh-tokens.ts` (an optional abort signal), `src/auth/constants.ts`, `src/connect.ts` (the `acceptHandoff` option), `src/auth/index.ts` and `src/index.ts` (exports).
- **API surface consumed**: `auth.v1` refresh — one call per handoff load (the verification), awaited before `connect()` resolves and replacing the refresh such a load would otherwise make; none for a replay of the held sign-in or another user's handoff.
- **Breaking change**: none; all additions. Minor release via Release Please.
- **Consumers**: `rixlhq/auth` section 3 (`add-auth-app`) depends on `takeSession`; `rixlhq/dashboard` stage 8 sets `acceptHandoff` and reads `handoff`, and ships before the auth app starts handing over. Consumers without `auth` config (the anonymous embed) are untouched.
