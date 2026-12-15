## ADDED Requirements

### Requirement: A handoff fragment is consumed during startup

When `initClient` runs with `acceptHandoff: true` in its auth config and the page's fragment carries the handoff marker, the SDK SHALL settle the handoff before `initDeferred` resolves and before provider-callback handling, so that when `connect()` resolves the tab is signed in with the handed-over sign-in or the handoff has been discarded. Keys SHALL be matched literally, raw and undecoded; values SHALL be read with `URLSearchParams` decoding semantics; once the marker is present, a handoff that repeats any of its keys, the marker included, SHALL be `malformed` (the sender sets the whole fragment, so a repeat was put there by someone else); the marker is present exactly when the first raw `rixl_handoff` part's decoded value is `1` (so `rixl_handoff=%31` is a marker, and `rixl_handoff=0&rixl_handoff=1` is not). Before classifying, the SDK SHALL adopt the stored sign-in, so a sign-in another tab wrote after this one loaded is seen. Without `acceptHandoff: true` (the default), the SDK SHALL neither read nor strip the fragment. The SDK SHALL export a reactive `handoff` atom whose value is `{result, reason?, status?, signedIn, passkeyCredentialId?}`. Its `result` SHALL be `"pending"` until startup settles it, and SHALL be settled before `connect()` resolves, also when a startup step throws: `"none"` without a handoff or without `acceptHandoff`; `"stored"` when the gateway's pair was stored; `"same-sign-in"` when the handoff's sign-in was already the browser's (a replay, or a second tab behind the first); `"other-user"` for another user's handoff; `"failed"` otherwise, with a `reason`: `"malformed"`, `"refused"` (a 4xx other than 429, with its `status`), `"rate-limited"`, `"server-error"` (with its `status`), `"network"`, `"timeout"`, `"other-sign-in"`, `"limited"`, `"context-changed"`, `"store-failed"` or `"internal"`. When the browser's sign-in later ends or changes in the same page, the atom SHALL be reset to `{result: "none", signedIn: false}`; when it already changed between the store and the outcome settling, a `stored` outcome SHALL settle as `none`. A held sign-in that another tab's refresh found dead while the request was out SHALL NOT count as a change of context. `connect()` without `auth` SHALL leave the atom `pending`. A later `initClient` in the same page whose URL carries no new handoff, or a malformed one, SHALL keep an earlier pending or stored handoff and wait for it; when it carries a new handoff, that handoff's outcome SHALL win over an earlier one still being verified.

#### Scenario: No handoff

- **WHEN** the page loads without the marker, including `rixl_handoff=0&rixl_handoff=1`, where the first occurrence wins
- **THEN** startup behaves exactly as before, no request is made for a handoff and the fragment is left untouched

#### Scenario: Not opted in

- **WHEN** a consumer without `acceptHandoff: true`, such as `auth.rixl.com`, loads a URL carrying a valid handoff
- **THEN** no request is made, nothing is stored, the fragment is left as it is, and the handoff's result is `"none"`

#### Scenario: A sign-in another tab stored is seen

- **WHEN** another tab stored a sign-in after this tab loaded, and this tab then loads a handoff
- **THEN** the handoff is classified against that sign-in

### Requirement: Only the gateway's answer is stored

To settle a handoff it verifies (a tab that holds no sign-in, or the held user's other sign-in), the SDK SHALL present `rixl_rt` to the gateway once, naming `rixl_at`'s org, in the refresh queue and cross-tab lock of the handoff's sign-in marker, after the client is configured and before provider-callback handling, and SHALL await the answer. One 10-second deadline, started before the queue, SHALL bound the queue wait, the lock wait and the request; when it passes, the request SHALL be aborted and the outcome is `timeout`. A lock wait that times out SHALL never run unlocked. After a network error or a 5xx, the SDK SHALL present the same token once more if the deadline allows; a 429 and any refusal SHALL be final. It SHALL first adopt the stored sign-in inside that queue and send nothing if the handoff's sign-in is already the browser's. It SHALL store the response, as an interactive sign-in is stored (sign-in marker and personal org from the response's access token, the tab bound to it, then the pair), only when the response's access token names the same `id` and the same `sign_in_id` as `rixl_at`, compared separately, and the sign-in context captured at classification (this tab's sign-in generation, the browser's sign-in marker and the browser's limited token) is still current. After storing, the SDK SHALL read the marker back from the cookies and, when it didn't land, end the sign-in it just stored, so the tab is back on whatever the cookies still hold, and report `store-failed`. A success response without a complete pair SHALL be reported as `server-error` without a `status`. `lastActiveOrgId` SHALL be set from the response's `last_active_org_id` when present. Nothing from the fragment itself SHALL ever be stored. In every other outcome (a response for another sign-in, any refusal, a network failure or timeout, a 429 or 5xx, a limited `requires_action` response, the context changed) the SDK SHALL store nothing, SHALL NOT retry with another token, SHALL NOT delay a refusal, SHALL NOT enter a limited state or call the logout endpoint, and SHALL NOT change or clear anything the tab held. A failure of the handoff SHALL NOT make startup reject; the closing token resolution may still reject `connect()` as it does without a handoff.

#### Scenario: Signed in before startup finishes

- **WHEN** a tab holding no sign-in loads `https://dash.rixl.com/videos?x=1#rixl_handoff=1&rixl_at=<A>&rixl_rt=<R>&rixl_exp=900` and the gateway answers `<R>` with a pair for `<A>`'s sign-in
- **THEN** when `connect()` resolves, `isLogged` is true, the held pair is the gateway's (not `<A>` and `<R>`), the sign-in marker is `<A>`'s `id` and `sign_in_id` joined by `:`, the tab's org is the response's `org_id`, and exactly one request presented `<R>`

#### Scenario: An access token that has already expired

- **WHEN** the handoff carries `rixl_exp=0`
- **THEN** it is verified and stored the same way

#### Scenario: A tab in a limited state

- **WHEN** a tab holding only a limited `requires_action` token loads a handoff that verifies
- **THEN** the gateway's pair is stored and the limited state ends

#### Scenario: Encoded values

- **WHEN** the fragment carries `rixl_rt=a%2Bb%2Fc%3D`
- **THEN** the request presents `a+b/c=`

#### Scenario: A forged access token

- **WHEN** `rixl_at` names a sign-in other than the one `rixl_rt` belongs to, so the response names another sign-in
- **THEN** nothing is stored, the tab holds what it held before, and no signals are recorded

#### Scenario: A forged org

- **WHEN** `rixl_at` names an org the token's user isn't in and the gateway refuses the request
- **THEN** nothing is stored and nothing the tab held changes

#### Scenario: The gateway can't be reached

- **WHEN** the request fails on the network, or gets a 429 or 5xx
- **THEN** nothing is stored, `connect()` resolves with the tab as it was, and the handoff is `failed` with reason `network`, `rate-limited` or `server-error`

#### Scenario: A blip is retried

- **WHEN** the first request fails on the network or with a 5xx and the second, inside the deadline, gets a pair for `<A>`'s sign-in
- **THEN** the pair is stored and the handoff is `stored`

#### Scenario: The cookies can't be written

- **WHEN** the gateway's pair verifies but the marker can't be read back from the cookies
- **THEN** the handoff is `failed` with reason `store-failed` and the tab holds the sign-in the cookies hold, if any

#### Scenario: connect() runs twice

- **WHEN** a page calls `connect()` twice while a handoff is being verified, or again after it was stored
- **THEN** one request is made, both calls wait for it, and the outcome is kept

#### Scenario: The gateway hangs

- **WHEN** the request has not answered 10 seconds after the handoff was queued
- **THEN** it is aborted, nothing is stored, `connect()` resolves, and the handoff is `failed` with reason `timeout`

#### Scenario: Another tab holds the lock

- **WHEN** another tab holds the sign-in's lock for the whole deadline
- **THEN** no request is made, nothing is stored and the handoff is `failed` with reason `timeout`

#### Scenario: A provider sign-in in the same load

- **WHEN** the URL also carries a provider response
- **THEN** the handoff is settled first and the provider sign-in completes afterwards as the later sign-in

#### Scenario: Two tabs open the same link

- **WHEN** two tabs holding no sign-in consume the same handoff
- **THEN** one presents `rixl_rt`, stores the pair and reports `stored`; the other, queued behind the same sign-in's lock, finds that sign-in already the browser's, sends nothing and reports `same-sign-in`

#### Scenario: Startup waits only for this request

- **WHEN** a handoff load's tab held no sign-in
- **THEN** `connect()` resolves after the verification answers, and startup's closing token resolution sends no second refresh for the fresh pair

### Requirement: The `rixl_*` keys are stripped before anything else in `initClient` runs

When the marker is present, before any token work and before provider-callback handling, the SDK SHALL remove every part of the fragment whose raw key is `rixl_handoff`, `rixl_at`, `rixl_rt`, `rixl_exp`, `rixl_signin` or `rixl_passkey`, using `history.replaceState(history.state, "", …)` so application and router history state survives, and leaving all other fragment content byte-identical — including empty parts, which are rejoined as they were (`#a=1&&rixl_handoff=1&&b=2` becomes `#a=1&&&b=2`); when nothing but empty parts remains, the `#` itself is dropped. A part's key is the text before its first `=`, or the whole part when it has none. The strip SHALL run even when the handoff is malformed or refused. When the marker is absent, the SDK SHALL NOT rewrite the fragment at all.

#### Scenario: Other fragment content kept

- **WHEN** the page loads with `#section=profile&rixl_handoff=1&rixl_at=<A>&rixl_rt=<R>&rixl_exp=900`
- **THEN** after startup the address bar reads `#section=profile` and no `rixl_*` key remains

#### Scenario: Provider fragment content kept

- **WHEN** the fragment also carries a provider response (for example `id_token=…&state=…`)
- **THEN** only the `rixl_*` keys are removed; the provider response is left for the normal callback handling

#### Scenario: Malformed handoff still cleaned

- **WHEN** the fragment carries `rixl_handoff=1` with a missing `rixl_rt`
- **THEN** the `rixl_*` keys are removed, no request is made, nothing is stored and the handoff is `failed` with reason `malformed`

#### Scenario: Percent-encoded keys are not ours

- **WHEN** the fragment carries `rixl%5Fat` instead of `rixl_at`
- **THEN** that part is left untouched and is not read as a handoff key

### Requirement: A malformed handoff is ignored

A handoff SHALL be verified only when the marker is present, `rixl_at` and `rixl_rt` are non-empty, and `rixl_at` decodes as a JWT whose `id`, `sign_in_id` and `org_id` claims are non-empty strings (a number is not a string). A part without `=` SHALL have the whole part as its key and an empty value. `rixl_signin` SHALL count only when its value is exactly `1`, and an empty `rixl_passkey` SHALL count as absent. Parsing SHALL tolerate malformed percent-encoding without throwing: under `URLSearchParams` semantics a sequence like `%ZZ` is literal text, so such a value is accepted or rejected on its other merits. `rixl_exp` SHALL be stripped but neither read nor validated. Otherwise the SDK SHALL send nothing and store nothing; the keys are still stripped.

#### Scenario: Missing refresh token

- **WHEN** the fragment is `#rixl_handoff=1&rixl_at=<A>&rixl_rt=&rixl_exp=900` or has no `rixl_rt` at all
- **THEN** no request is made and nothing is stored

#### Scenario: An access token the SDK couldn't refresh

- **WHEN** `rixl_at` does not decode as a JWT, or its `id`, `sign_in_id` or `org_id` is missing, empty or not a string
- **THEN** no request is made and nothing is stored

#### Scenario: Any expiry

- **WHEN** `rixl_exp` is missing, empty, `1e3` or greater than 86400, and the rest is valid
- **THEN** the handoff is verified as usual

#### Scenario: A key without a value

- **WHEN** the fragment is `#rixl_handoff=1&rixl_at=<A>&rixl_rt&rixl_exp=900`
- **THEN** `rixl_rt` is stripped, counts as empty, and no request is made

#### Scenario: Crafted percent-encoding

- **WHEN** the fragment values contain malformed percent sequences such as `%ZZ`
- **THEN** startup does not throw, and the handoff is accepted or rejected on its other merits

### Requirement: A handoff never replaces a held sign-in without the gateway's word

A tab holds a sign-in when, after adopting the stored sign-in, it has both a refresh token and a sign-in marker; the held user is the part of the marker before its last `:`. A refresh token without a marker, and a limited `requires_action` state, SHALL count as no sign-in. When the tab holds a sign-in, the SDK SHALL compare the handoff's sign-in (from `rixl_at`'s `id` and `sign_in_id`) with the held one: the same sign-in SHALL be left alone, with no request and no signals; another user's handoff SHALL be discarded with no request, the unsigned claims only ever deciding to discard; the held user's other sign-in SHALL be verified by the previous requirement and, when it verifies, stored as the new sign-in, replacing the held one, before the held sign-in is refreshed in this load.

#### Scenario: Another user

- **WHEN** the tab holds a sign-in of user `u1` and `rixl_at` names `u2`
- **THEN** no request is made, `u1`'s sign-in is unchanged, no signals are recorded, the fragment is cleaned and the handoff's result is `"other-user"`

#### Scenario: A forged token naming the held user

- **WHEN** the tab holds `u1`'s sign-in, `rixl_at` is forged to name `u1` with a new sign-in ID, and the gateway's answer for `rixl_rt` is a pair for `u2`
- **THEN** nothing is stored, `u1`'s sign-in is unchanged, and no signals are recorded

#### Scenario: A new sign-in of the held user

- **WHEN** the tab holds `u1:s1`, the handoff carries `u1:s2`, and the gateway answers with a pair for `u1:s2`
- **THEN** when `connect()` resolves the browser's sign-in is `u1:s2` with the gateway's pair, on its personal org, and the signals are recorded

#### Scenario: The held sign-in was dead

- **WHEN** the tab holds `u1:s1`, which the gateway would refuse, and a handoff for `u1:s2` verifies
- **THEN** `u1:s2` is stored before any refresh of `u1:s1` is attempted, and the user is signed in

#### Scenario: A limited answer on a signed-in tab

- **WHEN** the tab holds `u1:s1` and the verification of a `u1` handoff gets a limited `requires_action` response
- **THEN** `u1:s1` is kept, no logout is requested and no limited state is set

#### Scenario: A sign-out or another sign-in meanwhile

- **WHEN** another tab signs out or signs in while the verification request is out
- **THEN** nothing is stored and no signals are recorded

#### Scenario: Verification fails

- **WHEN** the verification fails on the network or is refused
- **THEN** the held sign-in is unchanged, not cleared, and startup continues with it

#### Scenario: A replay of the held sign-in's link

- **WHEN** the handoff names the held sign-in, as when the same link is opened again
- **THEN** no request is made for the handoff, nothing is stored and no signals are recorded

### Requirement: `takeSession` reads and clears the sign-in in one step

The SDK SHALL export `takeSession()`, which awaits startup, obtains a valid access token through `getToken()` (joining any refresh in flight in this tab), and then, under the held sign-in's cross-tab lock, adopts the stored sign-in, reads the access token, the refresh token and the access token's remaining whole seconds, and ends the browser's sign-in locally. It SHALL resolve `{accessToken, refreshToken, expiresIn}`, or `null` when no sign-in is held or the tab is in a limited `requires_action` state. When `getToken()` rejects, `takeSession` SHALL reject with its error. It SHALL reject with a `TakeSessionError` whose `reason` names the case, clearing nothing: `"left-org"` when the tab has left its org after `getToken()`; `"sign-in-changed"` when `getToken()` returned no token for any other reason, or the held sign-in differs from the one `getToken()` served, before or inside the lock — except that it SHALL resolve `null` when, inside the lock, no sign-in is held any more (another call already handed it over); `"lock-timeout"` when `navigator.locks` exists and the lock wait passes 10 seconds; `"token-expired"` when no unexpired access token is held after the adopt inside the lock; and `"not-personal-org"` when the access token is not for the sign-in's personal org. Where `navigator.locks` doesn't exist it SHALL run unlocked. The resolved shape SHALL be exported as `TakenSession` and the reasons as `TakeSessionReason`. It SHALL NOT call the logout endpoint and SHALL NOT announce a logout to other tabs.

#### Scenario: Read and clear

- **WHEN** `takeSession()` runs while a sign-in is held
- **THEN** it resolves the held tokens, afterwards no sign-in or token is stored, and no request reaches the logout endpoint

#### Scenario: A reloaded auth tab

- **WHEN** `takeSession()` runs in a tab that holds the sign-in only in cookies, with no access token in memory
- **THEN** it refreshes once to get an access token, and resolves that access token and the rotated refresh token

#### Scenario: A refresh in flight in this tab

- **WHEN** `takeSession()` is called while a `getToken()` refresh is in progress
- **THEN** it waits for that refresh and resolves the tokens it stored, never the pair before it

#### Scenario: A refresh in flight in another tab

- **WHEN** another tab holds the sign-in's lock mid-refresh
- **THEN** `takeSession` reads only after that refresh's tokens are stored

#### Scenario: The lock can't be had

- **WHEN** a refresh in another tab holds the lock past the wait
- **THEN** `takeSession` rejects with reason `lock-timeout` after 10 seconds and nothing is cleared

#### Scenario: Other tabs on the same origin

- **WHEN** another tab on `auth.rixl.com` asks for a token after `takeSession` cleared the sign-in
- **THEN** it finds the sign-in gone and refreshes nothing

#### Scenario: A refused refresh

- **WHEN** `takeSession()` runs in a reloaded tab whose refresh token the gateway refuses
- **THEN** it rejects with the refusal, the tab is signed out as any refused refresh signs it out, and a second call resolves `null`

#### Scenario: The access token expired during the wait

- **WHEN** another tab's refresh lands while `takeSession` waits for the lock and this tab's access token expires meanwhile
- **THEN** it rejects with reason `token-expired`, nothing is cleared, and a second call reads the newer tokens

#### Scenario: Nothing announced

- **WHEN** `takeSession()` ends the sign-in
- **THEN** no logout is announced to other tabs

#### Scenario: Waits for startup

- **WHEN** `takeSession()` is called before `connect()` has resolved
- **THEN** it reads nothing until startup has settled

#### Scenario: No sign-in

- **WHEN** `takeSession()` runs signed out
- **THEN** it resolves `null`

### Requirement: The sign-in signals are recorded with the verified pair

The `handoff` atom's `signedIn` SHALL become true when the fragment carried `rixl_signin=1`, and its `passkeyCredentialId` SHALL hold the `rixl_passkey` value when present, only in the same step that stores the gateway's pair. Both SHALL be settled before `connect()` resolves and SHALL NOT persist beyond the page load.

#### Scenario: Fresh sign-in

- **WHEN** a handoff carrying `&rixl_signin=1&rixl_passkey=cred-1` verifies and is stored
- **THEN** when `connect()` resolves, the handoff is `{result: "stored", signedIn: true, passkeyCredentialId: "cred-1"}`

#### Scenario: Nothing stored

- **WHEN** the handoff is discarded, replays the held sign-in, or fails verification
- **THEN** `signedIn` is false and `passkeyCredentialId` is undefined

#### Scenario: No sign-in keys

- **WHEN** a verified handoff carried neither key
- **THEN** `signedIn` is false and `passkeyCredentialId` is undefined

#### Scenario: A logout afterwards

- **WHEN** the user logs out in the same page after a stored handoff
- **THEN** the handoff is reset to `{result: "none", signedIn: false}`

#### Scenario: A reload

- **WHEN** the page reloads after a stored handoff
- **THEN** the handoff's result is `"none"`

### Requirement: The handoff machinery adds no window dependency

Outside a browser (`window` or `history` unavailable) the handoff machinery SHALL do nothing: no read, no strip, no session applied. A failure inside the machinery itself — a throwing `history.replaceState` in a sandboxed frame, a defect in the new parsing — SHALL NOT abort startup: consumption fails closed: nothing is stored, no request is made, the fragment may then stay as it was, the handoff is `failed` with reason `internal`, and startup continues, because a handoff cleanup must never take the whole application down. (Startup as a whole is otherwise unchanged without `window`; provider configuration already requires a browser today, independently of this change.)

#### Scenario: SSR or build-time evaluation

- **WHEN** `initClient` runs without `window`
- **THEN** the handoff machinery applies nothing and throws nothing
