/**
 * Which sign-in the browser holds, as one tab reads it from the shared cookies.
 */
import {describe, it, expect, vi} from "vite-plus/test";
import {resetSharedRuntime} from "../setup/shared-runtime-reset";
import {createMockJWT} from "../utils/test-helpers";

const load = async () => {
  resetSharedRuntime();
  vi.resetModules();
  return import("../../auth/sign-in-cookies");
};

const storeCookie = (name: string, value: string) => {
  document.cookie = `__rixl_auth_${name}=${value}; path=/`;
};
const dropCookie = (name: string) => {
  document.cookie = `__rixl_auth_${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
};

const accessTokenFor = (signInId: string) => createMockJWT({id: "user-1", sign_in_id: signInId, org_id: "org-personal"});

const signInHere = async (signInId: string) => {
  const cookies = await load();
  cookies.recordSignIn(accessTokenFor(signInId));
  cookies.renewSignInCookies(true);
  return cookies;
};

describe("isCurrentSignIn", () => {
  it("is true for the sign-in both this tab and the cookies hold", async () => {
    const cookies = await signInHere("s1");

    expect(cookies.isCurrentSignIn("user-1:s1")).toBe(true);
  });

  it("is false for no sign-in, even when the browser holds none", async () => {
    const cookies = await load();

    expect(cookies.isCurrentSignIn(undefined)).toBe(false);
  });

  it("is false for a sign-in another tab stored that this tab has not taken up", async () => {
    const cookies = await signInHere("s1");
    storeCookie("signIn", "user-1:s2");

    expect(cookies.isCurrentSignIn("user-1:s2")).toBe(false);
    expect(cookies.isCurrentSignIn("user-1:s1")).toBe(false);
  });
});

describe("A missing sign-in cookie", () => {
  it("reads as signed out in a tab that loaded with the cookie", async () => {
    storeCookie("signIn", "user-1:s1");
    const cookies = await load();
    dropCookie("signIn");

    expect(cookies.currentSignIn()).toBeUndefined();
  });

  it("reads as signed out once this tab has stored its sign-in", async () => {
    const cookies = await signInHere("s1");
    dropCookie("signIn");

    expect(cookies.currentSignIn()).toBeUndefined();
  });

  it("falls back to the tab's own sign-in while the tab has never seen the cookie", async () => {
    const cookies = await load();
    cookies.recordSignIn(accessTokenFor("s1"));
    cookies.renewSignInCookies(false);
    dropCookie("signIn");

    expect(cookies.currentSignIn()).toBe("user-1:s1");
  });
});

describe("isRefusedSignIn", () => {
  it("is true while the cookies name the refused sign-in and no other", async () => {
    const cookies = await load();

    expect(cookies.isRefusedSignIn("user-1:s1", {refusedSignIn: "user-1:s1"})).toBe(true);
  });

  it("is false once a sign-in is stored again", async () => {
    const cookies = await load();

    expect(cookies.isRefusedSignIn("user-1:s1", {signIn: "user-1:s2", refusedSignIn: "user-1:s1"})).toBe(false);
  });
});
