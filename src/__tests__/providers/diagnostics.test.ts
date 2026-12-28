import {describe, it, expect, beforeEach, afterEach, vi} from "vite-plus/test";
import {logProviderExchangeFailure, logUnusableProviderResponse} from "../../auth/providers/diagnostics";
import {AuthProvider} from "../../auth/providers/types";
import {ApiError} from "../../auth/api/types";
import {HTTP_STATUS} from "../../auth/constants";
import {urlParams} from "../../auth/url";

const base64url = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const unsignedJwt = (claims: object) => `${base64url({alg: "none"})}.${base64url(claims)}.`;

describe("logProviderExchangeFailure", () => {
  it("prints array and object claims as JSON, not [object Object]", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const token = unsignedJwt({iss: {url: "https://accounts.google.com"}, aud: ["web", "ios"], nonce: "n-1", email: "a@b.c"});

    logProviderExchangeFailure(AuthProvider.GOOGLE, token, new Error("401"));

    const [, details] = error.mock.calls[0] as [string, {request: {credential: Record<string, string>}}];
    expect(details.request.credential).toMatchObject({
      iss: '{"url":"https://accounts.google.com"}',
      aud: '["web","ios"]',
      nonce: "n-1",
      email: "a@b.c",
    });
  });
});

const exchangeDetails = (error: unknown, credential = "not-a-jwt") => {
  const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  logProviderExchangeFailure(AuthProvider.GOOGLE, credential, error);
  const details = errorSpy.mock.calls[0]?.[1] as {
    request: {credential: Record<string, unknown>};
    response: Record<string, unknown>;
    verdict: string;
  };
  errorSpy.mockRestore();
  return details;
};

describe("provider exchange diagnostics", () => {
  afterEach(() => vi.useRealTimers());

  it("prints missing and null claims as empty text", () => {
    const token = unsignedJwt({iss: null, aud: null, nonce: null, email: null});

    const details = exchangeDetails(new Error("401"), token);

    expect(details.request.credential).toMatchObject({iss: "", aud: "", nonce: "", email: "", expired: false});
    expect(details.request.credential.exp).toBeUndefined();
  });

  it("prints absent claims as empty text", () => {
    const token = unsignedJwt({});

    const details = exchangeDetails(new Error("401"), token);

    expect(details.request.credential).toMatchObject({iss: "", aud: "", nonce: "", email: "", expired: false});
  });

  it("converts exp to ISO time and treats the exact expiry instant as expired", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:10.000Z"));
    const token = unsignedJwt({exp: 1_767_225_610});

    const details = exchangeDetails(new Error("401"), token);

    expect(details.request.credential).toMatchObject({exp: "2026-01-01T00:00:10.000Z", expired: true});
  });

  it("does not mark a token expired before its expiry instant", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:09.999Z"));
    const token = unsignedJwt({exp: 1_767_225_610});

    const details = exchangeDetails(new Error("401"), token);

    expect(details.request.credential).toMatchObject({exp: "2026-01-01T00:00:10.000Z", expired: false});
  });

  it("does not treat a non-numeric exp claim as expired", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-01T00:00:00.000Z"));
    const token = unsignedJwt({exp: "1767225610"});

    const details = exchangeDetails(new Error("401"), token);

    expect(details.request.credential.expired).toBe(false);
  });

  it("names malformed credentials without exposing their contents", () => {
    const details = exchangeDetails(new Error("bad response"), "telegram-opaque-credential");

    expect(details.request.credential).toEqual({note: "not a JWT — expected for Telegram, unexpected for Google/Apple/Microsoft"});
  });

  it("identifies an invalid token type from the response body before looking at the status", () => {
    const body = {error: "invalid token type"};
    const details = exchangeDetails(new ApiError("unprocessable", 422, "/auth/v1/token", body));

    expect(details.response).toEqual({status: 422, body, message: "unprocessable"});
    expect(details.verdict).toBe(
      "CLIENT: the gateway does not accept this token_type. Expected one of Bearer, google, apple, microsoft, telegram, tgWebAppData."
    );
  });

  it.each([
    [
      HTTP_STATUS.UNAUTHORIZED,
      "BACKEND or CONFIG: the gateway could not verify the credential. Compare `aud` above with the client ID the gateway is configured with, and check `expired`.",
    ],
    [HTTP_STATUS.CONFLICT, "EXPECTED: this email already belongs to an account created with a different provider."],
    [HTTP_STATUS.BAD_REQUEST, "BACKEND: the gateway rejected the request body. Read `response.body` for its reason."],
    [HTTP_STATUS.INTERNAL_SERVER_ERROR, "UNKNOWN: see `response` below."],
  ])("maps status %i to an actionable verdict", (status, verdict) => {
    const details = exchangeDetails(new ApiError("gateway message", status, "/auth/v1/token", {error: "other"}));

    expect(details.response).toEqual({status, body: {error: "other"}, message: "gateway message"});
    expect(details.verdict).toBe(verdict);
  });

  it("still uses the status verdict when the error body is null", () => {
    const details = exchangeDetails(new ApiError("unauthorized", HTTP_STATUS.UNAUTHORIZED, "/auth/v1/token", null));

    expect(details.response).toEqual({status: HTTP_STATUS.UNAUTHORIZED, body: null, message: "unauthorized"});
    expect(details.verdict).toBe(
      "BACKEND or CONFIG: the gateway could not verify the credential. Compare `aud` above with the client ID the gateway is configured with, and check `expired`."
    );
  });

  it("describes non-API failures as network or CORS failures", () => {
    const details = exchangeDetails("connection reset");

    expect(details.response).toEqual({status: "none — the request never completed", detail: "connection reset"});
    expect(details.verdict).toBe(
      "NETWORK or CORS: the browser never got a response. Check the gateway is reachable and its CORS headers allow this origin."
    );
  });

  it("prints the provider as the token type sent on the wire", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    logProviderExchangeFailure(AuthProvider.MICROSOFT, "opaque", new Error("failed"));

    const [message, details] = error.mock.calls[0] as [string, {request: {token_type: string}}];
    expect(message).toBe("[@rixl/sdk] provider login failed at POST /auth/v1/token");
    expect(details.request.token_type).toBe("microsoft");
  });
});

describe("logUnusableProviderResponse", () => {
  const keys = ["state", "id_token", "code", "access_token"];

  beforeEach(() => {
    for (const key of keys) urlParams.delete(key);
    sessionStorage.clear();
  });

  afterEach(() => {
    for (const key of keys) urlParams.delete(key);
    sessionStorage.clear();
  });

  it("reports the stored provider states and credential parameters when state is absent", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    urlParams.set("id_token", "id-token");
    urlParams.set("code", "code");
    sessionStorage.setItem("__rixl_auth_state_google", "google-state");
    sessionStorage.setItem("__rixl_auth_state_microsoft", "microsoft-state");

    logUnusableProviderResponse();

    expect(error).toHaveBeenCalledWith("[@rixl/sdk] a provider response is in the URL but no login was attempted", {
      urlState: "(none)",
      storedStates: {google: "google-state", apple: "(none)", microsoft: "microsoft-state"},
      credentialParams: ["id_token", "code"],
      verdict: "CLIENT: the provider returned no `state`, so the response cannot be matched to a login attempt.",
    });
  });

  it("reports a state mismatch and only the credential parameters present", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    urlParams.set("state", "returned-state");
    urlParams.set("access_token", "access-token");

    logUnusableProviderResponse();

    expect(error).toHaveBeenCalledWith("[@rixl/sdk] a provider response is in the URL but no login was attempted", {
      urlState: "returned-state",
      storedStates: {google: "(none)", apple: "(none)", microsoft: "(none)"},
      credentialParams: ["access_token"],
      verdict:
        "CLIENT: `urlState` does not match the stored state for its provider. sessionStorage was cleared, the login " +
        "started in a different tab, or the response was replayed after the state had already been retired.",
    });
  });
});
