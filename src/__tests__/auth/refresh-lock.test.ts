/**
 * Token rotations for one sign-in run one at a time, across tabs where the
 * browser has Web Locks and within the tab where it doesn't.
 */
import {describe, it, expect, afterEach, vi} from "vite-plus/test";
import {resetSharedRuntime} from "../setup/shared-runtime-reset";

const load = async () => {
  resetSharedRuntime();
  vi.resetModules();
  return import("../../auth/refresh-lock");
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("serializeRefresh", () => {
  it.each([
    ["without a navigator", undefined],
    ["without Web Locks", {}],
  ])("runs the rotation %s", async (_case, navigator) => {
    vi.stubGlobal("navigator", navigator);
    const {serializeRefresh} = await load();

    await expect(serializeRefresh("user-1:s1", async () => "rotated")).resolves.toBe("rotated");
  });

  it("does not run the rotation when the lock request fails other than by timing out", async () => {
    vi.stubGlobal("navigator", {locks: {request: () => Promise.reject(new DOMException("aborted", "AbortError"))}});
    const {serializeRefresh} = await load();
    const task = vi.fn(async () => "rotated");

    await expect(serializeRefresh("user-1:s1", task)).rejects.toMatchObject({name: "AbortError"});
    expect(task).not.toHaveBeenCalled();
  });

  it("keeps a rotation queued behind one that is still running after an earlier one finishes", async () => {
    vi.stubGlobal("navigator", {});
    const {serializeRefresh} = await load();
    const started: string[] = [];
    const second = Promise.withResolvers<void>();

    await serializeRefresh("user-1:s1", async () => void started.push("first"));
    const running = serializeRefresh("user-1:s1", async () => {
      started.push("second");
      await second.promise;
    });
    const third = serializeRefresh("user-1:s1", async () => void started.push("third"));
    await vi.waitFor(() => expect(started).toEqual(["first", "second"]));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(started).toEqual(["first", "second"]);
    second.resolve();
    await Promise.all([running, third]);
    expect(started).toEqual(["first", "second", "third"]);
  });

  it("queues a rotation started after the one before it settled behind any still running", async () => {
    vi.stubGlobal("navigator", {});
    const {serializeRefresh} = await load();
    const started: string[] = [];
    const first = Promise.withResolvers<void>();
    const second = Promise.withResolvers<void>();

    const one = serializeRefresh("user-1:s1", async () => {
      started.push("first");
      await first.promise;
    });
    const two = serializeRefresh("user-1:s1", async () => {
      started.push("second");
      await second.promise;
    });
    first.resolve();
    await one;
    await vi.waitFor(() => expect(started).toEqual(["first", "second"]));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const three = serializeRefresh("user-1:s1", async () => void started.push("third"));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(started).toEqual(["first", "second"]);
    second.resolve();
    await Promise.all([two, three]);
    expect(started).toEqual(["first", "second", "third"]);
  });

  it("gives up the queue wait at the signal and never runs the task", async () => {
    vi.stubGlobal("navigator", {});
    const {serializeRefresh, startDeadline} = await load();
    const holder = Promise.withResolvers<void>();
    const held = serializeRefresh("user-1:s1", () => holder.promise);
    const deadline = startDeadline(5);
    const task = vi.fn(async () => "rotated");

    await expect(serializeRefresh("user-1:s1", task, {signal: deadline.signal})).rejects.toMatchObject({name: "TimeoutError"});
    expect(task).not.toHaveBeenCalled();
    holder.resolve();
    await held;
  });

  it("keeps the next task behind the holder when a waiter gives up", async () => {
    vi.stubGlobal("navigator", {});
    const {serializeRefresh, startDeadline} = await load();
    const holder = Promise.withResolvers<void>();
    const started: string[] = [];
    const held = serializeRefresh("user-1:s1", async () => {
      started.push("holder");
      await holder.promise;
    });
    const deadline = startDeadline(5);
    const gaveUp = serializeRefresh("user-1:s1", async () => void started.push("gave up"), {signal: deadline.signal});
    await expect(gaveUp).rejects.toMatchObject({name: "TimeoutError"});
    const next = serializeRefresh("user-1:s1", async () => void started.push("next"));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(started).toEqual(["holder"]);
    holder.resolve();
    await Promise.all([held, next]);
    expect(started).toEqual(["holder", "next"]);
  });

  it("does not run unlocked when the lock wait with a signal times out", async () => {
    const timeout = new DOMException("The deadline passed", "TimeoutError");
    vi.stubGlobal("navigator", {locks: {request: () => Promise.reject(timeout)}});
    const {serializeRefresh, startDeadline} = await load();
    const deadline = startDeadline(10_000);
    const task = vi.fn(async () => "rotated");

    await expect(serializeRefresh("user-1:s1", task, {signal: deadline.signal})).rejects.toBe(timeout);
    expect(task).not.toHaveBeenCalled();
    deadline.clear();
  });
});
