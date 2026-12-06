/**
 * The channel tabs announce a logout on, and which messages on it count as one.
 */
import {describe, it, expect, afterEach, vi} from "vite-plus/test";
import {resetSharedRuntime} from "../setup/shared-runtime-reset";
import {LOGOUT_CHANNEL} from "../setup/tabs";

const load = async () => {
  resetSharedRuntime();
  vi.resetModules();
  return import("../../auth/logout-channel");
};

const openChannels: BroadcastChannel[] = [];
const otherTab = () => {
  const channel = new BroadcastChannel(LOGOUT_CHANNEL);
  openChannels.push(channel);
  return channel;
};

afterEach(() => {
  vi.unstubAllGlobals();
  for (const channel of openChannels.splice(0)) channel.close();
});

describe("onLogoutElsewhere", () => {
  it.each([
    ["a sign-in", "user-1:s1"],
    ["no sign-in", undefined],
  ])("hands over the logout of %s", async (_case, signIn) => {
    const {onLogoutElsewhere} = await load();
    const handler = vi.fn();
    onLogoutElsewhere(handler);

    otherTab().postMessage({type: "logout", signIn});

    await vi.waitFor(() => expect(handler).toHaveBeenCalledExactlyOnceWith(signIn));
  });

  it.each([
    ["no message", null],
    ["another message type", {type: "login", signIn: "user-1:s1"}],
    ["a sign-in that is not a string", {type: "logout", signIn: 42}],
  ])("ignores %s", async (_case, message) => {
    const {onLogoutElsewhere} = await load();
    const handler = vi.fn();
    onLogoutElsewhere(handler);
    const tab = otherTab();

    tab.postMessage(message);
    tab.postMessage({type: "logout", signIn: "user-1:last"});

    await vi.waitFor(() => expect(handler).toHaveBeenCalled());
    expect(handler).toHaveBeenCalledExactlyOnceWith("user-1:last");
  });
});

describe("announceLogout", () => {
  it("tells the other tabs which sign-in ended", async () => {
    const {announceLogout} = await load();
    const received = vi.fn();
    otherTab().addEventListener("message", (event: MessageEvent) => received(event.data));

    announceLogout("user-1:s1");

    await vi.waitFor(() => expect(received).toHaveBeenCalledExactlyOnceWith({type: "logout", signIn: "user-1:s1"}));
  });

  it("opens no channel outside a browser, where an open one keeps the process alive", async () => {
    const Channel = vi.fn();
    vi.stubGlobal("BroadcastChannel", Channel);
    vi.stubGlobal("window", undefined);

    const {announceLogout} = await load();
    announceLogout("user-1:s1");

    expect(Channel).not.toHaveBeenCalled();
  });

  it("does nothing where the browser has no BroadcastChannel", async () => {
    vi.stubGlobal("BroadcastChannel", undefined);
    const {announceLogout, onLogoutElsewhere} = await load();

    expect(() => {
      onLogoutElsewhere(vi.fn());
      announceLogout("user-1:s1");
    }).not.toThrow();
  });
});
