import {atom, type ReadableAtom, type WritableAtom} from "nanostores";
import {shared} from "../shared-runtime";
import {removeTokens} from "./authStore";
import {persistSignInTokens} from "./api/tokens";
import {refreshTokens} from "./api/refresh-tokens";
import {ApiError} from "./api/types";
import {HANDOFF_VERIFY_TIMEOUT_MS, HTTP_STATUS} from "./constants";
import {readStoreCookies} from "./cookie";
import {takeHandoffFragment, type HandoffFragment} from "./handoff-fragment";
import {AuthProvider} from "./providers";
import {serializeRefresh, startDeadline} from "./refresh-lock";
import {isRefusedSignIn, signInMarker} from "./sign-in-cookies";
import {captureSignInContext, isSignInContextCurrent} from "./sign-in-context";
import {adoptStoredRefreshToken} from "./stored-sign-in";
import {refreshToken} from "./token-atoms";
import {decodeOrgClaims} from "./utils/jwt";
import {isLimitedScopeTokenResponse} from "./utils/requires-action";
import type {TokenResponse} from "./types";

/** Why a handed-over session was not stored. More values may be added in a minor release. */
export type HandoffFailureReason =
  | "malformed"
  | "refused"
  | "rate-limited"
  | "server-error"
  | "network"
  | "timeout"
  | "other-sign-in"
  | "limited"
  | "context-changed"
  | "store-failed"
  | "internal";

/**
 * What became of a handed-over session. `"pending"` until `connect()` with `auth` settles it.
 * More results and reasons may be added in a minor release.
 */
export type Handoff =
  | {result: "pending" | "none" | "same-sign-in" | "other-user"; signedIn: false}
  | {
      result: "stored";
      /** The sign-in app saw the user sign in just now. */
      signedIn: boolean;
      /** The passkey the user signed in with, a public credential ID. */
      passkeyCredentialId?: string;
    }
  | {
      result: "failed";
      reason: HandoffFailureReason;
      /** The gateway's HTTP status, for `"refused"`, and for `"server-error"` unless a success response was unusable. */
      status?: number;
      signedIn: false;
    };

export type HandoffResult = Handoff["result"];

const NONE: Handoff = {result: "none", signedIn: false};

const handoffState: WritableAtom<Handoff> = shared("handoff", () => atom<Handoff>({result: "pending", signedIn: false}));

/** The outcome of a session handed over in this page's URL, settled before `connect()` with `auth` resolves. */
export const handoff: ReadableAtom<Handoff> = handoffState;

const failed = (reason: HandoffFailureReason, status?: number): Handoff => ({result: "failed", reason, status, signedIn: false});

interface PendingHandoff {
  started: boolean;
  generation: number;
  fragment?: HandoffFragment;
  settling?: Promise<void>;
  stopWatching?: () => void;
}

const initialPending = (): PendingHandoff => ({started: false, generation: 0});

const pending = shared("handoffPending", initialPending);

const settle = (outcome: Handoff, storedFor?: string): void => {
  pending.stopWatching?.();
  pending.stopWatching = undefined;
  if (outcome.result === "none") return handoffState.set(outcome);

  adoptStoredRefreshToken();
  const marker = signInMarker.get();
  // Another tab may have signed in between the store and now: the outcome no longer describes this tab.
  handoffState.set(storedFor && marker !== storedFor ? NONE : outcome);
  pending.stopWatching = signInMarker.listen((current) => {
    if (current === marker) return;
    pending.stopWatching?.();
    pending.stopWatching = undefined;
    handoffState.set(NONE);
  });
};

const markerOf = ({userId, signInId}: HandoffFragment["claims"]): string => `${userId}:${signInId}`;

const userOf = (marker: string): string => marker.slice(0, marker.lastIndexOf(":"));

const heldSignIn = (): string | undefined => {
  adoptStoredRefreshToken();
  const marker = signInMarker.get();
  return refreshToken.get() && marker ? marker : undefined;
};

const isTransient = (error: unknown): boolean =>
  !(error instanceof ApiError) || error.status === 0 || error.status >= HTTP_STATUS.INTERNAL_SERVER_ERROR;

const present = (fragment: HandoffFragment, signal: AbortSignal): ReturnType<typeof refreshTokens> =>
  refreshTokens(AuthProvider.BEARER, {token: fragment.refreshToken}, {orgId: fragment.claims.orgId, signal});

const presentWithRetry = async (fragment: HandoffFragment, signal: AbortSignal): ReturnType<typeof refreshTokens> => {
  try {
    return await present(fragment, signal);
  } catch (error) {
    if (signal.aborted || !isTransient(error)) throw error;
    return present(fragment, signal);
  }
};

const failureOf = (error: unknown, signal: AbortSignal): Handoff => {
  if (signal.aborted) return failed("timeout");
  if (!(error instanceof ApiError) || error.status === 0) return failed("network");
  if (error.status === HTTP_STATUS.TOO_MANY_REQUESTS) return failed("rate-limited");
  if (error.status >= HTTP_STATUS.INTERNAL_SERVER_ERROR) return failed("server-error", error.status);
  return failed("refused", error.status);
};

type SignInContext = ReturnType<typeof captureSignInContext>;

const isForHandoff = (response: TokenResponse, {claims}: HandoffFragment): boolean => {
  const issued = decodeOrgClaims(response.access_token);
  return !!issued && issued.userId === claims.userId && issued.signInId === claims.signInId;
};

// A held sign-in that another tab's refresh found dead is not a sign-out: the user just signed in again.
const onlyHeldWasRefused = (context: SignInContext): boolean => {
  const current = captureSignInContext();
  return (
    current.generation === context.generation && current.limited === context.limited && !current.marker && isRefusedSignIn(context.marker)
  );
};

const store = (response: TokenResponse, fragment: HandoffFragment, context: SignInContext): Handoff => {
  if (!isForHandoff(response, fragment)) return failed("other-sign-in");
  if (!isSignInContextCurrent(context) && !onlyHeldWasRefused(context)) return failed("context-changed");
  if (!persistSignInTokens(response)) return failed("server-error");
  if (readStoreCookies()["signIn"] !== markerOf(fragment.claims)) {
    removeTokens();
    return failed("store-failed");
  }

  return {result: "stored", signedIn: fragment.signedIn, passkeyCredentialId: fragment.passkeyCredentialId};
};

const verifyInQueue = async (fragment: HandoffFragment, context: SignInContext, signal: AbortSignal): Promise<Handoff> => {
  if (heldSignIn() === markerOf(fragment.claims)) return {result: "same-sign-in", signedIn: false};

  try {
    const response = await presentWithRetry(fragment, signal);
    return isLimitedScopeTokenResponse(response) ? failed("limited") : store(response, fragment, context);
  } catch (error) {
    return failureOf(error, signal);
  }
};

const verify = async (fragment: HandoffFragment, context: SignInContext): Promise<Handoff> => {
  const deadline = startDeadline(HANDOFF_VERIFY_TIMEOUT_MS);
  const {signal} = deadline;
  try {
    return await serializeRefresh(markerOf(fragment.claims), () => verifyInQueue(fragment, context, signal), {signal});
  } catch {
    return deadline.signal.aborted ? failed("timeout") : failed("internal");
  } finally {
    deadline.clear();
  }
};

const classifyAndVerify = (fragment: HandoffFragment): Promise<Handoff> | Handoff => {
  const held = heldSignIn();
  const target = markerOf(fragment.claims);
  if (held === target) return {result: "same-sign-in", signedIn: false};
  if (held && userOf(held) !== fragment.claims.userId) return {result: "other-user", signedIn: false};
  return verify(fragment, captureSignInContext());
};

const keepsEarlierOutcome = (): boolean => pending.started && ["pending", "stored"].includes(handoffState.get().result);

const readFragment = (): number | undefined => {
  const reading = takeHandoffFragment();
  if (reading.kind === "handoff") {
    pending.generation += 1;
    Object.assign(pending, {fragment: reading.handoff, settling: undefined});
    handoffState.set({result: "pending", signedIn: false});
    return pending.generation;
  }
  if (reading.kind === "malformed" && !keepsEarlierOutcome()) settle(failed("malformed"));
  else if (!pending.started) settle(NONE);
  return undefined;
};

/**
 * A second startup in the same page finds the fragment already stripped, and keeps the first one's handoff.
 * @returns The handoff this startup read, for `abandonHandoff`
 */
export const takeHandoff = (accept: boolean | undefined): number | undefined => {
  if (!accept) {
    if (!pending.started) settle(NONE);
    return undefined;
  }
  try {
    return readFragment();
  } catch {
    settle(failed("internal"));
    return undefined;
  } finally {
    pending.started = true;
  }
};

const settleTaken = async (fragment: HandoffFragment, generation: number): Promise<void> => {
  let outcome: Handoff;
  try {
    outcome = await classifyAndVerify(fragment);
  } catch {
    outcome = failed("internal");
  }
  if (generation === pending.generation) settle(outcome, outcome.result === "stored" ? markerOf(fragment.claims) : undefined);
};

export const settleHandoff = async (): Promise<void> => {
  const {fragment} = pending;
  if (fragment) {
    pending.fragment = undefined;
    pending.settling = settleTaken(fragment, pending.generation);
  }
  await pending.settling;
};

export const abandonHandoff = (taken: number | undefined): void => {
  if (taken === undefined || taken !== pending.generation || !pending.fragment) return;
  pending.fragment = undefined;
  settle(failed("internal"));
};
