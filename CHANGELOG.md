# Changelog

## [0.53.0](https://github.com/rixlhq/rixl-js/compare/v0.52.0...v0.53.0) (2026-12-15)


### Features

* **auth:** accept a session handed over from auth.rixl.com, and add … ([a2c1d2b](https://github.com/rixlhq/rixl-js/commit/a2c1d2be638edeadb24596dd2a10721c8e5d0318))
* **auth:** accept a session handed over from auth.rixl.com, and add takeSession() ([8e9bb67](https://github.com/rixlhq/rixl-js/commit/8e9bb67e72e84d4bbfeecbb521c02ceb546ed433))

## [0.52.0](https://github.com/rixlhq/rixl-js/compare/v0.51.0...v0.52.0) (2026-12-09)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([#193](https://github.com/rixlhq/rixl-js/issues/193)) ([f2a34f2](https://github.com/rixlhq/rixl-js/commit/f2a34f2f5a9823733013d64484b4205cce44551a))
* **sdk:** regenerate based on latest OpenAPI spec ([#195](https://github.com/rixlhq/rixl-js/issues/195)) ([93e9fc2](https://github.com/rixlhq/rixl-js/commit/93e9fc23333d2c6b734c615a6e800aa75cfc383f))
* **sdk:** regenerate based on latest OpenAPI spec ([#196](https://github.com/rixlhq/rixl-js/issues/196)) ([2459720](https://github.com/rixlhq/rixl-js/commit/24597203e0e8e1d5049179d284a83e0c93826d69))
* **sdk:** regenerate based on latest OpenAPI spec ([#197](https://github.com/rixlhq/rixl-js/issues/197)) ([301ee50](https://github.com/rixlhq/rixl-js/commit/301ee50d53e826e5dd676c7d41618c1c1b4f0a15))
* **sdk:** regenerate based on latest OpenAPI spec ([#198](https://github.com/rixlhq/rixl-js/issues/198)) ([c749039](https://github.com/rixlhq/rixl-js/commit/c749039cf7412b71c60582365dc010687f379b11))

## [0.51.0](https://github.com/rixlhq/rixl-js/compare/v0.50.0...v0.51.0) (2026-12-06)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([#185](https://github.com/rixlhq/rixl-js/issues/185)) ([9379040](https://github.com/rixlhq/rixl-js/commit/93790405c81fa14f44a8b9483d2c2fd7f7c9efc8))

## [0.50.0](https://github.com/rixlhq/rixl-js/compare/v0.49.0...v0.50.0) (2026-11-26)


### ⚠ BREAKING CHANGES

* **auth:** `updateUsername` and the generated update-username types are removed. `User`, `UserInfo`, and `RecentUser` no longer expose `username`; `Member.username` is replaced by `Member.email`; `UserDeletionPlanEntry.affected_username` is now `affected_name`. Use `first_name`/`last_name` or `email` for display, and `user_id`/`affected_user_id` as stable keys.

### Features

* **auth:** remove user username surface ([#182](https://github.com/rixlhq/rixl-js/issues/182)) ([f520f4b](https://github.com/rixlhq/rixl-js/commit/f520f4b0623088e5151f48bfef0337ac93d4e5b3))
* **sdk:** regenerate based on latest OpenAPI spec ([#180](https://github.com/rixlhq/rixl-js/issues/180)) ([fedce32](https://github.com/rixlhq/rixl-js/commit/fedce32579e7ac85f17442feadb7003334bfef99))

## [0.49.0](https://github.com/rixlhq/rixl-js/compare/v0.48.0...v0.49.0) (2026-11-26)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([#177](https://github.com/rixlhq/rixl-js/issues/177)) ([f0cdd8b](https://github.com/rixlhq/rixl-js/commit/f0cdd8b148ee3e2055625d50b7d000c955ae0568))
* **sdk:** regenerate based on latest OpenAPI spec ([#179](https://github.com/rixlhq/rixl-js/issues/179)) ([e9701e1](https://github.com/rixlhq/rixl-js/commit/e9701e125c45ed59fcd5187102be9d41fa54ba71))

## [0.48.0](https://github.com/rixlhq/rixl-js/compare/v0.47.0...v0.48.0) (2026-11-25)


### ⚠ BREAKING CHANGES

* **sdk:** inviteMember is createInvitation and resendMemberInvite is resendInvitation, and both resolve with the invitation. publicRespondToInvitation and respondToMyInvitation become acceptInvitation({token}) or acceptInvitation({invitation_id}); decline with authV1InvitationServiceDeclineInvitation. Revoke with authV1InvitationServiceRevokeInvitation. Invitation functions no longer check input or replace error messages. MembershipState is now ACTIVE or SUSPENDED. removeDomain, deleteMember, deletePasskey, renamePasskey, deleteUserOTP, subscribeToBlog and unsubscribeFromBlog are removed; call the generated operations. loginWithEmail no longer returns LoginErrorResponse, which loses email. DomainStatus.EXPIRED, WireErrorBody.details and code, and the AddDomainRequest, UpdateSuggestJoinRequest, LoginOTPVerifyRequest, OAuth2ErrorResponse, InviteMemberRequest and UpdateMemberRoleRequest types are removed.
* **membership:** drop listPendingMemberships compat shim

### Code Refactoring

* **membership:** drop listPendingMemberships compat shim ([7cd30bf](https://github.com/rixlhq/rixl-js/commit/7cd30bf14c5e5f7500458640796da700a56ae845))
* **sdk:** remove legacy and forwarding functions ([2f820eb](https://github.com/rixlhq/rixl-js/commit/2f820ebc82c827b12fb65ab137baf8d0f2096ed6))

## [0.47.0](https://github.com/rixlhq/rixl-js/compare/v0.46.0...v0.47.0) (2026-11-25)


### ⚠ BREAKING CHANGES

* **sdk:** generated domain, member list, policy and notification preference functions take path.org_id instead of path["user.org_id"]. Their request types drop the user, user_id, user.org_id and user.user_id fields, and the request bodies name the org as org_id. The hand-written functions keep their signatures.

### Bug Fixes

* **sdk:** name the org with org_id after auth-api flattened it ([018e2b5](https://github.com/rixlhq/rixl-js/commit/018e2b560d3ce93b1d3b7db7ec586256e2456cfe))

## [0.46.0](https://github.com/rixlhq/rixl-js/compare/v0.45.1...v0.46.0) (2026-11-25)


### ⚠ BREAKING CHANGES

* **membership:** inviteMember takes an email instead of a username, and resendMemberInvite an invitation ID instead of a user ID. publicRespondToInvitation resolves with the membership when accepting. listPendingMemberships returns the user's pending invitations, takes page_size and page_token, and its items drop user_id and decided_at. Member.invitation_expires_at, ResendInviteMemberRequest and VerifyStatusResponse.verified are removed. InviteMemberRequest has email in place of username.
* **auth:** updateActiveMembership (use selectOrganization), updateOrgName and updateOrgUsername (use updateOrganization), respondToInvitation and User.org_id (use orgContext) are removed. session_id is now challenge_id in the passkey and TOTP login. The domain auto-join API is now the join-suggestion API (updateSuggestJoin). Membership organization_* fields are replaced by organization, and UserInfo.active_org_id by last_active_org_id. logout() returns a LogoutResult. Signup and email-change verification are separate (verifyEmailWithCode takes {verification_id, code}; verifyEmailChange is new). Tokens issued before the auth cutover are not supported.
* **auth:** verifyEmailWithCode no longer accepts positional arguments; pass { verification_id, code }. For an email change, call verifyEmailChange(verificationId, code).

### Features

* **auth:** add the user-agent parser for signed-in devices ([0efd070](https://github.com/rixlhq/rixl-js/commit/0efd0701fc6233607d0df36876bb85306997b176))
* **auth:** keep one organization and access token per tab ([ec4b009](https://github.com/rixlhq/rixl-js/commit/ec4b009d0834d8b731eac927fd6f58535dd8693f))
* **auth:** take only the params object in verifyEmailWithCode ([fef7e34](https://github.com/rixlhq/rixl-js/commit/fef7e340e5c0698eb6f5e52f416655a935375153))
* **membership:** move invitations to auth-api's InvitationService ([31fd5e8](https://github.com/rixlhq/rixl-js/commit/31fd5e863521f38f977a68091caa4b0f515f1e64))
* **sdk:** regenerate based on latest OpenAPI spec ([#166](https://github.com/rixlhq/rixl-js/issues/166)) ([24d8c3c](https://github.com/rixlhq/rixl-js/commit/24d8c3cca768c42163bc58814ef8b53bc6dc9829))


### Bug Fixes

* **auth:** say sign-in and login challenge in error messages ([d4c898f](https://github.com/rixlhq/rixl-js/commit/d4c898f0cb161f25e364895eb1d61e0c809d0d3e))
* **branding:** use canonical company name Rixl Inc., rixl.com and Wilmington DE address ([#169](https://github.com/rixlhq/rixl-js/issues/169)) ([d3ae710](https://github.com/rixlhq/rixl-js/commit/d3ae710a7838ea9f8d085987547166459e546b56))
* **deps:** align the Vite+ toolchain set and stop dependabot splitting it ([3cf69ec](https://github.com/rixlhq/rixl-js/commit/3cf69ec1d5010b44ba5c5dd0c8bbbb6c8fcd72aa))

## [0.45.1](https://github.com/rixlhq/rixl-js/compare/v0.45.0...v0.45.1) (2026-11-23)


### Bug Fixes

* **deps:** align vite alias and override with vite-plus 1.6.0 ([a6ac225](https://github.com/rixlhq/rixl-js/commit/a6ac225aeb39424d4ca2fc5c2ec99cc538cd8dae))
* **deps:** align vite alias and override with vite-plus 1.6.0 ([ed34654](https://github.com/rixlhq/rixl-js/commit/ed34654689025c1fd8642ac78e43c6ca24bd805a))

## [0.45.0](https://github.com/rixlhq/rixl-js/compare/v0.44.0...v0.45.0) (2026-11-22)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([#157](https://github.com/rixlhq/rixl-js/issues/157)) ([b4875bc](https://github.com/rixlhq/rixl-js/commit/b4875bc9b5205a48a7408ddbd77709b5afabbf98))
* **sdk:** regenerate based on latest OpenAPI spec ([#159](https://github.com/rixlhq/rixl-js/issues/159)) ([cb615bf](https://github.com/rixlhq/rixl-js/commit/cb615bff0e2ddda035c3041413f4247bedae2e49))
* **sdk:** regenerate based on latest OpenAPI spec ([#160](https://github.com/rixlhq/rixl-js/issues/160)) ([413c5b0](https://github.com/rixlhq/rixl-js/commit/413c5b079127e08ca37a054ccd5a7cc7314198ca))
* **sdk:** regenerate based on latest OpenAPI spec ([#161](https://github.com/rixlhq/rixl-js/issues/161)) ([0ad2483](https://github.com/rixlhq/rixl-js/commit/0ad2483f894cf0a8dae5a25fbb669206c0228e46))

## [0.44.0](https://github.com/rixlhq/rixl-js/compare/v0.43.0...v0.44.0) (2026-11-16)


### Features

* **auth:** add GitHub personal OAuth ([4cdcdb6](https://github.com/rixlhq/rixl-js/commit/4cdcdb6cb17e0aa62176458ce19036dbf137b09e))
* **auth:** add GitHub personal OAuth ([664627a](https://github.com/rixlhq/rixl-js/commit/664627a5a711a7e9e4ae940ebe34c35cd2c544cf))


### Bug Fixes

* **diagnostics:** print object and array JWT claims as JSON ([c2da0de](https://github.com/rixlhq/rixl-js/commit/c2da0de44e1e33d028443f2bc557586defe6e430))
* **domain:** return null from getDomainStatus when the org has no domain ([c0209e2](https://github.com/rixlhq/rixl-js/commit/c0209e25c341d9247071db682ac3c1757e6b55c2))
* **social:** let connectSocial callers see a failed login ([b4777b2](https://github.com/rixlhq/rixl-js/commit/b4777b2be826b28a2b5b1ef6f40cbc408220080e))

## [0.43.0](https://github.com/rixlhq/rixl-js/compare/v0.42.2...v0.43.0) (2026-11-12)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([#151](https://github.com/rixlhq/rixl-js/issues/151)) ([635fa3c](https://github.com/rixlhq/rixl-js/commit/635fa3c0666d8ad94bec3afb441192609e6d570c))

## [0.42.2](https://github.com/rixlhq/rixl-js/compare/v0.42.1...v0.42.2) (2026-11-09)


### Bug Fixes

* **deps:** bump vite alias to vite-plus-core@1.4.0 to match vite-plus ([e38ec3d](https://github.com/rixlhq/rixl-js/commit/e38ec3da31eeb9d4050b1367671aadb5390a7bb6))

## [0.42.1](https://github.com/rixlhq/rixl-js/compare/v0.42.0...v0.42.1) (2026-11-09)


### Bug Fixes

* **client:** accept connect() on the generator's default baseUrl ([ccad855](https://github.com/rixlhq/rixl-js/commit/ccad8551bca4806f3451f743fa64047d14748ba6))
* **examples:** authenticate with X-API-Key and walk all pages ([d3bda33](https://github.com/rixlhq/rixl-js/commit/d3bda33bd50a5233ad75a615a11552331074dc9d))

## [0.42.0](https://github.com/rixlhq/rixl-js/compare/v0.41.0...v0.42.0) (2026-10-29)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([#145](https://github.com/rixlhq/rixl-js/issues/145)) ([6d40250](https://github.com/rixlhq/rixl-js/commit/6d402505ad503692593b04ac7d9bc1d9c6a83ff7))

## [0.41.0](https://github.com/rixlhq/rixl-js/compare/v0.40.0...v0.41.0) (2026-10-22)


### Features

* **bundle:** clean up manual pure annotations in favor of rolldown tree-shaking (#z90hj350fb) ([85c75af](https://github.com/rixlhq/rixl-js/commit/85c75afaa7d660cfc4bb518f8d652512082da938))

## [0.40.0](https://github.com/rixlhq/rixl-js/compare/v0.39.0...v0.40.0) (2026-10-22)


### Features

* **bundle:** optimize tree-shaking with sideEffects declaration and pure annotations (#z90hj350fb) ([bfa6086](https://github.com/rixlhq/rixl-js/commit/bfa608666930ed798ee2cb789406b6aa4c63d1b1))

## [0.39.0](https://github.com/rixlhq/rixl-js/compare/v0.38.0...v0.39.0) (2026-10-22)


### Features

* **build:** support Node 26 registerHooks and update environment version pinning (#z90hj350fb) ([07f54a2](https://github.com/rixlhq/rixl-js/commit/07f54a260b8044006ec402bacbaa9d9e9443c6c9))

## [0.38.0](https://github.com/rixlhq/rixl-js/compare/v0.37.2...v0.38.0) (2026-10-22)


### Features

* migrate test environment from jsdom to happy-dom (#z90hj350fb) ([d9f901f](https://github.com/rixlhq/rixl-js/commit/d9f901fb4324ecc9e60689384ba9bddddb3dfcd3))

## [0.37.2](https://github.com/rixlhq/rixl-js/compare/v0.37.1...v0.37.2) (2026-10-22)


### Bug Fixes

* **examples:** update examples and README to latest SDK operations (#z90hj350fb) ([1c9b0bb](https://github.com/rixlhq/rixl-js/commit/1c9b0bb45d2e274f37752f101b74bd105e01ec66))

## [0.37.1](https://github.com/rixlhq/rixl-js/compare/v0.37.0...v0.37.1) (2026-10-21)


### Bug Fixes

* **deps:** align vite alias with vite-plus 1.3.0, drop redundant overrides and vitest pin ([a270e76](https://github.com/rixlhq/rixl-js/commit/a270e76f2e618f9a859644c0b6aa16f38dc416c2))

## [0.37.0](https://github.com/rixlhq/rixl-js/compare/v0.36.0...v0.37.0) (2026-10-19)


### Features

* drop the deprecated telegram login widget ([dfe3d11](https://github.com/rixlhq/rixl-js/commit/dfe3d1100f299074f4eccca5cbbd4222df65e801))


### Bug Fixes

* **api:** match public routes below an API URL that carries a path ([4826969](https://github.com/rixlhq/rixl-js/commit/482696964d76ff7f6df926839fc6a5f8e02760b8))
* **auth:** keep the session when a token refresh fails transiently ([df6f997](https://github.com/rixlhq/rixl-js/commit/df6f99797c4d0240ec40a75c849f3b42e5f64559))
* **auth:** log out every tab when one tab logs out ([f23f72e](https://github.com/rixlhq/rixl-js/commit/f23f72eb452a9b97b47208d1f1d06a981334408d))
* **auth:** open the logout channel only in browsers ([bad2666](https://github.com/rixlhq/rixl-js/commit/bad26661f6743974c96dc60d3bf99555da0e5875))
* **auth:** re-resolve permissions when another tab changes user or organization ([798408c](https://github.com/rixlhq/rixl-js/commit/798408c5904bf7982f7a8ecfd60e060626a18271))
* **auth:** send the page origin with provider sign-in and linking ([46bbdd5](https://github.com/rixlhq/rixl-js/commit/46bbdd5ff6cafdf19d714c9b1eb0e2e405ed625d))
* **auth:** stop a stale link flag from swallowing the next sign-in ([dd4600c](https://github.com/rixlhq/rixl-js/commit/dd4600cd57645154d00f29bd9abd768cdc5ae944))
* **auth:** stop tabs from spending each other's rotated refresh token ([b0ab4bb](https://github.com/rixlhq/rixl-js/commit/b0ab4bb2a3fc1c626a054dd63ed2133621e4a471))
* **auth:** stop waiting for a refresh lock another tab holds too long ([ee38ba6](https://github.com/rixlhq/rixl-js/commit/ee38ba6af715fd3d38e5f7c8458d20f70d9594da))
* **logout:** finish logging out when session storage is blocked ([4741c9c](https://github.com/rixlhq/rixl-js/commit/4741c9cd41fcf614303e064a005760db840e9c11))
* **logout:** revoke the access and refresh tokens on logout ([e336b02](https://github.com/rixlhq/rixl-js/commit/e336b02dbffa4b44f49e92d3b72cbf68896d8998))
* **telegram:** have the sign-in URL ready when initClient resolves ([783615f](https://github.com/rixlhq/rixl-js/commit/783615fbc9fe8314d7f4df37c7725cd5509a51d6))

## [0.36.0](https://github.com/rixlhq/rixl-js/compare/v0.35.0...v0.36.0) (2026-10-18)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([#131](https://github.com/rixlhq/rixl-js/issues/131)) ([7cc6c40](https://github.com/rixlhq/rixl-js/commit/7cc6c40cb6cae59dcbe3dac4d286192237ce5d25))

## [0.35.0](https://github.com/rixlhq/rixl-js/compare/v0.34.1...v0.35.0) (2026-10-17)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([#129](https://github.com/rixlhq/rixl-js/issues/129)) ([5422e9e](https://github.com/rixlhq/rixl-js/commit/5422e9e8590de3fa57415c4792d69e2ea622b26a))

## [0.34.1](https://github.com/rixlhq/rixl-js/compare/v0.34.0...v0.34.1) (2026-10-17)


### Bug Fixes

* **test:** pin vitest and coverage provider to the vite-plus bundled 5.0.3 ([84eb3c8](https://github.com/rixlhq/rixl-js/commit/84eb3c83822e1b7a4a283ea465ef6d5c000703d8))

## [0.34.0](https://github.com/rixlhq/rixl-js/compare/v0.33.0...v0.34.0) (2026-10-15)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([#126](https://github.com/rixlhq/rixl-js/issues/126)) ([d560827](https://github.com/rixlhq/rixl-js/commit/d560827d0f71091966349249de64c0c9097134ad))

## [0.33.0](https://github.com/rixlhq/rixl-js/compare/v0.32.0...v0.33.0) (2026-10-14)


### Features

* add pkce helpers ([273d300](https://github.com/rixlhq/rixl-js/commit/273d300272e961de0edbd55aaf9b072008aa2216))
* sign in with telegram oidc code flow ([7ba27e8](https://github.com/rixlhq/rixl-js/commit/7ba27e8b5a92f66036af1c4eae20877b22fac330))


### Bug Fixes

* exchange provider credentials at the token endpoint ([8254faf](https://github.com/rixlhq/rixl-js/commit/8254faf903c81424d039ff02d9e81e193c754424))
* send the limited token when adding an email ([142ba3d](https://github.com/rixlhq/rixl-js/commit/142ba3d31bd8e76081740adffa22973a0b027661))
* telegram login with oidc code flow ([cd384a4](https://github.com/rixlhq/rixl-js/commit/cd384a438f33693ce78e2369ae5556a1b408ac86))

## [0.32.0](https://github.com/rixlhq/rixl-js/compare/v0.31.0...v0.32.0) (2026-10-10)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([#119](https://github.com/rixlhq/rixl-js/issues/119)) ([d92ac8d](https://github.com/rixlhq/rixl-js/commit/d92ac8df06308bd10d0ee8dea09beda55f40c9db))

## [0.31.0](https://github.com/rixlhq/rixl-js/compare/v0.30.0...v0.31.0) (2026-10-10)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([#117](https://github.com/rixlhq/rixl-js/issues/117)) ([361fccd](https://github.com/rixlhq/rixl-js/commit/361fccdcb477dac4d3af91f63a292e542867adda))

## [0.30.0](https://github.com/rixlhq/rixl-js/compare/v0.29.3...v0.30.0) (2026-10-10)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([#115](https://github.com/rixlhq/rixl-js/issues/115)) ([5cc1a75](https://github.com/rixlhq/rixl-js/commit/5cc1a7516c46154b384dca9f28180e3e60068dc3))

## [0.29.3](https://github.com/rixlhq/rixl-js/compare/v0.29.2...v0.29.3) (2026-10-06)


### Bug Fixes

* failing test ([56a4195](https://github.com/rixlhq/rixl-js/commit/56a419576f9dc4bb2d1ce895dd406617344535e0))
* refresh token returns 400 ([d377eec](https://github.com/rixlhq/rixl-js/commit/d377eec6bcab0dacdda4e54eda8cc96b89be1528))
* refresh token returns 400 ([ed8e4b1](https://github.com/rixlhq/rixl-js/commit/ed8e4b11b16c4809cd193b2f5313887d1c8fcc1c))

## [0.29.2](https://github.com/rixlhq/rixl-js/compare/v0.29.1...v0.29.2) (2026-10-02)


### Bug Fixes

* **membership:** send the target org as top-level org_id when switching ([82355be](https://github.com/rixlhq/rixl-js/commit/82355be658bc431daa8ebcbd3658732973709d5b))

## [0.29.1](https://github.com/rixlhq/rixl-js/compare/v0.29.0...v0.29.1) (2026-09-30)


### Bug Fixes

* **membership:** accept or decline an invite through the invitee endpoint ([d34f296](https://github.com/rixlhq/rixl-js/commit/d34f296297aa7936e50a8d2c529aa1f3781ae84f))
* **membership:** accept or decline an invite through the invitee endpoint ([f73ce5b](https://github.com/rixlhq/rixl-js/commit/f73ce5b379abd24f952034b3db9bcba2ad915b9d))

## [0.29.0](https://github.com/rixlhq/rixl-js/compare/v0.28.1...v0.29.0) (2026-09-30)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([#107](https://github.com/rixlhq/rixl-js/issues/107)) ([fb7946c](https://github.com/rixlhq/rixl-js/commit/fb7946c11602ce7f1b9ea82420ea67972e2bc9ea))

## [0.28.1](https://github.com/rixlhq/rixl-js/compare/v0.28.0...v0.28.1) (2026-09-30)


### Bug Fixes

* downgrade ts ([ba01128](https://github.com/rixlhq/rixl-js/commit/ba01128c824db246da31bd2bf1abf6165697653f))
* vitest version ([f6375bf](https://github.com/rixlhq/rixl-js/commit/f6375bf83edd6ea23c8b27598ed192ef60e4c4d2))

## [0.28.0](https://github.com/rixlhq/rixl-js/compare/v0.27.0...v0.28.0) (2026-09-28)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([afa6d76](https://github.com/rixlhq/rixl-js/commit/afa6d7696ce10745bee2081f0f3e9fa469108c08))

## [0.27.0](https://github.com/rixlhq/rixl-js/compare/v0.26.1...v0.27.0) (2026-09-25)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([e4a5221](https://github.com/rixlhq/rixl-js/commit/e4a5221ce524bf775c5aee7007d8258e5b521da4))

## [0.26.1](https://github.com/rixlhq/rixl-js/compare/v0.26.0...v0.26.1) (2026-09-24)


### Bug Fixes

* use right vp ([f747cac](https://github.com/rixlhq/rixl-js/commit/f747cac0acfdc43030041bda46d6cbaff8b80e14))

## [0.26.0](https://github.com/rixlhq/rixl-js/compare/v0.25.2...v0.26.0) (2026-09-22)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([d4f3339](https://github.com/rixlhq/rixl-js/commit/d4f333996b965a1d9a0379d95139625b8c0be951))

## [0.25.2](https://github.com/rixlhq/rixl-js/compare/v0.25.1...v0.25.2) (2026-09-21)


### Bug Fixes

* **sdk:** pin @vitest/* to 4.1.11 to match vp test's bundled vitest ([ec91b2d](https://github.com/rixlhq/rixl-js/commit/ec91b2d75957680c5d8759bdc5169082754cbb22))

## [0.25.1](https://github.com/rixlhq/rixl-js/compare/v0.25.0...v0.25.1) (2026-09-13)


### Bug Fixes

* vitest run ([2bad3b5](https://github.com/rixlhq/rixl-js/commit/2bad3b5c81ef0358b62924d967d6b4ef5cb305c4))

## [0.25.0](https://github.com/rixlhq/rixl-js/compare/v0.24.0...v0.25.0) (2026-09-11)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([f3a52f2](https://github.com/rixlhq/rixl-js/commit/f3a52f24308b9779e03a52e30bdebf87e63bf900))

## [0.24.0](https://github.com/rixlhq/rixl-js/compare/v0.23.2...v0.24.0) (2026-09-09)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([9b5d528](https://github.com/rixlhq/rixl-js/commit/9b5d528b867f1483f47b5abc8d63489af5564e31))

## [0.23.2](https://github.com/rixlhq/rixl-js/compare/v0.23.1...v0.23.2) (2026-09-09)


### Bug Fixes

* ship the membership fix that 0.23.1 never published ([4822925](https://github.com/rixlhq/rixl-js/commit/4822925d1b7b5eb700abe0adb307474ba992e3e4))
* ship the membership fix that 0.23.1 never published ([a7deed1](https://github.com/rixlhq/rixl-js/commit/a7deed139c95bb8098474706d2af6057ab25e4c2))

## [0.23.1](https://github.com/rixlhq/rixl-js/compare/v0.23.0...v0.23.1) (2026-09-09)


### Bug Fixes

* membership mismatch ([c408c53](https://github.com/rixlhq/rixl-js/commit/c408c53da9d5257ea588151ace61d5f0fb15783e))

## [0.23.0](https://github.com/rixlhq/rixl-js/compare/v0.22.0...v0.23.0) (2026-09-02)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([444b0da](https://github.com/rixlhq/rixl-js/commit/444b0da61d40259aa45548bd45157de251829d5d))

## [0.22.0](https://github.com/rixlhq/rixl-js/compare/v0.21.1...v0.22.0) (2026-09-02)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([5cf23cb](https://github.com/rixlhq/rixl-js/commit/5cf23cb170ce95390f79f8eaeb0d1eae183fbdfa))

## [0.21.1](https://github.com/rixlhq/rixl-js/compare/v0.21.0...v0.21.1) (2026-09-02)


### Bug Fixes

* resolve org permissions during switch ([7a572de](https://github.com/rixlhq/rixl-js/commit/7a572decd5e29632fd89ff92c15852251a340ce0))
* resolve org permissions during switch ([b975338](https://github.com/rixlhq/rixl-js/commit/b97533840b0428930f76cf7d68268bacc0887d0f))

## [0.21.0](https://github.com/rixlhq/rixl-js/compare/v0.20.0...v0.21.0) (2026-09-02)


### Features

* handle hidden ui ([f546e22](https://github.com/rixlhq/rixl-js/commit/f546e224436ec5711c4629b708c6bc37c856f8f2))
* handle hidden ui ([6f0eb26](https://github.com/rixlhq/rixl-js/commit/6f0eb261c09cace3354fd20e9472d5ca682f5d26))

## [0.20.0](https://github.com/rixlhq/rixl-js/compare/v0.19.0...v0.20.0) (2026-08-31)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([16a1fcf](https://github.com/rixlhq/rixl-js/commit/16a1fcfa8c0fde6cac6bb9548a2b1493dbb1f2f5))

## [0.19.0](https://github.com/rixlhq/rixl-js/compare/v0.18.0...v0.19.0) (2026-08-28)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([859b17d](https://github.com/rixlhq/rixl-js/commit/859b17d8418c224d3daa942625680cd6c172eab5))

## [0.18.0](https://github.com/rixlhq/rixl-js/compare/v0.17.0...v0.18.0) (2026-08-27)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([672eb3c](https://github.com/rixlhq/rixl-js/commit/672eb3c97988db8b5302856c9555bc209d54b6b9))

## [0.17.0](https://github.com/rixlhq/rixl-js/compare/v0.16.0...v0.17.0) (2026-08-27)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([6e1360b](https://github.com/rixlhq/rixl-js/commit/6e1360bcc7a6fe26fb944160198760e932e567a5))

## [0.16.0](https://github.com/rixlhq/rixl-js/compare/v0.15.0...v0.16.0) (2026-08-27)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([6c05198](https://github.com/rixlhq/rixl-js/commit/6c0519809af3df3731ef1f5859e372c6290758b9))

## [0.15.0](https://github.com/rixlhq/rixl-js/compare/v0.14.0...v0.15.0) (2026-08-26)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([2ffcdb6](https://github.com/rixlhq/rixl-js/commit/2ffcdb660ccd591a86cecdc1d86afc1f6319707f))

## [0.14.0](https://github.com/rixlhq/rixl-js/compare/v0.13.0...v0.14.0) (2026-08-26)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([61ed8e7](https://github.com/rixlhq/rixl-js/commit/61ed8e7738baeca6806e84fb0307ba84a801451c))

## [0.13.0](https://github.com/rixlhq/rixl-js/compare/v0.12.0...v0.13.0) (2026-08-24)


### Features

* support TOTP backup codes in setup, status, regenerate and login ([7005377](https://github.com/rixlhq/rixl-js/commit/7005377ed43a75829c614093af925f7a08ee945a))
* support TOTP backup codes in setup, status, regenerate and login ([d20d49c](https://github.com/rixlhq/rixl-js/commit/d20d49ce0ae5922035e8bcb8677c128db7d20379))


### Bug Fixes

* regenerate sdk ([26b28c7](https://github.com/rixlhq/rixl-js/commit/26b28c7f32ee8506ec6a5e7aeaa3f930f5f890d8))
* **sdk:** regenerate from updated OpenAPI spec and bump 0.12.1 ([bfe3d43](https://github.com/rixlhq/rixl-js/commit/bfe3d43c0c73afad6255fe469cdb769bcebf0401))
* wrong test ([c66e39f](https://github.com/rixlhq/rixl-js/commit/c66e39f7071d5b2ba771d9d0a42ee60f165a398b))

## [0.12.0](https://github.com/rixlhq/rixl-js/compare/v0.11.0...v0.12.0) (2026-08-22)


### Features

* regenerate sdk ([1dc3f10](https://github.com/rixlhq/rixl-js/commit/1dc3f1048c73acbe1a2f8613c7f1c958021ee399))


### Bug Fixes

* **client:** keep placeholder guard when generator omits baseUrl ([fe85444](https://github.com/rixlhq/rixl-js/commit/fe854442f1944c4ee874b4051a4ef4ef573d1a18))
* **sdk:** regenerate from latest spec to update permission registry route ([04cfcb6](https://github.com/rixlhq/rixl-js/commit/04cfcb60ea2320add0f3f8f51dec2b28fc1d8051))

## [0.11.0](https://github.com/rixlhq/rixl-js/compare/v0.10.0...v0.11.0) (2026-08-21)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([60aa899](https://github.com/rixlhq/rixl-js/commit/60aa8996c1c31d292cf46c2102aff0abde863dfc))

## [0.10.0](https://github.com/rixlhq/rixl-js/compare/v0.9.1...v0.10.0) (2026-08-21)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([164d125](https://github.com/rixlhq/rixl-js/commit/164d125f10ca9e93c5044b6901651e20d37251e7))

## [0.9.1](https://github.com/rixlhq/rixl-js/compare/v0.9.0...v0.9.1) (2026-08-19)


### Bug Fixes

* **auth:** map provider token_type to OpenAPI ExternalAccountProvider enum ([cc7a555](https://github.com/rixlhq/rixl-js/commit/cc7a5553d707aab53ea89ac89d4951975c588184))
* fix provider login ([f698881](https://github.com/rixlhq/rixl-js/commit/f69888189b22bf404928c7c76695d84a763715ed))

## [0.9.0](https://github.com/rixlhq/rixl-js/compare/v0.8.3...v0.9.0) (2026-08-13)


### Features

* **sdk:** regenerate based on latest OpenAPI spec ([f073f2d](https://github.com/rixlhq/rixl-js/commit/f073f2d1f99241c72e8084916e41a5f202c6071b))

## [0.8.3](https://github.com/rixlhq/rixl-js/compare/v0.8.2...v0.8.3) (2026-08-10)


### Bug Fixes

* survive duplicate copies of this package and fail loudly when unconfigured ([1e0cc07](https://github.com/rixlhq/rixl-js/commit/1e0cc07871b7cfbfde073c6d0639a5f373749e12))

## [0.8.2](https://github.com/rixlhq/rixl-js/compare/v0.8.1...v0.8.2) (2026-08-06)


### Bug Fixes

* fix passkey ([e934e44](https://github.com/rixlhq/rixl-js/commit/e934e44799f4026183c2c133b62a554f75a4c0e8))

## [0.8.1](https://github.com/rixlhq/rixl-js/compare/v0.8.0...v0.8.1) (2026-08-06)


### Bug Fixes

* **auth:** exchange API keys for a real token instead of forwarding t… ([3344365](https://github.com/rixlhq/rixl-js/commit/33443654ab18b70742e6cda0e16338e2bc2774d7))
* **auth:** exchange API keys for a real token instead of forwarding them raw ([04f3f4b](https://github.com/rixlhq/rixl-js/commit/04f3f4b75efbc1fd6db0d2f7643006dbf42a739f))

## [0.8.0](https://github.com/rixlhq/rixl-js/compare/v0.7.3...v0.8.0) (2026-08-03)


### Features

* **passkey:** expose PasskeyUnavailableError for beginPasskeyLogin ([f1e9ebc](https://github.com/rixlhq/rixl-js/commit/f1e9ebc9a5a81c2b96f82528e37c0271b33e05ca))
* **sdk:** regenerate based on latest OpenAPI spec ([c367cf5](https://github.com/rixlhq/rixl-js/commit/c367cf515b01770272e277346360d159e34e5ebd))


### Bug Fixes

* **auth:** map AuthMethod values defensively in login response ([3b169d9](https://github.com/rixlhq/rixl-js/commit/3b169d900caa8d71dd4b9dda221eff99f3f207e8))
* **auth:** send membership_id in updateActiveMembership ([40ac1dc](https://github.com/rixlhq/rixl-js/commit/40ac1dce27ea213a14a79b32f0c7d0c65b29d134))
* **domain:** preserve unknown status in toDomainResponse ([f96a7e7](https://github.com/rixlhq/rixl-js/commit/f96a7e7441fdedc37554229b925d60915092435a))
* **passkey:** throw on incomplete token response after login ([ee6ed5f](https://github.com/rixlhq/rixl-js/commit/ee6ed5fcffc8d3925fabc85f08b9c6eb6c72a947))

## [0.7.3](https://github.com/rixlhq/rixl-js/compare/v0.7.2...v0.7.3) (2026-08-02)


### Bug Fixes

* fix formatting issues ([ef128a2](https://github.com/rixlhq/rixl-js/commit/ef128a2f6005c1e5d383ba7dd929794257d81305))

## [0.7.2](https://github.com/rixlhq/rixl-js/compare/v0.7.1...v0.7.2) (2026-08-02)


### Bug Fixes

* pin typescript to a supported version and upgrade build to lint, format, and run generate before push ([926b11c](https://github.com/rixlhq/rixl-js/commit/926b11c1222e156df87711be99cfd29073d38a3e))

## [0.7.1](https://github.com/rixlhq/rixl-js/compare/v0.7.0...v0.7.1) (2026-07-29)

### Bug Fixes

- use packageManager string instead of devEngines for bun ([93e9da4](https://github.com/rixlhq/rixl-js/commit/93e9da4b722d2f6d5212e3bb8d25f033e01f4ea5))

## [0.7.0](https://github.com/rixlhq/rixl-js/compare/v0.6.1...v0.7.0) (2026-07-29)

### Features

- add getUserInfo ([9118090](https://github.com/rixlhq/rixl-js/commit/9118090213f8c17908f9ae801f1cedb3ea368d8f))
- **membership:** add MembershipApplication type and toMembershipApplication mapper ([ac9ea7f](https://github.com/rixlhq/rixl-js/commit/ac9ea7fd1dc7acde793cea3f8ca40fe82cb9ca44))
- regenerate sdk ([e614327](https://github.com/rixlhq/rixl-js/commit/e614327f98e96664c07b41ad6c5354075f895b74))

### Bug Fixes

- align login response handling with spec ([526e60f](https://github.com/rixlhq/rixl-js/commit/526e60faa72bb356711a8264cbcb7edf1ff397ae))
- align membership tests with updated proto enum values ([a25b258](https://github.com/rixlhq/rixl-js/commit/a25b258481e312055ab0093931265e173b059106))
- always exchange OAuth code on login redirect regardless of existing refresh token ([4a85082](https://github.com/rixlhq/rixl-js/commit/4a85082e90d62d9e7798ea215b59073141273cdf))
- **api:** wrap generated-client errors into ApiError with HTTP status ([caaafb8](https://github.com/rixlhq/rixl-js/commit/caaafb85c3b3b08c25ff69da786aaf420595bc1a))
- export MembershipApplication type from auth module ([c137491](https://github.com/rixlhq/rixl-js/commit/c13749178a55414a4c7cc659412b69a314ba3174))
- map nested domain status response to flat shap ([2669f85](https://github.com/rixlhq/rixl-js/commit/2669f85b89d14335120a54411cef7f841a228ab1))
- **membership:** update listPendingMemberships to use membership-applications endpoint, fix state enums ([dadd5d4](https://github.com/rixlhq/rixl-js/commit/dadd5d48d6305713633343c51f9cb32916353a8f))
- read register responses from snake_case wire shape ([600ab81](https://github.com/rixlhq/rixl-js/commit/600ab8187a35e94b9d1827c997fa46c15b12ff33))
- send email requests in snake_case and read responses directly ([2af0c86](https://github.com/rixlhq/rixl-js/commit/2af0c862a498621e7f16227b336018e9ab4435f0))
- send login TOTP request in snake_case and read response directly ([0f5ca56](https://github.com/rixlhq/rixl-js/commit/0f5ca56035fcd17efef06164bd9c929e164acb0c))
- send membership requests in snake_case and type mappers via generated ([1462bb3](https://github.com/rixlhq/rixl-js/commit/1462bb33f761141e2ad196b8d3fda1ff555c1612))
- send name/userinfo requests in snake_case and read responses directly ([d84eaf4](https://github.com/rixlhq/rixl-js/commit/d84eaf4dfc77c60f0a538738e26b8a1a92c5b287))
- send passkey requests in snake_case and read responses directly ([ea894a3](https://github.com/rixlhq/rixl-js/commit/ea894a318c487a03a053a1a01cb409a57c4a3293))
- send password reset request in snake_case ([14e3ce3](https://github.com/rixlhq/rixl-js/commit/14e3ce3d50f56bf09872f5fec5a373c507674ca3))
- send refresh token in logout request ([3a3eb0c](https://github.com/rixlhq/rixl-js/commit/3a3eb0c706e160caf53798a626cc50c33b714bfc))
- send refresh token in request body ([0346a42](https://github.com/rixlhq/rixl-js/commit/0346a426962b25866b88e748e72a6d58ef1543bd))
- send refresh token request in snake_case ([a86a3ad](https://github.com/rixlhq/rixl-js/commit/a86a3ad9ebcfcd8dc6448051d8bd8b8a7f1b2d47))
- send register request in snake_case and read response directly ([41ab1bf](https://github.com/rixlhq/rixl-js/commit/41ab1bfb67c24badf5d8f071bf8ddbfccee05d6f))
- update register endpoint to match backend ([ccc4b64](https://github.com/rixlhq/rixl-js/commit/ccc4b648d803a6201ac2f0c2874269fa48496f7e))
- use provider enum values for social connect/disconnect ([edab6d4](https://github.com/rixlhq/rixl-js/commit/edab6d46b58ffc12bb4159a22395d397bb7365ef))

## [0.6.1](https://github.com/rixlhq/rixl-js/compare/v0.6.0...v0.6.1) (2026-07-09)

### Bug Fixes

- publish @rixl/sdk to npm via CI with trusted publishing ([99b790c](https://github.com/rixlhq/rixl-js/commit/99b790cf85a2c3af7456a551fe3857f5a66d231a))

## [0.6.0](https://github.com/rixlhq/rixl-js/compare/v0.5.0...v0.6.0) (2026-07-09)

### Features

- change publish to github scope ([9eb821e](https://github.com/rixlhq/rixl-js/commit/9eb821ef6728de1dd61b88ece5858657098fc38d))

## [0.5.0](https://github.com/rixlhq/rixl-js/compare/v0.4.1...v0.5.0) (2026-07-08)

### Features

- finish adding auth to sdk ([aa9adf2](https://github.com/rixlhq/rixl-js/commit/aa9adf286affc8f19ed3b1e736c2ba623ca9fcd3))
- **repo:** add @rixlhq/auth-lib-react as packages/react ([15327eb](https://github.com/rixlhq/rixl-js/commit/15327eb35c21e685d9c2a9aa0318c8fcec916261))
- **repo:** wire workspace deps, tooling, and shared SDK client with token interceptor ([6a6491f](https://github.com/rixlhq/rixl-js/commit/6a6491ffbbd8ec6997f04163b3363f797e1c44ed))
- **sdk:** add auth runtime dependencies ([2a9ef5e](https://github.com/rixlhq/rixl-js/commit/2a9ef5e6bd6acdb464a0d08716eb42ddaa1b61b9))
- **sdk:** add beginPasskeyLogin function ([cce04ec](https://github.com/rixlhq/rixl-js/commit/cce04ec4b6d878393a4b64849666663c8b317378))
- **sdk:** add beginPasskeyRegistration function ([12f04d1](https://github.com/rixlhq/rixl-js/commit/12f04d1c52d9004027478b5718306a783ddcac9d))
- **sdk:** add deletePasskey function ([a31c0a7](https://github.com/rixlhq/rixl-js/commit/a31c0a7766a0efbd19f984b97abb7d7d57c88575))
- **sdk:** add finishPasskeyRegistration function ([a7a83de](https://github.com/rixlhq/rixl-js/commit/a7a83de6521f70f8f6eaecba3ea79b0df345320d))
- **sdk:** add listPasskeys function for passkey management ([4590a8c](https://github.com/rixlhq/rixl-js/commit/4590a8c7ad2cd2bf78270a235989c3b5238ccbba))
- **sdk:** add renamePasskey function ([6529643](https://github.com/rixlhq/rixl-js/commit/6529643db65b83dd8e8fd3beb0a482651dee451b))
- **sdk:** curate public surface, hide internal billing ops ([0c40481](https://github.com/rixlhq/rixl-js/commit/0c4048195e0ddc2cc317a748615d52617e9dc754))
- **sdk:** regenerate @rixl/sdk from RIXL API Gateway spec ([73c2059](https://github.com/rixlhq/rixl-js/commit/73c2059a682d83c93b0a2c0b6d888a811bfb66af))

### Bug Fixes

- **auth:** align auth function schemas with updated swagger spec ([97455ed](https://github.com/rixlhq/rixl-js/commit/97455edc5e6353661ea89f09ad635e975cb259a8))
- **auth:** align SDK call schemas with swagger definitions ([f2f552d](https://github.com/rixlhq/rixl-js/commit/f2f552dd0000698000a5210e651dcc3f5ca3803a))
- fix build error ([03991c4](https://github.com/rixlhq/rixl-js/commit/03991c4d1af8994dfe036d6e58c35cef037b0fc7))
- passkey ([f157803](https://github.com/rixlhq/rixl-js/commit/f1578038700e46cf15f1f6a00571036b66994946))
- regenerated sdk ([10de668](https://github.com/rixlhq/rixl-js/commit/10de6681db9db3a004935272975c3c99e9e0b2cf))
- **sdk:** add type modifiers to auth imports for rolldown compatibility ([d99a39a](https://github.com/rixlhq/rixl-js/commit/d99a39a9316c9da80d4aac5d39a61d56de874eb7))
- update release-please ([dc058cd](https://github.com/rixlhq/rixl-js/commit/dc058cde3df3db7d7cd304315049904f2b5b7758))
- update release-please ([a44b130](https://github.com/rixlhq/rixl-js/commit/a44b1300196083780da4ee3b2fed1ec1c474cfce))
- use the right input for sdk gen ([d27c77f](https://github.com/rixlhq/rixl-js/commit/d27c77f29de2a264ddfdee8db49013efac8919be))

## [0.4.1](https://github.com/rixlhq/rixl-js/compare/sdk-v0.5.0...sdk-v0.4.1) (2026-07-08)

### Features

- add example scripts and auth providers for RIXL API ([a4b9670](https://github.com/rixlhq/rixl-js/commit/a4b967010f3110a025e4c016495962fe8f783de2))
- add LICENSE file and update package.json to include license info ([b95c5fa](https://github.com/rixlhq/rixl-js/commit/b95c5fa09bfd656df06e103903d4728cbb5136e0))
- add sdk [#86](https://github.com/rixlhq/rixl-js/issues/86)ewyy49g ([f229df7](https://github.com/rixlhq/rixl-js/commit/f229df79b591975f90662d95e1f6f25e9bbd494e))
- consolidate typescript sdk into js sdk ([ec5a68d](https://github.com/rixlhq/rixl-js/commit/ec5a68df3b22d90160343d0b38c14e9478244e1e))
- finish adding auth to sdk ([aa9adf2](https://github.com/rixlhq/rixl-js/commit/aa9adf286affc8f19ed3b1e736c2ba623ca9fcd3))
- generate SDK with hey api gen ([c280a92](https://github.com/rixlhq/rixl-js/commit/c280a92e89d1c49868bc221883f543993fa5cb2a))
- get rid of kiota sdk ([0761ec7](https://github.com/rixlhq/rixl-js/commit/0761ec733487a44908bd07510f1e4d07633cc4b4))
- introduce @rixl/sdk package (renamed from @rixl/rixl) ([60598e6](https://github.com/rixlhq/rixl-js/commit/60598e6c79644c9b4867045b9c6b0323ddf16e46))
- package name is "rixl" ([0e4cb34](https://github.com/rixlhq/rixl-js/commit/0e4cb348a840c16099949b4b4f265d3542996fc1))
- **repo:** add @rixlhq/auth-lib-react as packages/react ([15327eb](https://github.com/rixlhq/rixl-js/commit/15327eb35c21e685d9c2a9aa0318c8fcec916261))
- **repo:** wire workspace deps, tooling, and shared SDK client with token interceptor ([6a6491f](https://github.com/rixlhq/rixl-js/commit/6a6491ffbbd8ec6997f04163b3363f797e1c44ed))
- restructure examples ([cdf2605](https://github.com/rixlhq/rixl-js/commit/cdf2605b70fb7bfbbd2129cee8f9f5cca2a021cf))
- **sdk:** add auth runtime dependencies ([2a9ef5e](https://github.com/rixlhq/rixl-js/commit/2a9ef5e6bd6acdb464a0d08716eb42ddaa1b61b9))
- **sdk:** add beginPasskeyLogin function ([cce04ec](https://github.com/rixlhq/rixl-js/commit/cce04ec4b6d878393a4b64849666663c8b317378))
- **sdk:** add beginPasskeyRegistration function ([12f04d1](https://github.com/rixlhq/rixl-js/commit/12f04d1c52d9004027478b5718306a783ddcac9d))
- **sdk:** add deletePasskey function ([a31c0a7](https://github.com/rixlhq/rixl-js/commit/a31c0a7766a0efbd19f984b97abb7d7d57c88575))
- **sdk:** add finishPasskeyRegistration function ([a7a83de](https://github.com/rixlhq/rixl-js/commit/a7a83de6521f70f8f6eaecba3ea79b0df345320d))
- **sdk:** add listPasskeys function for passkey management ([4590a8c](https://github.com/rixlhq/rixl-js/commit/4590a8c7ad2cd2bf78270a235989c3b5238ccbba))
- **sdk:** add renamePasskey function ([6529643](https://github.com/rixlhq/rixl-js/commit/6529643db65b83dd8e8fd3beb0a482651dee451b))
- **sdk:** curate public surface, hide internal billing ops ([0c40481](https://github.com/rixlhq/rixl-js/commit/0c4048195e0ddc2cc317a748615d52617e9dc754))
- **sdk:** regenerate @rixl/sdk from RIXL API Gateway spec ([73c2059](https://github.com/rixlhq/rixl-js/commit/73c2059a682d83c93b0a2c0b6d888a811bfb66af))
- **sdk:** regenerate based on latest OpenAPI spec ([b7060b5](https://github.com/rixlhq/rixl-js/commit/b7060b5ea50f93eb86be7b9fa0a7289aec79c53a))
- **sdk:** regenerate based on latest OpenAPI spec ([e0cc5ed](https://github.com/rixlhq/rixl-js/commit/e0cc5edd91455e5043c63957e308985823941cd1))

### Bug Fixes

- align release workflow with videosdk (OIDC & Node 25) ([d01d940](https://github.com/rixlhq/rixl-js/commit/d01d94004d9929f9eee7ba89f0839cd92ebd21f1))
- **auth:** align auth function schemas with updated swagger spec ([97455ed](https://github.com/rixlhq/rixl-js/commit/97455edc5e6353661ea89f09ad635e975cb259a8))
- **auth:** align SDK call schemas with swagger definitions ([f2f552d](https://github.com/rixlhq/rixl-js/commit/f2f552dd0000698000a5210e651dcc3f5ca3803a))
- bump sdk version to 0.2.0 ([8245cf2](https://github.com/rixlhq/rixl-js/commit/8245cf2898e78ca28c4546047b5dc58918ca6b75))
- do not format automatically after hey gen ([84e74e6](https://github.com/rixlhq/rixl-js/commit/84e74e63d5d17561e9df7b0a47c218442b476b3b))
- drop skip-github-release — also skips the tag/publish flow ([3ad815b](https://github.com/rixlhq/rixl-js/commit/3ad815b8d769744abce86ca4c50e43d87ed4bdfc))
- fix build error ([03991c4](https://github.com/rixlhq/rixl-js/commit/03991c4d1af8994dfe036d6e58c35cef037b0fc7))
- minimal supported node version is Node 22 LTS release ([f4341eb](https://github.com/rixlhq/rixl-js/commit/f4341eb1db1b0c151a1a348239dbe5918703b47c))
- passkey ([f157803](https://github.com/rixlhq/rixl-js/commit/f1578038700e46cf15f1f6a00571036b66994946))
- proper release please setup ([cdc508d](https://github.com/rixlhq/rixl-js/commit/cdc508d92b37db5d8e2c69b4b45d979250275295))
- regenerated sdk ([10de668](https://github.com/rixlhq/rixl-js/commit/10de6681db9db3a004935272975c3c99e9e0b2cf))
- **release:** proper command for release ([02ad23b](https://github.com/rixlhq/rixl-js/commit/02ad23b367409f39d5423951cf262fb20f399635))
- **sdk:** add type modifiers to auth imports for rolldown compatibility ([d99a39a](https://github.com/rixlhq/rixl-js/commit/d99a39a9316c9da80d4aac5d39a61d56de874eb7))
- **sdk:** release public createClient export ([86233bc](https://github.com/rixlhq/rixl-js/commit/86233bc89700cfcbf8ef1fb2e0b0e2755c1d260a))
- switch to bun for building ([34f1bd1](https://github.com/rixlhq/rixl-js/commit/34f1bd16724b4e1636cacfbd2b7e790930fae90c))
- track sdk/ in release-please and force sequential patch bumps in pre-1.0 ([7e3dcb1](https://github.com/rixlhq/rixl-js/commit/7e3dcb164cd139311bcd804fc54182e7862bb0e5))
- update package name in README to reflect correct sdk version ([7c69e53](https://github.com/rixlhq/rixl-js/commit/7c69e53e4fead00d860c44b5422e74448b184525))
- update package name to @rixl/js ([7a19e78](https://github.com/rixlhq/rixl-js/commit/7a19e784c791007d2090ee42806247f350ab95cc))
- updated readme for hey generator ([ba82766](https://github.com/rixlhq/rixl-js/commit/ba82766254983163feeade232f685ba25353ada0))
- upgrade actions to avoid node 20 deprecation ([42febc6](https://github.com/rixlhq/rixl-js/commit/42febc62f9171fcecbdb6eba5ef0751ddf1b4b1b))
- use NPM_TOKEN secret for publishing ([19c4af8](https://github.com/rixlhq/rixl-js/commit/19c4af8d26ae91ec4403998d6d9b239eb90d62b9))
- use the right input for sdk gen ([d27c77f](https://github.com/rixlhq/rixl-js/commit/d27c77f29de2a264ddfdee8db49013efac8919be))

## [0.4.1](https://github.com/rixlhq/rixl-js/compare/v0.4.0...v0.4.1) (2026-05-07)

### Bug Fixes

- **sdk:** release public createClient export ([86233bc](https://github.com/rixlhq/rixl-js/commit/86233bc89700cfcbf8ef1fb2e0b0e2755c1d260a))

## [0.4.0](https://github.com/rixlhq/rixl-js/compare/v0.3.0...v0.4.0) (2026-05-07)

### Features

- **sdk:** regenerate based on latest OpenAPI spec ([b7060b5](https://github.com/rixlhq/rixl-js/commit/b7060b5ea50f93eb86be7b9fa0a7289aec79c53a))

### Bug Fixes

- minimal supported node version is Node 22 LTS release ([f4341eb](https://github.com/rixlhq/rixl-js/commit/f4341eb1db1b0c151a1a348239dbe5918703b47c))

## [0.3.0](https://github.com/rixlhq/rixl-js/compare/v0.2.2...v0.3.0) (2026-05-06)

### Features

- **sdk:** regenerate based on latest OpenAPI spec ([e0cc5ed](https://github.com/rixlhq/rixl-js/commit/e0cc5edd91455e5043c63957e308985823941cd1))

### Bug Fixes

- do not format automatically after hey gen ([84e74e6](https://github.com/rixlhq/rixl-js/commit/84e74e63d5d17561e9df7b0a47c218442b476b3b))

## [0.2.2](https://github.com/rixlhq/rixl-js/compare/v0.2.1...v0.2.2) (2026-05-06)

### Bug Fixes

- proper release please setup ([cdc508d](https://github.com/rixlhq/rixl-js/commit/cdc508d92b37db5d8e2c69b4b45d979250275295))
- updated readme for hey generator ([ba82766](https://github.com/rixlhq/rixl-js/commit/ba82766254983163feeade232f685ba25353ada0))

## [0.2.1](https://github.com/rixlhq/rixl-js/compare/v0.2.0...v0.2.1) (2026-05-06)

### Features

- add LICENSE file and update package.json to include license info ([b95c5fa](https://github.com/rixlhq/rixl-js/commit/b95c5fa09bfd656df06e103903d4728cbb5136e0))
- add sdk [#86](https://github.com/rixlhq/rixl-js/issues/86)ewyy49g ([f229df7](https://github.com/rixlhq/rixl-js/commit/f229df79b591975f90662d95e1f6f25e9bbd494e))
- consolidate typescript sdk into js sdk ([ec5a68d](https://github.com/rixlhq/rixl-js/commit/ec5a68df3b22d90160343d0b38c14e9478244e1e))
- get rid of kiota sdk ([0761ec7](https://github.com/rixlhq/rixl-js/commit/0761ec733487a44908bd07510f1e4d07633cc4b4))
- introduce @rixl/sdk package (renamed from @rixl/rixl) ([60598e6](https://github.com/rixlhq/rixl-js/commit/60598e6c79644c9b4867045b9c6b0323ddf16e46))
- package name is "rixl" ([0e4cb34](https://github.com/rixlhq/rixl-js/commit/0e4cb348a840c16099949b4b4f265d3542996fc1))
