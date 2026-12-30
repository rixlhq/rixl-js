import {describe, it, expect, beforeEach, afterEach, vi} from "vite-plus/test";
import {ApiError} from "../../auth/api/types";
import {HTTP_STATUS} from "../../auth/constants";
import {setupAuthTest, cleanupAuthMocks} from "../utils/auth-test-helpers";

const mockLoginBegin = vi.fn();
const mockLoginFinish = vi.fn();
const mockRegisterBegin = vi.fn();
const mockRegisterFinish = vi.fn();
const mockListPasskeys = vi.fn();
const mockVerifyPasskey = vi.fn();

vi.mock("../../generated/sdk.gen", () => ({
  authV1PasskeyServicePasskeyLoginBegin: (...args: unknown[]) => mockLoginBegin(...args),
  authV1PasskeyServicePasskeyLoginFinish: (...args: unknown[]) => mockLoginFinish(...args),
  authV1PasskeyServicePasskeyRegisterBegin: (...args: unknown[]) => mockRegisterBegin(...args),
  authV1PasskeyServicePasskeyRegisterFinish: (...args: unknown[]) => mockRegisterFinish(...args),
  authV1PasskeyServiceListPasskeys: (...args: unknown[]) => mockListPasskeys(...args),
  authV1PasskeyServiceVerifyPasskeyForLogin: (...args: unknown[]) => mockVerifyPasskey(...args),
}));

import {
  beginPasskeyLogin,
  beginPasskeyRegistration,
  finishPasskeyLogin,
  finishPasskeyRegistration,
  listPasskeys,
  PasskeyUnavailableError,
  verifyPasskeyForLogin,
} from "@/passkey";

const buffer = (bytes: number[]) => new Uint8Array(bytes).buffer;
const bytesOf = (value: ArrayBuffer) => Array.from(new Uint8Array(value));
const encodeOptions = (publicKey: object) => btoa(JSON.stringify({publicKey}));

const assertionCredential = (): PublicKeyCredential =>
  ({
    id: "login-credential",
    type: "public-key",
    rawId: buffer([1, 2, 3]),
    response: {
      authenticatorData: buffer([4, 5, 6]),
      clientDataJSON: buffer([7, 8, 9]),
      signature: buffer([10, 11, 12]),
      userHandle: null,
    },
  }) as unknown as PublicKeyCredential;

const registrationCredential = (): PublicKeyCredential =>
  ({
    id: "registration-credential",
    type: "public-key",
    rawId: buffer([1, 2, 3]),
    response: {
      attestationObject: buffer([13, 14, 15]),
      clientDataJSON: buffer([7, 8, 9]),
    },
  }) as unknown as PublicKeyCredential;

const requestOptions = () =>
  encodeOptions({
    challenge: "AwQFBg",
    allowCredentials: [{type: "public-key", id: "AAEC", transports: ["internal"]}],
    timeout: 45_000,
    userVerification: "preferred",
  });

const creationOptions = () =>
  encodeOptions({
    challenge: "AwQFBg",
    rp: {name: "Rixl"},
    user: {id: "dXNlci0x", name: "user@example.com", displayName: "User"},
    pubKeyCredParams: [{type: "public-key", alg: -7}],
    excludeCredentials: [{type: "public-key", id: "AAEC"}],
    timeout: 60_000,
  });

const completeTokenResponse = {access_token: "access-token", refresh_token: "refresh-token", expires_in: 3600};

const expectMappedApiError = async (promise: Promise<unknown>, status: number, message: string) => {
  await expect(promise).rejects.toMatchObject({name: "ApiError", status, message});
};

describe("passkey flows", () => {
  let mocks: ReturnType<typeof setupAuthTest>;

  beforeEach(() => {
    mocks = setupAuthTest();
    for (const mock of [mockLoginBegin, mockLoginFinish, mockRegisterBegin, mockRegisterFinish, mockListPasskeys, mockVerifyPasskey]) {
      mock.mockReset();
    }
  });

  afterEach(() => cleanupAuthMocks(mocks));

  describe("beginPasskeyLogin", () => {
    it("requests and decodes login options", async () => {
      mockLoginBegin.mockResolvedValue({data: {challenge_id: "login-challenge", options: requestOptions()}});

      const result = await beginPasskeyLogin();

      expect(mockLoginBegin).toHaveBeenCalledWith({body: {}, throwOnError: true});
      expect(result.challenge_id).toBe("login-challenge");
      expect(bytesOf(result.options.challenge as ArrayBuffer)).toEqual([3, 4, 5, 6]);
      expect(result.options.allowCredentials).toHaveLength(1);
      expect(bytesOf(result.options.allowCredentials?.[0]?.id as ArrayBuffer)).toEqual([0, 1, 2]);
      expect(result.options.allowCredentials?.[0]?.transports).toEqual(["internal"]);
      expect(result.options.timeout).toBe(45_000);
      expect(result.options.userVerification).toBe("preferred");
    });

    it.each([
      ["missing challenge", {options: requestOptions()}],
      ["missing options", {challenge_id: "login-challenge"}],
      ["empty challenge", {challenge_id: "", options: requestOptions()}],
    ])("throws PasskeyUnavailableError when the response has %s", async (_label, data) => {
      mockLoginBegin.mockResolvedValue({data});

      const promise = beginPasskeyLogin();

      await expect(promise).rejects.toBeInstanceOf(PasskeyUnavailableError);
      await expect(promise).rejects.toMatchObject({name: "PasskeyUnavailableError", message: "No passkeys available for this account"});
    });
  });

  describe("finishPasskeyLogin", () => {
    beforeEach(() => {
      mockLoginFinish.mockResolvedValue({data: completeTokenResponse});
    });

    it("sends the serialized assertion and persists the returned sign-in tokens", async () => {
      await finishPasskeyLogin("login-challenge", assertionCredential());

      expect(mockLoginFinish).toHaveBeenCalledWith({
        body: {
          challenge_id: "login-challenge",
          credential: expect.any(String),
        },
        throwOnError: true,
      });
      const body = mockLoginFinish.mock.calls[0][0].body;
      const credential = JSON.parse(atob(body.credential));
      expect(credential).toEqual({
        id: "login-credential",
        rawId: "AQID",
        type: "public-key",
        response: {
          authenticatorData: "BAUG",
          clientDataJSON: "BwgJ",
          signature: "CgsM",
          userHandle: null,
        },
      });
      expect(mocks.setTokensSpy).toHaveBeenCalledWith("access-token", "refresh-token", 3600);
    });

    it("rejects an incomplete token response", async () => {
      mockLoginFinish.mockResolvedValue({data: {access_token: "access-token", expires_in: 3600}});

      await expect(finishPasskeyLogin("login-challenge", assertionCredential())).rejects.toThrow(
        "Passkey authentication failed: incomplete token response"
      );
    });

    it.each([
      [HTTP_STATUS.BAD_REQUEST, "Invalid passkey credential"],
      [HTTP_STATUS.UNAUTHORIZED, "Passkey authentication failed"],
    ])("maps a %i response", async (status, message) => {
      mockLoginFinish.mockRejectedValue(new ApiError("gateway failure", status, "/auth/v1/passkey/login/finish", {error: "bad"}));

      await expectMappedApiError(finishPasskeyLogin("login-challenge", assertionCredential()), status, message);
    });
  });

  describe("beginPasskeyRegistration", () => {
    it("requests and decodes registration options", async () => {
      mockRegisterBegin.mockResolvedValue({data: {challenge_id: "registration-challenge", options: creationOptions()}});

      const result = await beginPasskeyRegistration();

      expect(mockRegisterBegin).toHaveBeenCalledWith({body: {}, throwOnError: true});
      expect(result.challenge_id).toBe("registration-challenge");
      expect(bytesOf(result.options.challenge as ArrayBuffer)).toEqual([3, 4, 5, 6]);
      expect(bytesOf(result.options.user.id as ArrayBuffer)).toEqual([117, 115, 101, 114, 45, 49]);
      expect(result.options.user.name).toBe("user@example.com");
      expect(result.options.excludeCredentials).toHaveLength(1);
      expect(bytesOf(result.options.excludeCredentials?.[0]?.id as ArrayBuffer)).toEqual([0, 1, 2]);
      expect(result.options.timeout).toBe(60_000);
    });

    it.each([
      ["missing challenge", {options: creationOptions()}],
      ["missing options", {challenge_id: "registration-challenge"}],
      ["empty challenge", {challenge_id: "", options: creationOptions()}],
    ])("rejects an invalid begin response with %s", async (_label, data) => {
      mockRegisterBegin.mockResolvedValue({data});

      await expect(beginPasskeyRegistration()).rejects.toThrow("Invalid response from server");
    });

    it("maps an unauthenticated response", async () => {
      mockRegisterBegin.mockRejectedValue(new ApiError("no token", HTTP_STATUS.UNAUTHORIZED));

      await expectMappedApiError(
        beginPasskeyRegistration(),
        HTTP_STATUS.UNAUTHORIZED,
        "Token is missing or invalid; user is not authenticated."
      );
    });
  });

  describe("finishPasskeyRegistration", () => {
    it("sends the serialized attestation and returns the server passkey identity", async () => {
      mockRegisterFinish.mockResolvedValue({data: {passkey_id: "passkey-1", name: "MacBook Touch ID"}});

      const result = await finishPasskeyRegistration("registration-challenge", "MacBook Touch ID", registrationCredential());

      expect(mockRegisterFinish).toHaveBeenCalledWith({
        body: {
          challenge_id: "registration-challenge",
          name: "MacBook Touch ID",
          credential: expect.any(String),
        },
        throwOnError: true,
      });
      const body = mockRegisterFinish.mock.calls[0][0].body;
      const credential = JSON.parse(atob(body.credential));
      expect(credential).toEqual({
        id: "registration-credential",
        rawId: "AQID",
        type: "public-key",
        response: {
          attestationObject: "DQ4P",
          clientDataJSON: "BwgJ",
        },
      });
      expect(result).toEqual({passkey_id: "passkey-1", name: "MacBook Touch ID"});
    });

    it("defaults missing server identifiers to empty strings", async () => {
      mockRegisterFinish.mockResolvedValue({data: {}});

      await expect(finishPasskeyRegistration("registration-challenge", "name", registrationCredential())).resolves.toEqual({
        passkey_id: "",
        name: "",
      });
    });

    it.each([
      [HTTP_STATUS.BAD_REQUEST, "Invalid passkey credential"],
      [HTTP_STATUS.UNAUTHORIZED, "Token is missing or invalid; user is not authenticated."],
    ])("maps a %i response", async (status, message) => {
      mockRegisterFinish.mockRejectedValue(new ApiError("gateway failure", status));

      await expectMappedApiError(finishPasskeyRegistration("registration-challenge", "name", registrationCredential()), status, message);
    });
  });

  describe("listPasskeys", () => {
    it("returns an empty array when the response omits passkeys", async () => {
      mockListPasskeys.mockResolvedValue({data: {}});

      await expect(listPasskeys()).resolves.toEqual([]);
      expect(mockListPasskeys).toHaveBeenCalledWith({throwOnError: true});
    });

    it("defaults omitted wire fields without dropping the entry", async () => {
      mockListPasskeys.mockResolvedValue({data: {passkeys: [{}]}});

      await expect(listPasskeys()).resolves.toEqual([
        {
          id: "",
          name: "",
          credential_id: "",
          aaguid: "",
          backup_state: false,
          created_at: "",
          last_used_at: "",
          transports: [],
        },
      ]);
    });

    it("preserves false backup state and explicit transports", async () => {
      mockListPasskeys.mockResolvedValue({
        data: {
          passkeys: [
            {
              id: "p1",
              name: "Key",
              credential_id: "cred",
              aaguid: "aaguid",
              backup_state: false,
              created_at: "created",
              last_used_at: "used",
              transports: ["usb", "nfc"],
            },
          ],
        },
      });

      await expect(listPasskeys()).resolves.toEqual([
        {
          id: "p1",
          name: "Key",
          credential_id: "cred",
          aaguid: "aaguid",
          backup_state: false,
          created_at: "created",
          last_used_at: "used",
          transports: ["usb", "nfc"],
        },
      ]);
    });

    it("maps an unauthenticated response", async () => {
      mockListPasskeys.mockRejectedValue(new ApiError("no token", HTTP_STATUS.UNAUTHORIZED));

      await expectMappedApiError(listPasskeys(), HTTP_STATUS.UNAUTHORIZED, "Token is missing or invalid; user is not authenticated.");
    });
  });

  describe("verifyPasskeyForLogin", () => {
    it("rejects an incomplete token response", async () => {
      mockVerifyPasskey.mockResolvedValue({data: {access_token: "access-token", expires_in: 3600}});

      await expect(verifyPasskeyForLogin("login-challenge", assertionCredential())).rejects.toThrow(
        "Passkey verification failed: incomplete token response"
      );
      expect(mockVerifyPasskey).toHaveBeenCalledWith({
        body: {challenge_id: "login-challenge", credential: expect.any(String)},
        throwOnError: true,
      });
    });

    it.each([
      [HTTP_STATUS.BAD_REQUEST, "Invalid passkey credential"],
      [HTTP_STATUS.UNAUTHORIZED, "Passkey verification failed"],
    ])("maps a %i response", async (status, message) => {
      mockVerifyPasskey.mockRejectedValue(new ApiError("gateway failure", status));

      await expectMappedApiError(verifyPasskeyForLogin("login-challenge", assertionCredential()), status, message);
    });
  });
});
