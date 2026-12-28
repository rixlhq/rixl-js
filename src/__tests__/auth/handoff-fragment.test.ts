/**
 * Reading a handed-over session from the URL fragment and stripping its keys
 * (openspec: add-session-handoff).
 */
import {describe, it, expect, beforeEach, afterEach, vi} from "vite-plus/test";
import * as fc from "fast-check";
import {takeHandoffFragment} from "../../auth/handoff-fragment";
import {createMockJWT} from "../utils/test-helpers";

const AT = createMockJWT({id: "u1", sign_in_id: "s1", org_id: "org-personal"});
const RIXL_KEYS = ["rixl_handoff", "rixl_at", "rixl_rt", "rixl_exp", "rixl_signin", "rixl_passkey"];

const handoffParts = (at = AT, rt = "rt-1") =>
  `rixl_handoff=1&rixl_at=${encodeURIComponent(at)}&rixl_rt=${encodeURIComponent(rt)}&rixl_exp=900`;

const load = (hash: string, state: unknown = null) => window.history.replaceState(state, "", `/videos?x=1${hash}`);

const read = () => takeHandoffFragment();

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("stripping the handoff keys", () => {
  it("strips every rixl_* key and keeps other fragment content", () => {
    load(`#section=profile&${handoffParts()}&rixl_signin=1&rixl_passkey=cred-1`);
    const replaceState = vi.spyOn(window.history, "replaceState");

    read();

    expect(replaceState).toHaveBeenCalledOnce();
    expect(window.location.hash).toBe("#section=profile");
    expect(window.location.search).toBe("?x=1");
  });

  it("preserves history state through the strip", () => {
    load(`#${handoffParts()}`, {router: "state"});

    read();

    expect(window.history.state).toEqual({router: "state"});
  });

  it("drops the hash when nothing remains", () => {
    load(`#${handoffParts()}`);

    read();

    expect(window.location.href).toBe(`${window.location.origin}/videos?x=1`);
  });

  it("drops the hash when only empty parts remain", () => {
    load(`#${handoffParts()}&`);

    read();

    expect(window.location.href).toBe(`${window.location.origin}/videos?x=1`);
  });

  it("keeps empty parts as they were", () => {
    load(`#a=1&&rixl_handoff=1&&b=2`);

    read();

    expect(window.location.hash).toBe("#a=1&&&b=2");
  });

  it("leaves provider fragment keys", () => {
    load(`#${handoffParts()}&id_token=provider&state=abc`);

    read();

    expect(window.location.hash).toBe("#id_token=provider&state=abc");
  });

  it("rewrites nothing when the marker is absent", () => {
    load(`#rixl_at=${AT}&rixl_rt=rt-1`);
    const replaceState = vi.spyOn(window.history, "replaceState");

    expect(read()).toEqual({kind: "none"});
    expect(replaceState).not.toHaveBeenCalled();
  });

  it("leaves percent-encoded keys untouched", () => {
    load(`#${handoffParts()}&rixl%5Fat=kept`);

    read();

    expect(window.location.hash).toBe("#rixl%5Fat=kept");
  });

  it("treats rixl_handoff=%31 as a marker", () => {
    load(`#rixl_handoff=%31&rixl_at=${AT}&rixl_rt=rt-1`);

    expect(read().kind).toBe("handoff");
  });

  it("treats rixl_handoff=0&rixl_handoff=1 as no handoff and strips nothing", () => {
    load(`#rixl_handoff=0&rixl_handoff=1&rixl_at=${AT}&rixl_rt=rt-1`);
    const before = window.location.hash;

    expect(read()).toEqual({kind: "none"});
    expect(window.location.hash).toBe(before);
  });

  it("splits a part at its first =", () => {
    load(`#rixl_handoff=1&rixl_at=${AT}&rixl_rt=a=b`);

    const reading = read();

    expect(reading.kind === "handoff" && reading.handoff.refreshToken).toBe("a=b");
  });
});

describe("reading the handoff", () => {
  it("URL-decodes the values", () => {
    load(`#${handoffParts(AT, "a+b/c=")}&rixl_signin=1&rixl_passkey=cred%2D1`);

    expect(read()).toEqual({
      kind: "handoff",
      handoff: {
        refreshToken: "a+b/c=",
        claims: {userId: "u1", signInId: "s1", orgId: "org-personal"},
        signedIn: true,
        passkeyCredentialId: "cred-1",
      },
    });
  });

  it.each([
    ["an empty refresh token", `rixl_handoff=1&rixl_at=${AT}&rixl_rt=`],
    ["no refresh token", `rixl_handoff=1&rixl_at=${AT}`],
    ["a bare refresh token key", `rixl_handoff=1&rixl_at=${AT}&rixl_rt`],
    ["an undecodable access token", `rixl_handoff=1&rixl_at=not-a-jwt&rixl_rt=rt-1`],
    ["no access token", `rixl_handoff=1&rixl_rt=rt-1`],
    ["a missing id", `rixl_handoff=1&rixl_at=${createMockJWT({id: undefined})}&rixl_rt=rt-1`],
    ["an empty sign_in_id", `rixl_handoff=1&rixl_at=${createMockJWT({sign_in_id: ""})}&rixl_rt=rt-1`],
    ["a numeric id", `rixl_handoff=1&rixl_at=${createMockJWT({id: 5})}&rixl_rt=rt-1`],
    ["a missing org_id", `rixl_handoff=1&rixl_at=${createMockJWT({org_id: undefined})}&rixl_rt=rt-1`],
  ])("rejects a handoff with %s and still strips it", (_case, hash) => {
    load(`#${hash}&keep=1`);

    expect(read()).toEqual({kind: "malformed"});
    expect(window.location.hash).toBe("#keep=1");
  });

  it.each(["", "1e3", "900abc", "-1", "86401"])("ignores rixl_exp=%s", (exp) => {
    load(`#rixl_handoff=1&rixl_at=${AT}&rixl_rt=rt-1&rixl_exp=${exp}`);

    expect(read().kind).toBe("handoff");
  });

  it("does not throw on malformed percent-encoding", () => {
    load(`#rixl_handoff=1&rixl_at=${AT}&rixl_rt=%ZZ`);

    const reading = read();

    expect(reading.kind === "handoff" && reading.handoff.refreshToken).toBe("%ZZ");
  });

  it.each([
    "rixl_rt=first&rixl_rt=second",
    "rixl_passkey=evil&rixl_rt=x&rixl_passkey=good",
    "rixl_rt=x&rixl_at=again",
    "rixl_rt=x&rixl_handoff=0",
  ])("reads a repeated key (%s) as malformed and still strips every handoff key", (parts) => {
    load(`#rixl_handoff=1&rixl_at=${AT}&${parts}&keep=1`);

    expect(read().kind).toBe("malformed");
    expect(window.location.hash).toBe("#keep=1");
  });

  it.each([
    ["rixl_signin=true&rixl_passkey=", false, undefined],
    ["rixl_signin=1&rixl_passkey=", true, undefined],
    ["rixl_signin=11&rixl_passkey=c", false, "c"],
  ])("reads %s", (extra, signedIn, passkeyCredentialId) => {
    load(`#rixl_handoff=1&rixl_at=${AT}&rixl_rt=rt-1&${extra}`);

    const reading = read();

    expect(reading.kind === "handoff" && {signedIn: reading.handoff.signedIn, id: reading.handoff.passkeyCredentialId}).toEqual({
      signedIn,
      id: passkeyCredentialId,
    });
  });

  it("does nothing without window", () => {
    vi.stubGlobal("window", undefined);

    expect(read()).toEqual({kind: "none"});
  });

  it("throws when the strip does, leaving the fragment", () => {
    load(`#${handoffParts()}`);
    vi.spyOn(window.history, "replaceState").mockImplementation(() => {
      throw new DOMException("sandboxed", "SecurityError");
    });

    expect(() => read()).toThrow("sandboxed");
    expect(window.location.hash).toContain("rixl_rt");
  });
});

describe("fragment properties", () => {
  const part = fc.stringMatching(/^[A-Za-z0-9_=%.+-]{0,12}$/).filter((value) => !RIXL_KEYS.includes(value.split("=")[0]!));

  it("never throws on any fragment", () => {
    fc.assert(
      fc.property(fc.string(), (hash) => {
        load(`#rixl_handoff=1&${hash.replaceAll("#", "")}`);
        expect(() => read()).not.toThrow();
      })
    );
  });

  it("keeps every other part byte-identical and no rixl_* key", () => {
    fc.assert(
      fc.property(fc.array(part, {minLength: 1, maxLength: 6}), fc.array(fc.constantFrom(...RIXL_KEYS), {maxLength: 4}), (others, rixl) => {
        const parts = [...others];
        rixl.forEach((key, index) => parts.splice(index % (parts.length + 1), 0, `${key}=v`));
        load(`#rixl_handoff=1&${parts.join("&")}`);

        read();

        const remaining = window.location.hash.slice(1);
        const expected = others.some(Boolean) ? others.join("&") : "";
        expect(remaining).toBe(expected);
        expect(remaining.split("&").some((kept) => RIXL_KEYS.includes(kept.split("=")[0]!))).toBe(false);
      })
    );
  });
});
