/**
 * The sign-in app hands the browser's sign-in over with takeSession(): read
 * and end it here in one step, never revoking it (openspec: add-session-handoff).
 */
import {describe, it, expect, beforeEach, afterEach, vi} from "vite-plus/test";
import {accessTokenFor, createFakeGateway, createLocks, type GatewayAnswer, type SignInRef} from "../setup/fake-gateway";
import {listenForLogout, openTab} from "../setup/tabs";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  logout: vi.fn(),
  userInfo: vi.fn(),
  apiTypes: undefined as unknown,
}));

vi.mock("../../auth/api/types", async (importOriginal) => (mocks.apiTypes ??= await importOriginal()));
vi.mock("../../generated/sdk.gen", () => ({
  authV1TokenServiceRefreshToken: mocks.refresh,
  authV1TokenServiceLogout: mocks.logout,
  authV1UserServiceGetUserInfo: mocks.userInfo,
}));

const U1S1: SignInRef = {userId: "u1", signInId: "s1"};
const LOCK = "__rixl_auth_refresh:u1:s1";

let gateway: ReturnType<typeof createFakeGateway>;

/** A tab of the sign-in app, signed in as `signIn` with its tokens in memory. */
const signedInTab = async (signIn = U1S1) => {
  const tab = await openTab();
  const pair = gateway.pairFor(signIn);
  tab.use().persistSignInTokens(pair);
  const {takeSession, TakeSessionError} = await import("../../auth/take-session");
  return {tab, pair, takeSession, TakeSessionError, sdk: tab.use()};
};

const clearCookies = () => {
  for (const pair of document.cookie.split(";")) {
    const name = pair.split("=")[0]!.trim();
    if (name) document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  }
};

beforeEach(() => {
  clearCookies();
  vi.useFakeTimers({toFake: ["Date"]});
  gateway = createFakeGateway();
  mocks.refresh.mockReset().mockImplementation(gateway.refresh);
  mocks.logout.mockReset().mockResolvedValue({data: {}});
  mocks.userInfo.mockReset().mockResolvedValue({data: {permissions: []}});
  vi.stubGlobal("navigator", {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("takeSession", () => {
  it("returns the tokens and ends the sign-in in one step", async () => {
    const {pair, takeSession, sdk} = await signedInTab();
    vi.setSystemTime(Date.now() + 100_500);

    await expect(takeSession()).resolves.toEqual({accessToken: pair.access_token, refreshToken: pair.refresh_token, expiresIn: 799});

    expect(sdk.refreshToken.get()).toBeFalsy();
    expect(sdk.isLogged.get()).toBe(false);
    expect(document.cookie).not.toContain(pair.refresh_token);
    expect(document.cookie).not.toContain("u1:s1");
  });

  it("resolves null, not sign-in-changed, for a second call made while the first was handing it over", async () => {
    const {pair, takeSession} = await signedInTab();

    const results = await Promise.allSettled([takeSession(), takeSession()]);

    expect(results).toEqual([
      {status: "fulfilled", value: expect.objectContaining({refreshToken: pair.refresh_token})},
      {status: "fulfilled", value: null},
    ]);
  });

  it("returns null when signed out", async () => {
    await openTab();
    const {takeSession} = await import("../../auth/take-session");

    await expect(takeSession()).resolves.toBeNull();
  });

  it("returns null in a requires_action state", async () => {
    const tab = await openTab();
    tab.use().setLimitedAccessState(accessTokenFor(U1S1), "add_email");
    const {takeSession} = await import("../../auth/take-session");

    await expect(takeSession()).resolves.toBeNull();
  });

  it("never calls logout and announces nothing to other tabs", async () => {
    const listener = listenForLogout();
    const {takeSession} = await signedInTab();
    vi.useRealTimers();

    await takeSession();

    expect(mocks.logout).not.toHaveBeenCalled();
    expect(await listener.announced()).toEqual([]);
    listener.close();
  });

  it("refreshes first in a tab that holds only the cookies", async () => {
    const {pair} = await signedInTab();
    gateway.answer(pair.refresh_token, {pair: U1S1});
    const reloaded = await openTab();
    const {takeSession} = await import("../../auth/take-session");

    const session = await takeSession();

    expect(session?.refreshToken).toBe("rotated-2");
    expect(reloaded.use().refreshToken.get()).toBeFalsy();
  });

  it("waits for a refresh in flight in this tab", async () => {
    const {pair} = await signedInTab();
    const answered = Promise.withResolvers<GatewayAnswer>();
    gateway.answer(pair.refresh_token, {held: answered.promise});
    const reloaded = await openTab();
    const {takeSession} = await import("../../auth/take-session");
    const inFlight = reloaded.use().getToken();

    const taken = takeSession();
    answered.resolve({pair: U1S1});
    await inFlight;

    await expect(taken).resolves.toMatchObject({refreshToken: "rotated-2"});
    expect(gateway.requests).toHaveLength(1);
  });

  it("reads behind another tab's refresh under the sign-in's lock", async () => {
    const {locks, hold} = createLocks();
    vi.stubGlobal("navigator", {locks});
    const {pair, takeSession} = await signedInTab();
    const release = hold(LOCK);
    let settled = false;
    const taken = takeSession().finally(() => (settled = true));

    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(settled).toBe(false);
    release();

    await expect(taken).resolves.toMatchObject({refreshToken: pair.refresh_token});
  });

  it("rejects with lock-timeout after 10 seconds without clearing", async () => {
    vi.useFakeTimers();
    const {locks, hold} = createLocks();
    vi.stubGlobal("navigator", {locks});
    const {pair, takeSession, sdk} = await signedInTab();
    hold(LOCK);

    const taken = takeSession();
    const outcome = expect(taken).rejects.toMatchObject({name: "TakeSessionError", reason: "lock-timeout"});
    await vi.advanceTimersByTimeAsync(10_000);
    await outcome;

    expect(sdk.refreshToken.get()).toBe(pair.refresh_token);
  });

  it("runs unlocked without navigator.locks", async () => {
    vi.stubGlobal("navigator", undefined);
    const {takeSession} = await signedInTab();

    await expect(takeSession()).resolves.not.toBeNull();
  });

  it("rejects with left-org when the tab left its org", async () => {
    const {takeSession, sdk} = await signedInTab();
    sdk.leaveTabOrg("org-personal", "u1:s1");

    await expect(takeSession()).rejects.toMatchObject({reason: "left-org"});
    expect(sdk.refreshToken.get()).toBeTruthy();
  });

  it("rejects with sign-in-changed when the sign-in changed after getToken(), and a second call succeeds", async () => {
    const {takeSession, sdk} = await signedInTab();
    const getToken = sdk.getToken;
    const auth = await import("../../auth/authStore");
    const spy = vi.spyOn(auth, "getToken").mockImplementationOnce(async () => {
      const token = await getToken();
      sdk.persistSignInTokens(gateway.pairFor({userId: "u1", signInId: "s2"}));
      return token;
    });

    await expect(takeSession()).rejects.toMatchObject({reason: "sign-in-changed"});
    spy.mockRestore();
    await expect(takeSession()).resolves.toMatchObject({accessToken: expect.any(String)});
  });

  it("rejects with not-personal-org for an access token outside the personal org, twice", async () => {
    const {takeSession, sdk} = await signedInTab();
    sdk.setTokens(accessTokenFor({...U1S1, orgId: "org-team"}), sdk.refreshToken.get()!, 900);

    await expect(takeSession()).rejects.toMatchObject({reason: "not-personal-org"});
    await expect(takeSession()).rejects.toMatchObject({reason: "not-personal-org"});
    expect(sdk.refreshToken.get()).toBeTruthy();
  });

  it("passes on a refused refresh, after which a second call resolves null", async () => {
    await signedInTab();
    vi.useRealTimers();
    await openTab();
    const {takeSession} = await import("../../auth/take-session");

    await expect(takeSession()).rejects.toMatchObject({status: 401});
    await expect(takeSession()).resolves.toBeNull();
  });

  it("rejects with token-expired when another tab's refresh landed while this one waited, and a second call succeeds", async () => {
    const {locks, hold} = createLocks();
    vi.stubGlobal("navigator", {locks});
    const {takeSession, sdk} = await signedInTab();
    const release = hold(LOCK);
    const taken = takeSession();
    await new Promise((resolve) => setTimeout(resolve, 0));

    // Another tab's rotation lands while it holds the lock, and this tab's access token runs out meanwhile.
    document.cookie = "__rixl_auth_refreshToken=rotated-elsewhere; path=/";
    vi.setSystemTime(Date.now() + 901_000);
    release();

    await expect(taken).rejects.toMatchObject({reason: "token-expired"});
    expect(sdk.refreshToken.get()).toBe("rotated-elsewhere");
    gateway.answer("rotated-elsewhere", {pair: U1S1});
    await expect(takeSession()).resolves.toMatchObject({refreshToken: expect.stringMatching(/^rotated-\d+$/)});
  });

  it("leaves nothing for another tab of the sign-in app to refresh", async () => {
    const {takeSession} = await signedInTab();
    const other = await openTab();
    const {takeSession: takeInOther} = await import("../../auth/take-session");

    await takeSession();

    expect(await other.use().getToken()).toBeUndefined();
    await expect(takeInOther()).resolves.toBeNull();
    expect(gateway.requests).toEqual([]);
  });

  it("carries no token in its errors", async () => {
    const {pair, takeSession, sdk} = await signedInTab();
    sdk.setTokens(accessTokenFor({...U1S1, orgId: "org-team"}), pair.refresh_token, 900);

    const error = await takeSession().catch((caught: unknown) => caught as Error);

    expect(String(error.message)).not.toContain(pair.refresh_token);
    expect(JSON.stringify(error)).not.toContain(pair.refresh_token);
  });
});
