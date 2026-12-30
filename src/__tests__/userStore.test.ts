import {describe, it, expect, afterEach, vi} from "vite-plus/test";
import {resetSharedRuntime} from "./setup/shared-runtime-reset";
import {createMockUser} from "./utils/test-helpers";

const storageKey = "__rixl_auth_user";

const memoryStorage = (initial: Record<string, string> = {}): Storage => {
  const values = new Map(Object.entries(initial));
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => Array.from(values.keys())[index] ?? null,
    removeItem: (key) => values.delete(key),
    setItem: (key, value) => values.set(key, value),
  };
};

const importFreshUserStore = async () => {
  resetSharedRuntime();
  vi.resetModules();
  return import("../auth/userStore");
};

const withoutLocalStorage = async (run: () => Promise<void>) => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Reflect.deleteProperty(globalThis, "localStorage");
  try {
    await run();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
  }
};

afterEach(() => {
  vi.unstubAllGlobals();
  resetSharedRuntime();
  vi.resetModules();
});

describe("userStore initialization", () => {
  it("loads a stored user before the store is created", async () => {
    const storedUser = createMockUser({id: "stored-before-import"});
    vi.stubGlobal("localStorage", memoryStorage({[storageKey]: JSON.stringify(storedUser)}));

    const {user} = await importFreshUserStore();

    expect(user.get()).toEqual(storedUser);
  });

  it.each([
    ["missing", {}],
    ["empty", {[storageKey]: ""}],
    ["the string undefined", {[storageKey]: "undefined"}],
  ])("initializes undefined when storage is %s", async (_label, initial) => {
    vi.stubGlobal("localStorage", memoryStorage(initial));

    const {user} = await importFreshUserStore();

    expect(user.get()).toBeUndefined();
  });

  it("warns and initializes undefined when the stored user is invalid JSON", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("localStorage", memoryStorage({[storageKey]: "{not json"}));

    const {user} = await importFreshUserStore();

    expect(user.get()).toBeUndefined();
    expect(warn).toHaveBeenCalledWith("Can't parse user data, error: ", expect.any(SyntaxError));
  });

  it("does not warn for the string undefined", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("localStorage", memoryStorage({[storageKey]: "undefined"}));

    const {user} = await importFreshUserStore();

    expect(user.get()).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
  });

  it("initializes undefined when localStorage is unavailable", async () => {
    vi.stubGlobal("localStorage", undefined);

    const {user} = await importFreshUserStore();

    expect(user.get()).toBeUndefined();
  });

  it("initializes undefined when localStorage is not declared", async () => {
    await withoutLocalStorage(async () => {
      const {user} = await importFreshUserStore();

      expect(user.get()).toBeUndefined();
    });
  });

  it("initializes undefined when localStorage is null", async () => {
    vi.stubGlobal("localStorage", null);

    const {user} = await importFreshUserStore();

    expect(user.get()).toBeUndefined();
  });

  it("initializes undefined when storage does not implement getItem", async () => {
    vi.stubGlobal("localStorage", {});

    const {user} = await importFreshUserStore();

    expect(user.get()).toBeUndefined();
  });
});

describe("userStore persistence", () => {
  it("writes the exact serialized user and removes it on sign-out", async () => {
    const storage = memoryStorage();
    vi.stubGlobal("localStorage", storage);
    const setItem = vi.spyOn(storage, "setItem");
    const removeItem = vi.spyOn(storage, "removeItem");
    const {user} = await importFreshUserStore();
    const storedUser = createMockUser({id: "persisted-user"});
    setItem.mockClear();

    user.set(storedUser);

    expect(user.get()).toEqual(storedUser);
    expect(setItem).toHaveBeenCalledWith(storageKey, JSON.stringify(storedUser));
    expect(storage.getItem(storageKey)).toBe(JSON.stringify(storedUser));

    removeItem.mockClear();
    user.set(undefined);

    expect(removeItem).toHaveBeenCalledWith(storageKey);
    expect(storage.getItem(storageKey)).toBeNull();
  });

  it("does not throw while updating when localStorage is unavailable", async () => {
    vi.stubGlobal("localStorage", undefined);
    const {user} = await importFreshUserStore();

    expect(() => user.set(createMockUser())).not.toThrow();
    expect(() => user.set(undefined)).not.toThrow();
  });

  it("does not throw while updating when localStorage is not declared", async () => {
    await withoutLocalStorage(async () => {
      const {user} = await importFreshUserStore();

      expect(() => user.set(createMockUser())).not.toThrow();
      expect(() => user.set(undefined)).not.toThrow();
    });
  });

  it("does not throw while updating when storage does not implement setItem", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      removeItem: () => undefined,
      setItem: undefined,
    });
    const {user} = await importFreshUserStore();

    expect(() => user.set(createMockUser())).not.toThrow();
    expect(() => user.set(undefined)).not.toThrow();
  });
});
