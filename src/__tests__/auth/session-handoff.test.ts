/**
 * A session handed over in the URL fragment is verified by the gateway during
 * startup, and only the gateway's answer is stored (openspec: add-session-handoff).
 */
import {describe, it, expect, beforeEach, afterEach, vi} from "vite-plus/test";
import {accessTokenFor, createFakeGateway, createLocks, type GatewayAnswer, type SignInRef} from "../setup/fake-gateway";
import {resetSharedRuntime} from "../setup/shared-runtime-reset";
import {createTabStorage, openTab} from "../setup/tabs";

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
const U1S2: SignInRef = {userId: "u1", signInId: "s2"};
const U2S9: SignInRef = {userId: "u2", signInId: "s9"};

let gateway: ReturnType<typeof createFakeGateway>;

const fragment = (signIn: SignInRef, rt: string, extra = "") =>
  `#rixl_handoff=1&rixl_at=${accessTokenFor(signIn)}&rixl_rt=${encodeURIComponent(rt)}&rixl_exp=900${extra}`;

/** Loads a page of the target app at `url`, as a fresh tab of the same browser. */
const loadPage = async (url: string | undefined, {acceptHandoff = true} = {}) => {
  if (url !== undefined) window.history.replaceState(null, "", url);
  resetSharedRuntime();
  vi.resetModules();
  vi.stubGlobal("sessionStorage", createTabStorage());
  const {initClient} = await import("../../auth/init");
  const auth = await import("../../auth/authStore");
  const {handoff} = await import("../../auth/handoff");
  const cookies = await import("../../auth/sign-in-cookies");
  const org = await import("../../auth/tab-org");
  const connected = initClient({apiUrl: "https://api.example.com", acceptHandoff});
  return {connected, auth, handoff, cookies, org};
};

/** Signs the browser in as `signIn`, as an interactive sign-in in another tab would. */
const holdSignIn = async (signIn: SignInRef) => {
  const tab = await openTab();
  const pair = gateway.pairFor(signIn);
  tab.use().persistSignInTokens(pair);
  return pair.refresh_token;
};

const clearCookies = () => {
  for (const pair of document.cookie.split(";")) {
    const name = pair.split("=")[0]!.trim();
    if (name) document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  }
};

beforeEach(() => {
  clearCookies();
  gateway = createFakeGateway();
  mocks.refresh.mockReset().mockImplementation(gateway.refresh);
  mocks.logout.mockReset().mockResolvedValue({data: {}});
  mocks.userInfo.mockReset().mockResolvedValue({data: {permissions: []}});
  vi.stubGlobal("navigator", {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a tab with no sign-in", () => {
  it("stores the gateway's pair before connect() resolves", async () => {
    gateway.answer("rt-handed", {pair: U1S1});
    const page = await loadPage(`/videos?x=1${fragment(U1S1, "rt-handed", "&rixl_signin=1&rixl_passkey=cred-1")}`);

    const token = await page.connected;

    expect(gateway.requests).toEqual([{token: "rt-handed", orgId: "org-personal"}]);
    expect(page.auth.isLogged.get()).toBe(true);
    expect(page.auth.refreshToken.get()).toBe("rotated-1");
    expect(token).toBe(page.auth.accessToken.get());
    expect(page.cookies.signInMarker.get()).toBe("u1:s1");
    expect(page.cookies.personalOrgId.get()).toBe("org-personal");
    expect(page.handoff.get()).toEqual({result: "stored", signedIn: true, passkeyCredentialId: "cred-1"});
    expect(window.location.hash).toBe("");
  });

  it("never stores the fragment's own tokens", async () => {
    gateway.answer("rt-handed", {pair: U1S1});
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed")}`);

    await page.connected;

    expect(page.auth.accessToken.get()).not.toBe(accessTokenFor(U1S1));
    expect(document.cookie).not.toContain("rt-handed");
  });

  it("sets lastActiveOrgId from the response when present", async () => {
    gateway.answer("rt-handed", {pair: U1S1, lastActiveOrgId: "org-team"});
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed")}`);

    await page.connected;

    expect(page.org.lastActiveOrgId.get()).toBe("org-team");
  });

  it("ends a limited requires_action state", async () => {
    gateway.answer("rt-handed", {pair: U1S1});
    window.history.replaceState(null, "", "/");
    const limited = await openTab();
    limited.use().setLimitedAccessState(accessTokenFor(U2S9), "add_email");
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed")}`);

    await page.connected;

    expect(page.handoff.get().result).toBe("stored");
    expect(page.auth.requiresAction.get()).toBeNull();
  });

  it.each<[string, GatewayAnswer[], object]>([
    ["a response for another sign-in", [{pair: U2S9}], {reason: "other-sign-in"}],
    ["a 401", [{status: 401}], {reason: "refused", status: 401}],
    ["a 403", [{status: 403}], {reason: "refused", status: 403}],
    ["a 400", [{status: 400}], {reason: "refused", status: 400}],
    ["a 429", [{status: 429}], {reason: "rate-limited"}],
    ["two 5xx", [{status: 502}, {status: 503}], {reason: "server-error", status: 503}],
    ["two network failures", ["network", "network"], {reason: "network"}],
    ["a limited answer", ["limited"], {reason: "limited"}],
  ])("stores nothing for %s", async (_case, answers, failure) => {
    gateway.answer("rt-handed", ...answers);
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed", "&rixl_signin=1")}`);

    await expect(page.connected).resolves.toBeUndefined();

    expect(page.auth.isLogged.get()).toBe(false);
    expect(page.cookies.signInMarker.get()).toBeUndefined();
    expect(page.handoff.get()).toMatchObject({result: "failed", signedIn: false, ...failure});
    expect(mocks.logout).not.toHaveBeenCalled();
  });

  it("compares id and sign_in_id separately", async () => {
    gateway.answer("rt-handed", {pair: {userId: "u1", signInId: "s1:x"}});
    const page = await loadPage(`/videos${fragment({userId: "u1:s1", signInId: "x"}, "rt-handed")}`);

    await page.connected;

    expect(page.handoff.get()).toMatchObject({result: "failed", reason: "other-sign-in"});
  });

  it.each<[string, GatewayAnswer]>([
    ["a network failure", "network"],
    ["a 5xx", {status: 503}],
  ])("retries once after %s and stores the second answer", async (_case, first) => {
    gateway.answer("rt-handed", first, {pair: U1S1});
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed")}`);

    await page.connected;

    expect(gateway.requestsFor("rt-handed")).toBe(2);
    expect(page.handoff.get().result).toBe("stored");
  });

  it("does not retry a refusal or a 429", async () => {
    gateway.answer("rt-handed", {status: 429}, {pair: U1S1});
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed")}`);

    await page.connected;

    expect(gateway.requestsFor("rt-handed")).toBe(1);
  });

  it("does not delay a refusal", async () => {
    vi.useFakeTimers();
    gateway.answer("rt-handed", {status: 401});
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed")}`);
    let settled = false;
    void page.connected.then(() => (settled = true));

    await vi.advanceTimersByTimeAsync(100);

    expect(settled).toBe(true);
  });

  it("aborts at the deadline and reports a timeout", async () => {
    vi.useFakeTimers();
    gateway.answer("rt-handed", "hang");
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed")}`);
    let settled = false;
    void page.connected.then(() => (settled = true));

    await vi.advanceTimersByTimeAsync(9_999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(settled).toBe(true);
    expect(page.handoff.get()).toMatchObject({result: "failed", reason: "timeout"});
  });

  it("counts a lock held past the deadline as a timeout and sends nothing", async () => {
    vi.useFakeTimers();
    const {locks, hold} = createLocks();
    vi.stubGlobal("navigator", {locks});
    hold("__rixl_auth_refresh:u1:s1");
    gateway.answer("rt-handed", {pair: U1S1});
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed")}`);
    const connected = page.connected;

    await vi.advanceTimersByTimeAsync(10_000);
    await connected;

    expect(gateway.requests).toEqual([]);
    expect(page.handoff.get()).toMatchObject({result: "failed", reason: "timeout"});
  });

  it("reports store-failed when the cookies don't keep the sign-in", async () => {
    gateway.answer("rt-handed", {pair: U1S1});
    window.history.replaceState(null, "", `/videos${fragment(U1S1, "rt-handed")}`);
    // A browser that keeps no cookies, as with cookies blocked for the site.
    Object.defineProperty(document, "cookie", {configurable: true, get: () => "", set: () => undefined});
    const page = await loadPage(undefined);

    await page.connected;
    Reflect.deleteProperty(document, "cookie");

    expect(page.handoff.get()).toMatchObject({result: "failed", reason: "store-failed"});
    expect(page.auth.isLogged.get()).toBe(false);
  });

  it("sends no second refresh for the stored pair", async () => {
    gateway.answer("rt-handed", {pair: U1S1});
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed")}`);

    await page.connected;

    expect(gateway.requests).toHaveLength(1);
  });

  it("lets a provider response in the same URL sign in after the handoff", async () => {
    gateway.answer("rt-handed", {pair: U1S1});
    gateway.answer("tg-init-data", {pair: U2S9});
    const page = await loadPage(`/videos?tgWebAppData=tg-init-data${fragment(U1S1, "rt-handed")}`);

    await page.connected;

    expect(gateway.requests.map((request) => request.token)).toEqual(["rt-handed", "tg-init-data"]);
    expect(page.cookies.signInMarker.get()).toBe("u2:s9");
  });

  it("sends one request when two tabs open the same link", async () => {
    const {locks} = createLocks();
    vi.stubGlobal("navigator", {locks});
    const answered = Promise.withResolvers<GatewayAnswer>();
    gateway.answer("rt-handed", {held: answered.promise});
    // The second tab holds no access token of its own, so its closing refresh rotates the stored one.
    gateway.answer("rotated-1", {pair: U1S1});
    const first = await loadPage(`/videos${fragment(U1S1, "rt-handed")}`);
    const second = await loadPage(`/videos${fragment(U1S1, "rt-handed")}`);

    answered.resolve({pair: U1S1});
    await Promise.all([first.connected, second.connected]);

    expect(gateway.requestsFor("rt-handed")).toBe(1);
    expect(first.handoff.get().result).toBe("stored");
    expect(second.handoff.get().result).toBe("same-sign-in");
  });

  it("does nothing without acceptHandoff", async () => {
    const url = `/videos${fragment(U1S1, "rt-handed")}`;
    const page = await loadPage(url, {acceptHandoff: false});

    await page.connected;

    expect(gateway.requests).toEqual([]);
    expect(window.location.hash).toBe(url.slice("/videos".length));
    expect(page.handoff.get()).toEqual({result: "none", signedIn: false});
  });

  it("is pending until startup settles, and none without a handoff", async () => {
    const page = await loadPage("/videos");
    const before = page.handoff.get().result;

    await page.connected;

    expect(before).toBe("none");
    expect(page.handoff.get()).toEqual({result: "none", signedIn: false});
  });

  it("reports a malformed handoff", async () => {
    const page = await loadPage("/videos#rixl_handoff=1&rixl_rt=rt-handed");

    await page.connected;

    expect(gateway.requests).toEqual([]);
    expect(page.handoff.get()).toMatchObject({result: "failed", reason: "malformed"});
  });

  it("reports an internal failure without rejecting connect()", async () => {
    window.history.replaceState(null, "", `/videos${fragment(U1S1, "rt-handed")}`);
    vi.spyOn(window.history, "replaceState").mockImplementation(() => {
      throw new DOMException("sandboxed", "SecurityError");
    });
    const page = await loadPage(undefined);

    await expect(page.connected).resolves.toBeUndefined();
    expect(page.handoff.get()).toMatchObject({result: "failed", reason: "internal"});
  });

  it("keeps the handoff when connect() runs twice in the same page", async () => {
    gateway.answer("rt-handed", {pair: U1S1});
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed", "&rixl_signin=1")}`);
    const {initClient} = await import("../../auth/init");

    const again = initClient({apiUrl: "https://api.example.com", acceptHandoff: true});
    await Promise.all([page.connected, again]);

    expect(gateway.requestsFor("rt-handed")).toBe(1);
    expect(page.auth.isLogged.get()).toBe(true);
    expect(page.handoff.get()).toEqual({result: "stored", signedIn: true});
  });

  it("keeps a settled outcome through a later connect()", async () => {
    gateway.answer("rt-handed", {pair: U1S1});
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed", "&rixl_passkey=cred-1")}`);
    await page.connected;
    const {initClient} = await import("../../auth/init");

    await initClient({apiUrl: "https://api.example.com", acceptHandoff: true});

    expect(page.handoff.get()).toEqual({result: "stored", signedIn: false, passkeyCredentialId: "cred-1"});
  });

  it("keeps a stored outcome when a malformed link follows in the same page", async () => {
    gateway.answer("rt-handed", {pair: U1S1});
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed", "&rixl_signin=1")}`);
    await page.connected;
    const {initClient} = await import("../../auth/init");
    window.history.replaceState(null, "", "/videos#rixl_handoff=1&rixl_rt=x");

    await initClient({apiUrl: "https://api.example.com", acceptHandoff: true});

    expect(page.handoff.get()).toEqual({result: "stored", signedIn: true});
    expect(window.location.hash).toBe("");
  });

  it("lets a newer handoff's outcome win over an earlier one still out", async () => {
    const answered = Promise.withResolvers<GatewayAnswer>();
    gateway.answer("rt-first", {held: answered.promise});
    gateway.answer("rt-second", {pair: U2S9});
    const page = await loadPage(`/videos${fragment(U1S1, "rt-first")}`);
    const {initClient} = await import("../../auth/init");
    await vi.waitFor(() => expect(gateway.requestsFor("rt-first")).toBe(1));
    window.history.replaceState(null, "", `/videos${fragment(U2S9, "rt-second")}`);

    const second = initClient({apiUrl: "https://api.example.com", acceptHandoff: true});
    answered.resolve({status: 401});
    await Promise.all([page.connected, second]);

    expect(page.handoff.get().result).toBe("stored");
    expect(page.cookies.signInMarker.get()).toBe("u2:s9");
  });

  it("keeps the held sign-in when the cookies don't take the new one", async () => {
    const held = await holdSignIn(U1S1);
    gateway.answer(held, {pair: U1S1});
    gateway.answer("rt-handed", {pair: U1S2});
    window.history.replaceState(null, "", `/videos${fragment(U1S2, "rt-handed")}`);
    let owner: object | null = document;
    while (owner && !Object.getOwnPropertyDescriptor(owner, "cookie")) owner = Object.getPrototypeOf(owner) as object | null;
    const real = Object.getOwnPropertyDescriptor(owner!, "cookie")!;
    // Writes are lost, as when cookies are blocked after the page loaded; reads still work.
    Object.defineProperty(document, "cookie", {configurable: true, get: () => real.get!.call(document), set: () => undefined});
    try {
      const page = await loadPage(undefined);
      await page.connected;
      Reflect.deleteProperty(document, "cookie");

      expect(page.handoff.get()).toMatchObject({result: "failed", reason: "store-failed"});
      expect(page.cookies.signInMarker.get()).toBe("u1:s1");
      expect(page.auth.isLogged.get()).toBe(true);
    } finally {
      Reflect.deleteProperty(document, "cookie");
    }
  });

  it("reports an unusable success response as a server error with no status", async () => {
    mocks.refresh.mockResolvedValueOnce({data: {access_token: accessTokenFor(U1S1)}});
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed")}`);

    await page.connected;

    expect(page.handoff.get()).toEqual({result: "failed", reason: "server-error", status: undefined, signedIn: false});
    expect(page.auth.isLogged.get()).toBe(false);
  });

  it("watches the sign-in with one listener however often startup runs", async () => {
    gateway.answer("rt-handed", {pair: U1S1});
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed")}`);
    await page.connected;
    const {initClient} = await import("../../auth/init");
    window.history.replaceState(null, "", "/videos#rixl_handoff=1&rixl_rt=x");
    await initClient({apiUrl: "https://api.example.com", acceptHandoff: true});

    expect(page.cookies.signInMarker.lc).toBe(1);
  });

  it("resets the outcome when the sign-in ends in the same page", async () => {
    gateway.answer("rt-handed", {pair: U1S1});
    const page = await loadPage(`/videos${fragment(U1S1, "rt-handed", "&rixl_signin=1&rixl_passkey=cred-1")}`);
    await page.connected;

    page.auth.removeTokens();

    expect(page.handoff.get()).toEqual({result: "none", signedIn: false});
  });
});

describe("a tab that holds a sign-in", () => {
  it("sees a sign-in another tab stored after load", async () => {
    gateway.answer("rt-handed", {pair: U2S9});
    const page = loadPage(`/videos${fragment(U2S9, "rt-handed")}`);
    await holdSignIn(U1S1);

    const loaded = await page;
    await loaded.connected.catch(() => undefined);

    expect(gateway.requestsFor("rt-handed")).toBe(0);
    expect(loaded.handoff.get().result).toBe("other-user");
  });

  it("discards another user's handoff without a request", async () => {
    const held = await holdSignIn(U1S1);
    gateway.answer(held, {pair: U1S1});
    const page = await loadPage(`/videos${fragment(U2S9, "rt-handed", "&keep=1&rixl_signin=1")}`);

    await page.connected;

    expect(gateway.requestsFor("rt-handed")).toBe(0);
    expect(page.cookies.signInMarker.get()).toBe("u1:s1");
    expect(window.location.hash).toBe("#keep=1");
    expect(page.handoff.get()).toEqual({result: "other-user", signedIn: false});
  });

  it("stores nothing when a forged token names the held user", async () => {
    const held = await holdSignIn(U1S1);
    gateway.answer(held, {pair: U1S1});
    gateway.answer("attacker-rt", {pair: U2S9});
    const page = await loadPage(`/videos${fragment({userId: "u1", signInId: "forged"}, "attacker-rt")}`);

    await page.connected;

    expect(page.cookies.signInMarker.get()).toBe("u1:s1");
    expect(page.handoff.get()).toMatchObject({result: "failed", reason: "other-sign-in"});
  });

  it("replaces the held sign-in with a verified new one of the same user", async () => {
    await holdSignIn(U1S1);
    gateway.answer("rt-handed", {pair: U1S2});
    const page = await loadPage(`/videos${fragment(U1S2, "rt-handed", "&rixl_signin=1")}`);

    await page.connected;

    expect(page.cookies.signInMarker.get()).toBe("u1:s2");
    expect(page.org.tabOrgId.get()).toBe("org-personal");
    expect(page.handoff.get()).toEqual({result: "stored", signedIn: true});
  });

  it("replaces a dead held sign-in without refreshing it first", async () => {
    const held = await holdSignIn(U1S1);
    gateway.answer("rt-handed", {pair: U1S2});
    const page = await loadPage(`/videos${fragment(U1S2, "rt-handed")}`);

    await page.connected;

    expect(gateway.requestsFor(held)).toBe(0);
    expect(page.auth.isLogged.get()).toBe(true);
    expect(page.cookies.signInMarker.get()).toBe("u1:s2");
  });

  it("stores the new sign-in when another tab finds the held one dead while the request is out", async () => {
    await holdSignIn(U1S1);
    const answered = Promise.withResolvers<GatewayAnswer>();
    gateway.answer("rt-handed", {held: answered.promise});
    const page = await loadPage(`/videos${fragment(U1S2, "rt-handed", "&rixl_signin=1")}`);
    await vi.waitFor(() => expect(gateway.requestsFor("rt-handed")).toBe(1));

    const {deleteRefusedSignIn} = await import("../../auth/sign-in-cookies");
    deleteRefusedSignIn("u1:s1");
    answered.resolve({pair: U1S2});
    await page.connected;

    expect(page.handoff.get()).toEqual({result: "stored", signedIn: true});
    expect(page.cookies.signInMarker.get()).toBe("u1:s2");
  });

  it("reports nothing stored when another sign-in lands before the outcome settles", async () => {
    const answered = Promise.withResolvers<GatewayAnswer>();
    gateway.answer("rt-handed", {held: answered.promise});
    const page = await loadPage(`/videos${fragment(U1S2, "rt-handed", "&rixl_passkey=cred-u1")}`);
    await vi.waitFor(() => expect(gateway.requestsFor("rt-handed")).toBe(1));
    const {persistSignInTokens} = await import("../../auth/api/tokens");
    const stop = page.cookies.signInMarker.listen((marker) => {
      if (marker !== "u1:s2") return;
      stop();
      queueMicrotask(() => persistSignInTokens(gateway.pairFor(U2S9)));
    });

    answered.resolve({pair: U1S2});
    await page.connected.catch(() => undefined);

    expect(page.cookies.signInMarker.get()).toBe("u2:s9");
    expect(page.handoff.get()).toEqual({result: "none", signedIn: false});
  });

  it("stores nothing when another tab signs out while the request is out", async () => {
    const held = await holdSignIn(U1S1);
    const answered = Promise.withResolvers<GatewayAnswer>();
    gateway.answer("rt-handed", {held: answered.promise});
    const page = await loadPage(`/videos${fragment(U1S2, "rt-handed")}`);
    await vi.waitFor(() => expect(gateway.requestsFor("rt-handed")).toBe(1));

    const other = await openTab();
    other.use().removeTokens();
    answered.resolve({pair: U1S2});
    await page.connected.catch(() => undefined);

    expect(gateway.requestsFor(held)).toBe(0);
    expect(page.handoff.get()).toMatchObject({result: "failed", reason: "context-changed"});
  });

  it.each<[string, GatewayAnswer]>([
    ["a network failure", "network"],
    ["a refusal", {status: 401}],
    ["a limited answer", "limited"],
  ])("keeps the held sign-in on %s", async (_case, answer) => {
    const held = await holdSignIn(U1S1);
    gateway.answer(held, {pair: U1S1});
    gateway.answer("rt-handed", answer, answer);
    const page = await loadPage(`/videos${fragment(U1S2, "rt-handed")}`);

    await page.connected;

    expect(page.cookies.signInMarker.get()).toBe("u1:s1");
    expect(page.auth.isLogged.get()).toBe(true);
    expect(page.auth.requiresAction.get()).toBeNull();
    expect(mocks.logout).not.toHaveBeenCalled();
  });

  it("sends nothing for a replay of the held sign-in", async () => {
    const held = await holdSignIn(U1S1);
    gateway.answer(held, {pair: U1S1});
    const page = await loadPage(`/videos${fragment(U1S1, "rt-spent", "&rixl_signin=1")}`);

    await page.connected;

    expect(gateway.requestsFor("rt-spent")).toBe(0);
    expect(page.handoff.get()).toEqual({result: "same-sign-in", signedIn: false});
  });

  it("counts a refresh token without a marker as no sign-in", async () => {
    document.cookie = "__rixl_auth_refreshToken=legacy-rt; path=/";
    document.cookie = "__rixl_auth_isLogged=true; path=/";
    gateway.answer("rt-handed", {pair: U2S9});
    const page = await loadPage(`/videos${fragment(U2S9, "rt-handed")}`);

    await page.connected;

    expect(page.handoff.get().result).toBe("stored");
  });
});
