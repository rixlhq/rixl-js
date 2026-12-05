/**
 * Cookie utilities tests
 * Tests: getAllCookiesStartWith, setCookie, deleteCookie
 * @vitest-environment happy-dom
 */

import {describe, it, expect, beforeEach, afterEach, vi} from "vite-plus/test";
import {getAllCookiesStartWith, setCookie, deleteCookie} from "@/cookie/util.ts";

describe("Cookie Utilities", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Clear all existing cookies
    if (typeof document !== "undefined" && document.cookie) {
      const cookies = document.cookie.split(";");
      for (const cookie of cookies) {
        const eqPos = cookie.indexOf("=");
        const name = eqPos > -1 ? cookie.substring(0, eqPos).trim() : cookie.trim();
        if (name) {
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC;`;
        }
      }
    }
  });

  describe("getAllCookiesStartWith", () => {
    it("should return empty object when no cookies match", () => {
      const result = getAllCookiesStartWith("test_prefix");
      expect(result).toEqual({});
    });

    it("should return cookies that start with prefix", () => {
      document.cookie = "test_prefix_key1=value1; path=/";
      document.cookie = "test_prefix_key2=value2; path=/";
      document.cookie = "other_key=value3; path=/";

      const result: Partial<Record<string, string>> = getAllCookiesStartWith("test_prefix");

      expect(result).toEqual({
        key1: "value1",
        key2: "value2",
      });
    });

    it("should handle cookies with special characters in values", () => {
      document.cookie = "prefix_key=value%20with%20spaces; path=/";

      const result: Partial<Record<string, string>> = getAllCookiesStartWith("prefix");

      expect(result).key;
      expect(result.key).toBeDefined();
    });

    it("should preserve padding characters in a base64 value", () => {
      setCookie("prefix_token", "YWJjMTIz+ZGVmL2doaQ==", {path: "/"});

      const result: Partial<Record<string, string>> = getAllCookiesStartWith("prefix");

      expect(result.token).toBe("YWJjMTIz+ZGVmL2doaQ==");
    });

    it("should filter out the exact prefix key", () => {
      document.cookie = "prefix=exactmatch; path=/";
      document.cookie = "prefix_key=value; path=/";

      const result: Partial<Record<string, string>> = getAllCookiesStartWith("prefix");

      expect(result).toEqual({key: "value"});
    });

    it("splits each pair on its first equals sign and keeps a pair without one", () => {
      vi.spyOn(document, "cookie", "get").mockReturnValueOnce(" prefix_flag; prefix_token= a=b= ;; other_key=1;prefix_id=7");

      expect(getAllCookiesStartWith("prefix")).toEqual({flag: "", token: "a=b=", id: "7"});
    });
  });

  describe("setCookie", () => {
    it("should set a simple cookie", () => {
      setCookie("test", "value");

      expect(document.cookie).toContain("test=value");
    });

    it("should set cookie with path option", () => {
      setCookie("test", "value", {path: "/"});

      expect(document.cookie).toContain("test=value");
    });

    it("should set cookie with expiration as number (days)", () => {
      setCookie("test", "value", {expires: 7});

      expect(document.cookie).toContain("test=value");
    });

    it("should set cookie with expiration as Date", () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 7);

      setCookie("test", "value", {expires: futureDate});

      expect(document.cookie).toContain("test=value");
    });

    it("should set cookie with domain option", () => {
      setCookie("test", "value", {domain: "example.com"});

      // happy-dom handles domain cookies
      expect(document.cookie).toBeDefined();
    });

    it("should set cookie with secure flag", () => {
      setCookie("test", "value", {secure: true});

      expect(document.cookie).toContain("test=value");
    });

    it("should set cookie with sameSite option", () => {
      setCookie("test", "value", {sameSite: "Strict"});

      expect(document.cookie).toContain("test=value");
    });

    it("should encode cookie name and value", () => {
      setCookie("test name", "test value");

      expect(document.cookie).toContain("test%20name=test%20value");
    });

    it("should set cookie with multiple options", () => {
      setCookie("test_multi", "value", {
        path: "/",
        secure: true,
        sameSite: "Lax",
      });

      expect(document.cookie).toContain("test_multi=value");
    });
  });

  describe("the cookie string setCookie writes", () => {
    const written = () => {
      const setter = vi.spyOn(document, "cookie", "set");
      return () => setter.mock.calls.map(([cookie]) => cookie);
    };

    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    it("carries every attribute it is given, in order", () => {
      const cookies = written();

      setCookie("name", "value", {path: "/", domain: "example.com", secure: true, sameSite: "Strict"});

      expect(cookies()).toEqual(["name=value; path=/; domain=example.com; secure; samesite=Strict"]);
    });

    it("leaves out the attributes it is not given", () => {
      const cookies = written();

      setCookie("name", "value", {path: "", domain: "", secure: false});

      expect(cookies()).toEqual(["name=value"]);
    });

    it("expires a number of days from now", () => {
      vi.useFakeTimers({now: new Date("2026-01-01T00:00:00Z"), toFake: ["Date"]});
      const cookies = written();

      setCookie("name", "value", {expires: 2});

      expect(cookies()).toEqual(["name=value; expires=Sat, 03 Jan 2026 00:00:00 GMT"]);
    });

    it("expires at a given date", () => {
      const cookies = written();

      setCookie("name", "value", {expires: new Date("2026-05-04T03:02:01Z")});

      expect(cookies()).toEqual(["name=value; expires=Mon, 04 May 2026 03:02:01 GMT"]);
    });

    it("escapes only what a cookie value cannot hold", () => {
      const cookies = written();

      setCookie("na/me^`|", 'a b;c,d"e\\f#$&+/:<=>?@[]^`{|}');

      expect(cookies()).toEqual(["na%2Fme^`|=a%20b%3Bc%2Cd%22e%5Cf#$&+/:<=>?@[]^`{|}"]);
    });
  });

  describe("deleteCookie", () => {
    it("should delete an existing cookie", () => {
      document.cookie = "test_del=value; path=/";

      deleteCookie("test_del");

      // Cookie should be expired (deleted)
      expect(document.cookie).not.toContain("test_del=value");
    });

    it("should handle deleting non-existent cookie", () => {
      expect(() => deleteCookie("nonexistent")).not.toThrow();
    });

    it("should set expiration to past date", () => {
      document.cookie = "test=value; path=/";

      expect(() => deleteCookie("test")).not.toThrow();
    });
  });

  describe("SSR environment", () => {
    it("should handle missing document in getAllCookiesStartWith", () => {
      const originalDocument = global.document;
      // @ts-ignore
      delete global.document;

      expect(() => getAllCookiesStartWith("test")).not.toThrow();
      expect(getAllCookiesStartWith("test")).toEqual({});

      global.document = originalDocument;
    });

    it("should handle missing document in setCookie", () => {
      const originalDocument = global.document;
      // @ts-ignore
      delete global.document;

      expect(() => setCookie("test", "value")).not.toThrow();

      global.document = originalDocument;
    });

    it("should handle missing document in deleteCookie", () => {
      const originalDocument = global.document;
      // @ts-ignore
      delete global.document;

      expect(() => deleteCookie("test")).not.toThrow();

      global.document = originalDocument;
    });
  });
});
