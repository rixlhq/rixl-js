import {accessToken, expireAt, getToken, limitedAccessToken, refreshToken, removeTokens, requiresAction} from "./authStore";
import {initDeferred} from "./initialization";
import {REFRESH_LOCK_WAIT_MS, serializeRefresh, startDeadline} from "./refresh-lock";
import {isCurrentSignIn, personalOrgId, signInMarker} from "./sign-in-cookies";
import {adoptStoredRefreshToken} from "./stored-sign-in";
import {getLeftOrg} from "./tab-org";
import {decodeOrgClaims, isTokenExpired} from "./utils/jwt";

const MS_PER_SECOND = 1000;

/** Why `takeSession` could not hand the sign-in over. More values may be added in a minor release. */
export type TakeSessionReason = "left-org" | "sign-in-changed" | "lock-timeout" | "token-expired" | "not-personal-org";

/**
 * `takeSession` could not hand the sign-in over safely, and cleared nothing.
 * After `"sign-in-changed"`, `"lock-timeout"` or `"token-expired"` a second call
 * usually succeeds; after `"left-org"` or `"not-personal-org"` it fails the same way.
 */
export class TakeSessionError extends Error {
  readonly reason: TakeSessionReason;

  constructor(reason: TakeSessionReason) {
    super(`The sign-in could not be handed over: ${reason}`);
    this.name = "TakeSessionError";
    this.reason = reason;
  }
}

export interface TakenSession {
  accessToken: string;
  refreshToken: string;
  /** Whole seconds the access token has left. */
  expiresIn: number;
}

const holdsSignIn = (): boolean => {
  adoptStoredRefreshToken();
  return !!refreshToken.get() && !!signInMarker.get() && !limitedAccessToken.get() && !requiresAction.get();
};

const readAndEnd = (signIn: string): TakenSession | null => {
  adoptStoredRefreshToken();
  // Ended, not changed: another call already handed it over.
  if (!signInMarker.get() && !refreshToken.get()) return null;
  if (signInMarker.get() !== signIn || !isCurrentSignIn(signIn)) throw new TakeSessionError("sign-in-changed");

  const access = accessToken.get();
  const expiry = expireAt.get();
  if (!access || isTokenExpired(expiry)) throw new TakeSessionError("token-expired");
  if (decodeOrgClaims(access)?.orgId !== personalOrgId.get()) throw new TakeSessionError("not-personal-org");

  const session = {
    accessToken: access,
    // isCurrentSignIn() above means the sign-in, and so its refresh token, is still held.
    refreshToken: refreshToken.get()!,
    expiresIn: Math.max(0, Math.floor((expiry - Date.now()) / MS_PER_SECOND)),
  };
  removeTokens();
  return session;
};

const readUnderLock = async (signIn: string): Promise<TakenSession | null> => {
  const deadline = startDeadline(REFRESH_LOCK_WAIT_MS);
  try {
    return await serializeRefresh(signIn, async () => readAndEnd(signIn), {signal: deadline.signal});
  } catch (error) {
    if (deadline.signal.aborted && !(error instanceof TakeSessionError)) throw new TakeSessionError("lock-timeout");
    throw error;
  } finally {
    deadline.clear();
  }
};

/**
 * Reads the browser's sign-in and ends it here without revoking it, for the sign-in app to hand over.
 * Call it once per page. `null` without a sign-in. A refused refresh rejects with its `ApiError` and ends the sign-in; a
 * {@link TakeSessionError} clears nothing.
 * @experimental Removed when a one-time code replaces the fragment handoff.
 */
export const takeSession = async (): Promise<TakenSession | null> => {
  await initDeferred.promise;
  if (!holdsSignIn()) return null;

  // holdsSignIn() just checked it.
  const served = signInMarker.get()!;
  const token = await getToken();
  if (!holdsSignIn()) return null;
  if (!token) throw new TakeSessionError(getLeftOrg() ? "left-org" : "sign-in-changed");
  if (signInMarker.get() !== served) throw new TakeSessionError("sign-in-changed");

  return readUnderLock(served);
};
