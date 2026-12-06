/**
 * OAuth callback cleanup tests
 * Tests: completeOAuthCallback
 * @vitest-environment happy-dom
 */

import {describe, it, expect, beforeEach, afterEach, vi} from "vite-plus/test";
import {
  completeOAuthCallback,
  detectProvider,
  githubAuthUrl,
  githubConfig,
  googleAuthUrl,
  googleConfig,
  hasProviderResponse,
  updateGoogleAuthUrl,
} from "@/providers";
import {PKCE_STORAGE_KEY_PREFIX, STATE_STORAGE_KEY_PREFIX} from "@/constants";
import {urlParams} from "@/url";

const GOOGLE_STATE_KEY = `${STATE_STORAGE_KEY_PREFIX}google`;
const STATE = "google_abc";

const arriveFromProvider = (href: string) => {
  window.history.replaceState({}, "", href);
  sessionStorage.setItem(GOOGLE_STATE_KEY, STATE);
  urlParams.set("id_token", "an-id-token");
  urlParams.set("state", STATE);
};

describe("completeOAuthCallback", () => {
  beforeEach(() => {
    sessionStorage.clear();
    googleConfig.set({clientId: "client-123"});
  });

  afterEach(() => {
    urlParams.delete("id_token");
    urlParams.delete("state");
    window.history.replaceState({}, "", "/");
  });

  it("strips the provider response from the fragment", () => {
    arriveFromProvider(`/#id_token=an-id-token&state=${STATE}&authuser=0&prompt=none`);

    completeOAuthCallback();

    expect(window.location.href).toBe("http://localhost:3000/");
  });

  it("strips the provider response from the query string", () => {
    arriveFromProvider(`/?id_token=an-id-token&state=${STATE}`);

    completeOAuthCallback();

    expect(window.location.href).toBe("http://localhost:3000/");
  });

  it("keeps params the app put in the URL", () => {
    arriveFromProvider(`/dash?tab=media#id_token=an-id-token&state=${STATE}`);

    completeOAuthCallback();

    expect(window.location.href).toBe("http://localhost:3000/dash?tab=media");
  });

  it("leaves a non-OAuth fragment alone", () => {
    arriveFromProvider(`/?id_token=an-id-token&state=${STATE}#section`);

    completeOAuthCallback();

    expect(window.location.href).toBe("http://localhost:3000/#section");
  });

  it("retires the consumed state so it cannot be replayed as a nonce", () => {
    arriveFromProvider(`/#id_token=an-id-token&state=${STATE}`);

    completeOAuthCallback();

    expect(sessionStorage.getItem(GOOGLE_STATE_KEY)).not.toBe(STATE);
  });

  it("rebuilds the auth URL with a state the next callback can validate", () => {
    arriveFromProvider(`/#id_token=an-id-token&state=${STATE}`);
    updateGoogleAuthUrl();

    completeOAuthCallback();

    const nextState = new URL(googleAuthUrl.get()!).searchParams.get("state");
    expect(nextState).not.toBe(STATE);
    expect(sessionStorage.getItem(GOOGLE_STATE_KEY)).toBe(nextState);
  });

  it("strips every bookkeeping param a provider appends", () => {
    arriveFromProvider(
      `/#id_token=an-id-token&state=${STATE}&token_type=Bearer&expires_in=3600&scope=openid&session_state=s1&authuser=0&prompt=none&hd=example.com`
    );

    completeOAuthCallback();

    expect(window.location.href).toBe("http://localhost:3000/");
  });

  it("strips an access token returned in the other half of the URL", () => {
    arriveFromProvider(`/?id_token=an-id-token&state=${STATE}#access_token=an-access-token`);

    completeOAuthCallback();

    expect(window.location.href).toBe("http://localhost:3000/");
  });

  it("leaves a response whose state no longer validates in place", () => {
    const href = "/#id_token=an-id-token&state=google_stale";
    arriveFromProvider(href);
    urlParams.set("state", "google_stale");

    completeOAuthCallback();

    expect(window.location.href).toBe(`http://localhost:3000${href}`);
    expect(sessionStorage.getItem(GOOGLE_STATE_KEY)).toBe(STATE);
  });

  it("strips Telegram mini app init data, which no auth URL is rebuilt for", () => {
    window.history.replaceState({}, "", "/app#tgWebAppData=init-data");
    urlParams.set("tgWebAppData", "init-data");
    try {
      completeOAuthCallback();
    } finally {
      urlParams.delete("tgWebAppData");
    }

    expect(window.location.href).toBe("http://localhost:3000/app");
  });

  describe("a GitHub authorization code", () => {
    const GITHUB_STATE = "github_abc";

    beforeEach(() => {
      githubConfig.set({clientId: "github-client", redirectUri: "http://localhost:3000/callback"});
      window.history.replaceState({}, "", `/callback?code=a-code&state=${GITHUB_STATE}`);
      sessionStorage.setItem(`${STATE_STORAGE_KEY_PREFIX}github`, GITHUB_STATE);
      sessionStorage.setItem(`${PKCE_STORAGE_KEY_PREFIX}github`, "a-verifier");
      urlParams.set("code", "a-code");
      urlParams.set("state", GITHUB_STATE);
    });

    afterEach(() => {
      urlParams.delete("code");
      githubConfig.set(null);
      githubAuthUrl.set(null);
    });

    it("discards the PKCE verifier the code was redeemed with", () => {
      completeOAuthCallback();

      expect(sessionStorage.getItem(`${PKCE_STORAGE_KEY_PREFIX}github`)).not.toBe("a-verifier");
      expect(window.location.href).toBe("http://localhost:3000/callback");
    });

    it("rebuilds the GitHub auth URL with a fresh state and verifier", async () => {
      completeOAuthCallback();

      await vi.waitFor(() => expect(githubAuthUrl.get()).not.toBeNull());
      const nextState = new URL(githubAuthUrl.get()!).searchParams.get("state");
      expect(nextState).not.toBe(GITHUB_STATE);
      expect(sessionStorage.getItem(`${STATE_STORAGE_KEY_PREFIX}github`)).toBe(nextState);
    });
  });

  it("does nothing when the URL holds no provider response", () => {
    window.history.replaceState({}, "", "/dash?tab=media");

    completeOAuthCallback();

    expect(window.location.href).toBe("http://localhost:3000/dash?tab=media");
  });
});

describe("hasProviderResponse", () => {
  afterEach(() => {
    urlParams.delete("id_token");
    urlParams.delete("state");
  });

  it("is true for a response whose state no longer validates", () => {
    urlParams.set("id_token", "an-id-token");
    urlParams.set("state", "google_stale");
    sessionStorage.clear();

    // detectProvider() rejects it, so nothing else would report this arrival.
    expect(detectProvider()).toBeUndefined();
    expect(hasProviderResponse()).toBe(true);
  });

  it.each(["code", "access_token", "tgWebAppData"])("is true for a response carrying %s", (param) => {
    urlParams.set(param, "a-credential");
    try {
      expect(hasProviderResponse()).toBe(true);
    } finally {
      urlParams.delete(param);
    }
  });

  it("is false on an ordinary page load", () => {
    expect(hasProviderResponse()).toBe(false);
  });
});
