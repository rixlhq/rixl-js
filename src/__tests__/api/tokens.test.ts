/**
 * Which token responses a tab may adopt (openspec: org-token-context): a
 * rotation only for the sign-in and tab scope that asked for it, and a
 * limited-access flow only into the sign-in its own token names.
 */
import {describe, it, expect, beforeEach, afterEach, vi} from "vite-plus/test";
import {ACCESS_LIFETIME_SECONDS, PERSONAL_ORG, createFakeAuth, orgOf} from "../setup/fake-auth";
import {openTab, type Tab} from "../setup/tabs";
import {createMockJWT} from "../utils/test-helpers";

const mocks = vi.hoisted(() => ({refresh: vi.fn(), apiTypes: undefined as unknown}));

vi.mock("../../auth/api/types", async (importOriginal) => (mocks.apiTypes ??= await importOriginal()));
vi.mock("../../generated/sdk.gen", () => ({authV1TokenServiceRefreshToken: mocks.refresh}));

type TokenResponse = {access_token?: string; refresh_token?: string; expires_in?: number};

let server: ReturnType<typeof createFakeAuth>;

const signIn = async () => {
  const tab = await openTab();
  tab.use().persistSignInTokens(server.signIn());
  return tab;
};

const respondWith = (tokens: TokenResponse | null) => vi.fn(async (_headers: Record<string, string>) => ({tokens}));

const reissue = (tab: Tab, request: ReturnType<typeof respondWith>, options?: {allowLimited?: boolean}) =>
  tab.use().reissueTokens(request, (response) => response.tokens, options);

const heldTokens = async (tab: Tab) => ({access: await tab.use().getToken(), refresh: tab.use().refreshToken.get()});

beforeEach(() => {
  vi.useFakeTimers({toFake: ["Date"]});
  vi.stubGlobal("BroadcastChannel", undefined);
  server = createFakeAuth();
  mocks.refresh.mockReset().mockImplementation(server.refresh);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("reissueTokens", () => {
  it("sends the tab's access token and adopts the reissued tokens", async () => {
    const tab = await signIn();
    const bearer = await tab.use().getToken();
    const next = server.reissue(PERSONAL_ORG);
    const request = respondWith(next);

    await expect(reissue(tab, request)).resolves.toEqual({response: {tokens: next}, applied: true});

    expect(request).toHaveBeenCalledExactlyOnceWith({Authorization: `Bearer ${bearer}`});
    expect(await heldTokens(tab)).toEqual({access: next.access_token, refresh: next.refresh_token});
  });

  it.each([
    ["no tokens", null],
    ["no access token", {refresh_token: "refresh-new", expires_in: ACCESS_LIFETIME_SECONDS}],
    ["no refresh token", {access_token: "access-new", expires_in: ACCESS_LIFETIME_SECONDS}],
    ["no lifetime", {access_token: "access-new", refresh_token: "refresh-new"}],
  ])("returns the response unapplied and keeps the tab's tokens when it has %s", async (_case, tokens) => {
    const tab = await signIn();
    const before = await heldTokens(tab);

    await expect(reissue(tab, respondWith(tokens))).resolves.toEqual({response: {tokens}, applied: false});

    expect(await heldTokens(tab)).toEqual(before);
  });

  it("keeps the tab's tokens when the response is for another org", async () => {
    const tab = await signIn();
    const before = await heldTokens(tab);

    const result = await reissue(tab, respondWith(server.reissue("org-other")));

    expect(result.applied).toBe(false);
    expect((await heldTokens(tab)).access).toBe(before.access);
  });

  it("refuses without an access token, before sending anything", async () => {
    const tab = await openTab();
    const request = respondWith(server.reissue(PERSONAL_ORG));

    await expect(reissue(tab, request)).rejects.toMatchObject({
      name: "ApiError",
      status: 401,
      message: "No access token available for reissuing tokens",
    });
    expect(request).not.toHaveBeenCalled();
  });

  it("refuses when another sign-in replaces the tab's while it waits for the lock", async () => {
    const granted = Promise.withResolvers<void>();
    const lock = vi.fn(async (_name: string, _options: unknown, task: () => Promise<unknown>) => {
      await granted.promise;
      return task();
    });
    vi.stubGlobal("navigator", {locks: {request: lock}});
    const first = await signIn();
    const second = await openTab();
    const request = respondWith(server.reissue(PERSONAL_ORG));

    const pending = reissue(first, request);
    const result = pending.catch((error: unknown) => error);
    await vi.waitFor(() => expect(lock).toHaveBeenCalledOnce());
    second.use().persistSignInTokens(server.signIn("user-2"));
    first.use();
    granted.resolve();

    expect(await result).toMatchObject({status: 401, message: "The sign-in changed before reissuing tokens"});
    expect(request).not.toHaveBeenCalled();
  });
});

describe("persistRotatedTokens", () => {
  const scopeOf = (tab: Tab, overrides: {orgId?: string; tabOrg?: string; explicitSelection?: boolean} = {}) => {
    const orgId = overrides.orgId ?? tab.use().tabOrgId.get()!;
    return {signIn: tab.use().signInMarker.get(), orgId, tabOrg: orgId, ...overrides};
  };

  it("rejects a token from another sign-in and keeps the tab's tokens", async () => {
    const tab = await signIn();
    await tab.use().getToken();
    const before = await heldTokens(tab);
    const foreign = {
      ...server.reissue(PERSONAL_ORG),
      access_token: createMockJWT({id: "user-1", sign_in_id: "sign-in-other", org_id: PERSONAL_ORG}),
    };

    expect(tab.use().persistRotatedTokens(foreign, scopeOf(tab))).toBe("unexpected-token");
    expect(await heldTokens(tab)).toEqual(before);
  });

  it("rejects a token without org claims", async () => {
    const tab = await signIn();
    await tab.use().getToken();
    const garbled = {...server.reissue(PERSONAL_ORG), access_token: "not-a-jwt"};

    expect(tab.use().persistRotatedTokens(garbled, scopeOf(tab))).toBe("unexpected-token");
  });

  it("keeps only the refresh token of a token for another org", async () => {
    const tab = await signIn();
    const access = await tab.use().getToken();
    const other = server.reissue("org-other");

    expect(tab.use().persistRotatedTokens(other, scopeOf(tab, {orgId: PERSONAL_ORG}))).toBe("unexpected-token");
    expect(await heldTokens(tab)).toEqual({access, refresh: other.refresh_token});
  });

  it("keeps only the refresh token when the tab moved to another org meanwhile", async () => {
    const tab = await signIn();
    await tab.use().selectOrganization("org-b");
    const access = await tab.use().getToken();
    const late = server.reissue(PERSONAL_ORG);

    expect(tab.use().persistRotatedTokens(late, scopeOf(tab, {orgId: PERSONAL_ORG}))).toBe("org-changed");
    expect(await heldTokens(tab)).toEqual({access, refresh: late.refresh_token});
  });

  describe("an explicit selection after leaving an org", () => {
    const leftOrgB = async () => {
      const tab = await signIn();
      await tab.use().selectOrganization("org-b");
      tab.use().leaveTabOrg("org-b", tab.use().signInMarker.get());
      return tab;
    };

    it("adopts the selected org's token", async () => {
      const tab = await leftOrgB();
      const next = server.reissue("org-c");

      expect(tab.use().persistRotatedTokens(next, scopeOf(tab, {orgId: "org-c", tabOrg: "org-b", explicitSelection: true}))).toBe(
        "applied"
      );
      expect(orgOf(await tab.use().getToken())).toBe("org-c");
    });

    it("does not adopt it without the explicit selection", async () => {
      const tab = await leftOrgB();

      expect(tab.use().persistRotatedTokens(server.reissue("org-c"), scopeOf(tab, {orgId: "org-c", tabOrg: "org-b"}))).toBe("org-changed");
    });

    it("does not adopt a token for the org it left", async () => {
      const tab = await leftOrgB();

      expect(
        tab.use().persistRotatedTokens(server.reissue("org-b"), scopeOf(tab, {orgId: "org-b", tabOrg: "org-b", explicitSelection: true}))
      ).toBe("org-changed");
    });

    it("does not adopt it once the tab is on another org", async () => {
      const tab = await leftOrgB();
      tab.use().tabOrgId.set("org-d");

      expect(
        tab.use().persistRotatedTokens(server.reissue("org-c"), scopeOf(tab, {orgId: "org-c", tabOrg: "org-b", explicitSelection: true}))
      ).toBe("org-changed");
    });

    it("does not adopt it for a request made from an org the tab did not leave", async () => {
      const tab = await leftOrgB();

      expect(
        tab.use().persistRotatedTokens(server.reissue("org-c"), scopeOf(tab, {orgId: "org-c", tabOrg: "org-a", explicitSelection: true}))
      ).toBe("org-changed");
    });
  });
});

describe("Promoting a limited-access sign-in", () => {
  const LIMITED_CLAIMS = {id: "tg-user", sign_in_id: "limited-sign-in", org_id: PERSONAL_ORG};
  const limitedToken = (claims: Record<string, unknown> = {}) => createMockJWT({...LIMITED_CLAIMS, ...claims});
  const fullTokens = (claims: Record<string, unknown> = {}): TokenResponse => ({
    access_token: createMockJWT({...LIMITED_CLAIMS, jti: "full", ...claims}),
    refresh_token: "refresh-full",
    expires_in: ACCESS_LIFETIME_SECONDS,
  });

  const limitedTab = async (token = limitedToken()) => {
    const tab = await openTab();
    tab.use().setLimitedAccessState(token, "add_email");
    return tab;
  };

  it("stores the full sign-in the limited token was exchanged for", async () => {
    const bearer = limitedToken();
    const tab = await limitedTab(bearer);
    const tokens = fullTokens();
    const request = respondWith(tokens);

    await expect(reissue(tab, request, {allowLimited: true})).resolves.toEqual({response: {tokens}, applied: true});

    expect(request).toHaveBeenCalledExactlyOnceWith({Authorization: `Bearer ${bearer}`});
    expect(await heldTokens(tab)).toEqual({access: tokens.access_token, refresh: "refresh-full"});
  });

  it.each([
    ["another org", {org_id: "org-other"}],
    ["another user", {id: "other-user"}],
    ["another sign-in", {sign_in_id: "other-sign-in"}],
  ])("does not store tokens for %s", async (_case, claims) => {
    const tab = await limitedTab();

    const {applied} = await reissue(tab, respondWith(fullTokens(claims)), {allowLimited: true});

    expect(applied).toBe(false);
    expect(tab.use().refreshToken.get()).toBeFalsy();
  });

  it("does not store tokens whose access token has no claims", async () => {
    const tab = await limitedTab();

    const {applied} = await reissue(tab, respondWith({...fullTokens(), access_token: "not-a-jwt"}), {allowLimited: true});

    expect(applied).toBe(false);
  });

  it("refuses when another tab started a newer limited-access flow", async () => {
    const tab = await limitedTab();
    const other = await openTab();
    other.use().setLimitedAccessState(limitedToken({jti: "newer"}), "add_email");
    tab.use();
    const request = respondWith(fullTokens());

    await expect(reissue(tab, request, {allowLimited: true})).rejects.toMatchObject({
      status: 401,
      message: "The sign-in changed before reissuing tokens",
    });
    expect(request).not.toHaveBeenCalled();
  });

  it("refuses when the browser holds a full sign-in", async () => {
    const tab = await limitedTab();
    const other = await openTab();
    other.use().persistSignInTokens(server.signIn());
    tab.use();
    const request = respondWith(fullTokens());

    await expect(reissue(tab, request, {allowLimited: true})).rejects.toMatchObject({
      status: 401,
      message: "The sign-in changed before reissuing tokens",
    });
    expect(request).not.toHaveBeenCalled();
  });

  it("discards the tokens when the limited flow ended during the request in a tab that cannot read cookies", async () => {
    vi.spyOn(document, "cookie", "get").mockReturnValue("");
    const tab = await limitedTab();
    const request = vi.fn(async () => {
      tab.use().clearLimitedAccessState();
      return {tokens: fullTokens()};
    });

    const {applied} = await tab.use().reissueTokens(request, (response) => response.tokens, {allowLimited: true});

    expect(applied).toBe(false);
    expect(tab.use().refreshToken.get()).toBeFalsy();
  });

  it("discards the tokens when the limited flow ended during the request", async () => {
    const tab = await limitedTab();
    const request = vi.fn(async () => {
      tab.use().clearLimitedAccessState();
      return {tokens: fullTokens()};
    });

    const {applied} = await tab.use().reissueTokens(request, (response) => response.tokens, {allowLimited: true});

    expect(applied).toBe(false);
    expect(tab.use().refreshToken.get()).toBeFalsy();
  });
});

describe("persistSignInTokens", () => {
  it.each([
    ["nothing", null],
    ["no refresh token", {access_token: createMockJWT({org_id: PERSONAL_ORG}), expires_in: ACCESS_LIFETIME_SECONDS}],
  ])("stores nothing and reports it when given %s", async (_case, tokens) => {
    const tab = await openTab();

    expect(tab.use().persistSignInTokens(tokens)).toBe(false);
    expect(tab.use().refreshToken.get()).toBeFalsy();
    await expect(tab.use().getToken()).resolves.toBeUndefined();
  });

  it("reports storing a complete sign-in", async () => {
    const tab = await openTab();

    expect(tab.use().persistSignInTokens(server.signIn())).toBe(true);
  });
});
