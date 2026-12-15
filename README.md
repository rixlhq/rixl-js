# @rixl/sdk

Official TypeScript / JavaScript SDK for the [Rixl](https://rixl.com) REST API.

Published on npm as [`@rixl/sdk`](https://www.npmjs.com/package/@rixl/sdk).

[![npm](https://img.shields.io/npm/v/@rixl/sdk.svg)](https://www.npmjs.com/package/@rixl/sdk)

## Install

| **Tool**  | **Command**        |
| --------- | ------------------ |
| npm       | `npm i @rixl/sdk`  |
| pnpm      | `pnpm i @rixl/sdk` |
| bun       | `bun i @rixl/sdk`  |
| vite plus | `vp i @rixl/sdk`   |

Requires Node.js 24+. ESM only.

## Quick Start

```ts
import {client, connect, imagesV1ImageServiceListImages} from "@rixl/sdk";

await connect({baseUrl: "https://api.rixl.com"});
client.setConfig({headers: {"X-API-Key": process.env.RIXL_API_KEY!}});

const {data, error} = await imagesV1ImageServiceListImages({
  path: {project_id: process.env.RIXL_PROJECT_ID!},
  query: {"pagination.limit": 10},
});

if (error) {
  console.error("Failed to list images:", error);
} else {
  console.log(data?.images?.map((image) => image.id));
}
```

`connect()` configures every generated request function, so calls don't take a `client` argument. Send server-side API keys in the `X-API-Key` header as shown. Don't use `connect({apiKey})`: the gateway rejects the token it exchanges the key for. Pass `token` to `connect()` to use a bearer token you already hold. Most project-scoped operations need a `project_id`; copy it from the dashboard into `RIXL_PROJECT_ID`.

## Feed API

Fetch a feed and read posts:

```ts
import {connect, postsV1PostServiceListPosts3} from "@rixl/sdk";

// Public feeds need no API key.
await connect({baseUrl: "https://api.rixl.com"});

const {data, error} = await postsV1PostServiceListPosts3({
  path: {feed_id: "FD4y3QB38S"},
});

if (error) {
  console.error("Failed to list posts:", error);
}

for (const post of data?.posts ?? []) {
  console.log(post.id, post.creator_id);
}
```

## Image API

List images and fetch one by ID:

```ts
import {client, connect, imagesV1ImageServiceGetImage, imagesV1ImageServiceListImages} from "@rixl/sdk";

await connect({baseUrl: "https://api.rixl.com"});
client.setConfig({headers: {"X-API-Key": process.env.RIXL_API_KEY!}});

const list = await imagesV1ImageServiceListImages({
  path: {project_id: process.env.RIXL_PROJECT_ID!},
  query: {"pagination.limit": 25},
});

const image = await imagesV1ImageServiceGetImage({
  path: {image_id: "PS5IMKoFLm"},
});

console.log(list.data?.images?.length, image.data?.image?.id);
```

Initialize an upload and PUT the bytes to storage:

```ts
import {client, connect, imagesV1ImageServiceCreateImageUpload} from "@rixl/sdk";

await connect({baseUrl: "https://api.rixl.com"});
client.setConfig({headers: {"X-API-Key": process.env.RIXL_API_KEY!}});

const init = await imagesV1ImageServiceCreateImageUpload({
  path: {project_id: process.env.RIXL_PROJECT_ID!},
  body: {name: "photo.jpg"},
});

await fetch(init.data?.upload_url!, {
  method: "PUT",
  body: imageBytes,
  headers: {"Content-Type": "image/jpeg"},
});

console.log(`Image ${init.data?.image_id} uploaded.`);
```

## Video API

List videos and fetch one by ID:

```ts
import {client, connect, videosV1VideoServiceGetVideo, videosV1VideoServiceListVideos} from "@rixl/sdk";

await connect({baseUrl: "https://api.rixl.com"});
client.setConfig({headers: {"X-API-Key": process.env.RIXL_API_KEY!}});

const page = await videosV1VideoServiceListVideos({
  path: {project_id: process.env.RIXL_PROJECT_ID!},
  query: {"pagination.limit": 25},
});

const video = await videosV1VideoServiceGetVideo({
  path: {video_id: "VI9VXQxWXQ"},
});

console.log(page.data?.videos?.length, video.data?.video?.id, video.data?.video?.duration);
```

To walk every page, advance `pagination.offset` until `offset + videos.length >= total`; see [examples/10-pagination.ts](examples/10-pagination.ts).

Video uploads request presigned URLs for both the video and its poster:

```ts
import {client, connect, videosV1VideoServiceCreateVideoUpload} from "@rixl/sdk";

await connect({baseUrl: "https://api.rixl.com"});
client.setConfig({headers: {"X-API-Key": process.env.RIXL_API_KEY!}});

const init = await videosV1VideoServiceCreateVideoUpload({
  path: {project_id: process.env.RIXL_PROJECT_ID!},
  body: {
    name: "clip.mp4",
    video_quality: "VIDEO_QUALITY_PRO",
  },
});

await Promise.all([
  fetch(init.data?.video_upload_url!, {
    method: "PUT",
    body: videoBytes,
    headers: {"Content-Type": "video/mp4"},
  }),
  fetch(init.data?.poster_upload_url!, {
    method: "PUT",
    body: posterBytes,
    headers: {"Content-Type": "image/jpeg"},
  }),
]);

console.log(`Video ${init.data?.video_id} uploaded.`);
```

More runnable scripts live in [examples/](examples/README.md).

## Organizations

In a browser app, an access token is for exactly one organization. An org ID is never a user ID.

```ts
import {ApiError, OrgAccessError, connect, orgContext, resolvePermissions, selectOrganization} from "@rixl/sdk";

// Run once at startup, before wiring up the organization picker.
try {
  await connect({baseUrl: "https://api.rixl.com", auth: {}});
} catch (error) {
  if (error instanceof ApiError && error.status === 401) {
    // Show sign-in.
  } else if (!(error instanceof OrgAccessError)) {
    throw error;
  }
}

async function openOrganization(orgId: string) {
  try {
    await selectOrganization(orgId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return "signed-out";
    if (!(error instanceof OrgAccessError)) throw error;
    console.warn(error.orgId, error.reason);
    return "not-switched";
  }

  // Render the new org now. Permission loading can be retried separately.
  console.log(orgContext.get());
  try {
    await resolvePermissions();
    return "ready";
  } catch {
    return "permissions-pending";
  }
}
```

- Sign-in issues a token for the user's personal org. Capture the in-memory `lastActiveOrgId` hint from the sign-in response before any reload, or keep your own org preference. A refresh updates the server’s last active org. To use the saved org, select it explicitly. `personalOrgId` is the personal org.
- A tab's org, permissions and user belong to one sign-in. When another tab signs in, as the same user or another, this tab drops them and moves to the new sign-in's personal org on its next call.
- A stored sign-in the SDK can't refresh, because it has no org to name, is signed out.
- When auth-api refuses the refresh token (revoked, expired or an inactive account), the call rejects with a 401 `ApiError`, including `connect()`. The SDK removes the stored sign-in, so the next page load starts with `isLogged` false.
- Each tab has its own org and access token, and keeps its org across a reload. Tabs share the refresh token and the `signIn`, `personalOrgId`, `isLogged` and temporary `refusedSignIn` cookies, as well as `limitedAccessToken` and `requiresAction` during a limited-access flow. A tab that never selected an org uses the personal org.
- `orgContext.get()?.role` is for display. Authorize with permissions (`resolvePermissions`, `hasPermission`).
- A refresh into an org the user can't act in rejects with `OrgAccessError`; `reason` is `MEMBERSHIP_SUSPENDED`, `ORG_DELETED` or `NOT_A_MEMBER`. The user stays signed in.
- A request that needs the tab's org can reject with it too. When the gateway refuses the tab's own token with one of these reasons, the SDK stops using that token and treats the tab's org as after a refused refresh. Other API failures reject with `ApiError` (`status`, and the error body in `data`). So does a reason from a route that acts on your account, such as listing organizations or answering an invitation: it isn't about the tab's org, and the tab doesn't change.
- When `getToken()` is refused for the tab's own org with `NOT_A_MEMBER` or `ORG_DELETED`, the tab drops that org and keeps rejecting, also after a reload, until `selectOrganization` succeeds. The SDK never picks another org. `connect()` with `auth` ends with `getToken()`, so it rejects the same way: catch it. A suspended tab keeps its org and can refresh into it once the membership is restored. Call `resolvePermissions()` again after recovery.
- Subscribe to the read-only `orgRefusal` store for refusals of this tab's org. It exposes `{reason, orgId}` while the tab is signed in and awaiting a usable access token. It becomes undefined on sign-out, including after a final refresh 401. Meanwhile `orgContext` is undefined, because the tab has no token. Suspension clears this tab's permissions; the tab keeps the org, which `orgRefusal.orgId` names, and refreshes into it again.
- A refused tab has no usable token, so `listOrganizations()` rejects too. To show an org picker, call `selectOrganization(personalOrgId.get()!)` first.
- `logout()` clears browser state and tells matching tabs before returning its promise. It then makes one revocation request with the saved credentials. `const {revoked} = await logout()` reports only whether auth-api acknowledged it within five seconds. Sign-in-wide revocation of rotated credentials requires auth-api support for the access token’s `sign_in_id` (OpenSpec task 10.2). The browser stays signed out even if `revoked` is false.
- Accepting an invitation doesn’t move the tab: call `selectOrganization(membership.org_id)` to switch.
- To leave an org, call `selectOrganization(orgId)`, then `leaveOrganization(orgId)`, then select another org such as `personalOrgId.get()!`. A successful leave clears that tab’s org, access token and permissions. The tab stays signed in. While `orgSelectionRequired` is true, including after a reload, `getToken()` resolves undefined and authenticated requests need a new org selection. Offer the personal org or another known org, then load the picker.
- Verify a pending signup with `verifyEmailWithCode({verification_id, code})`. Resending needs the email and the signup’s verification ID. Password login before verification reports invalid credentials.
- Verify an account email change with `verifyEmailChange(verificationId, code)`. The SDK uses the caller’s full or limited-access credentials and keeps the same sign-in and org.
- A request that names an org, such as `getOrganization` or `updateOrganization`, needs a token for that org: select it first.

[examples/11-organizations.ts](examples/11-organizations.ts) shows the whole flow: switching with a permissions retry, a screen for a suspended or lost org, a paged org picker, and reading and renaming an org.

### Invitations

An invitation goes to an email address. It isn't a membership, and doesn't appear in the member list, until its recipient accepts it.

| Who                                              | Functions                                                                                                                                                          | Needs                                      |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ |
| The org                                          | `createInvitation(orgId, email, role)`, `listOrganizationInvitations(orgId)`, `resendInvitation(orgId, invitationId)`, `authV1InvitationServiceRevokeInvitation()` | A token for that org                       |
| The recipient, from the email link               | `lookupInvitation(token)`                                                                                                                                          | Nothing                                    |
| The recipient, from the email link or in the app | `acceptInvitation({token})` or `acceptInvitation({invitation_id})`, `authV1InvitationServiceDeclineInvitation()`                                                   | A sign-in with the invited, verified email |
| The recipient, in the app                        | `listMyInvitations()`                                                                                                                                              | A sign-in                                  |

A refusal rejects with an `ApiError`; where auth-api names a reason, such as `INVITATION_PENDING`, `INVITATION_EXPIRED`, `INVITATION_EMAIL_MISMATCH` or `EMAIL_NOT_VERIFIED`, it is on `error.data.reason`.

### Signing in through auth.rixl.com

The sign-in app at `auth.rixl.com` signs the user in and sends them back with the session in the URL fragment. An app that receives it sets `acceptHandoff` and reads the outcome once `connect()` resolves:

```ts
import {connect, handoff} from "@rixl/sdk";

await connect({baseUrl: "https://api.rixl.com", auth: {acceptHandoff: true}});

const outcome = handoff.get();
if (outcome.result === "stored" && outcome.passkeyCredentialId) markDevicePasskey(outcome.passkeyCredentialId);
if (outcome.result === "failed") showSignInProblem(outcome.reason);
```

- `connect()` strips the `rixl_*` keys from the address bar first, then has the gateway verify the handed-over refresh token and stores only the gateway's answer. Call `connect()` before your router and telemetry read the URL.
- `result` is `"pending"` until `connect()` with `auth` settles it, then `"none"`, `"stored"`, `"same-sign-in"` (the browser already holds that sign-in), `"other-user"` (another user is signed in here; nothing changed, so tell them) or `"failed"` with a `reason`. Keep a default branch: values may be added.
- A failed handoff can't be retried: the fragment is gone and the sign-in app has handed its session over. Show the reason on a page that doesn't redirect to the sign-in app by itself, or a failure that repeats (`refused`, `store-failed` with cookies blocked, a gateway outage) sends the user round in a loop. `network`, `timeout`, `rate-limited`, `server-error`, `context-changed` (another tab signed in or out meanwhile) and `internal` are worth another sign-in; `refused`, `malformed`, `other-sign-in`, `limited` and `store-failed` need the user or support to act.
- Startup waits at most 10 seconds for the verification. A network error or a 5xx is retried once inside that time.
- `signedIn` and `passkeyCredentialId` are set only when the session was stored. The outcome resets when the sign-in ends in the page, and a second `connect()` in the same page keeps it.
- Never set `acceptHandoff` on the sign-in app. Ship the receiving app with it before the sign-in app starts handing sessions over, or users land signed out with tokens in the address bar.

The sign-in app hands its sign-in over with `takeSession()` (experimental). It resolves `{accessToken, refreshToken, expiresIn}` and ends the sign-in in this browser without revoking it, or `null` when there is no sign-in. It is destructive: call it once per page and keep its result (a module-level promise, not a React effect that discards it on cleanup). It rejects:

- with the refresh's own `ApiError` when the refresh fails. After a 401 the sign-in is gone, so show the sign-in form;
- with a `TakeSessionError`, clearing nothing. After `"sign-in-changed"`, `"token-expired"` or `"lock-timeout"`, call it again (a `null` then means another call already handed it over). After `"left-org"` or `"not-personal-org"` the sign-in can't be handed over: call `logout()` and show the form.

## Generated operations

Every API operation is exported under its generated name. The SDK writes a function of its own only where it keeps sign-in state or reshapes a result. For anything else, call the generated one after `connect()`; it gets the same base URL, access token and error handling. Pass `throwOnError: true`:

```ts
import {authV1InvitationServiceRevokeInvitation} from "@rixl/sdk";

await authV1InvitationServiceRevokeInvitation({path: {org_id: orgId, invitation_id: invitationId}, throwOnError: true});
```

## Compatibility

`@rixl/sdk` is the supported Rixl SDK. It targets Rixl API **v1** and is generated from [rixlhq/openapi](https://github.com/rixlhq/openapi). While the package is 0.x, a minor release may contain breaking changes; check the [CHANGELOG](CHANGELOG.md) before upgrading.

The API contract is documented once, in the Rixl docs:

- [Versioning and deprecation](https://developers.rixl.com/en/home/developer/versioning)
- [Errors, retries and idempotency](https://developers.rixl.com/en/home/developer/error-handling)
- [Pagination](https://developers.rixl.com/en/home/developer/pagination)

## Development

This repository uses [Vite+](https://viteplus.dev/guide/) as the unified toolchain and package manager wrapper, with Bun underneath.

```bash
vp install         # Install dependencies
vp pack            # Build the library
vp check           # Run formatting, linting, and type checks
vp test            # Run Vitest test suite
vp run ci          # The full gate the release job runs before publishing
vp run generate    # Regenerate src/generated from rixlhq/openapi
```

`src/generated/` is rebuilt from the API spec and opened as a PR automatically; don't edit it by hand. The release workflow runs `vp run ci` on every PR and on `main` before `npm publish`. Contributor and agent rules are in `AGENTS.md` and `.agents/rules/`.

## Issues

[github.com/rixlhq/rixl-js/issues](https://github.com/rixlhq/rixl-js/issues)
