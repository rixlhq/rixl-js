import {shared} from "../shared-runtime";
import {GLOBAL_PREFIX} from "./constants";

const REFRESH_LOCK = `${GLOBAL_PREFIX}_refresh`;
// Requests have no timeout, so a tab whose refresh hangs would hold the lock and
// stall every other tab behind it.
export const REFRESH_LOCK_WAIT_MS = 10_000;

type RefreshTask<T> = () => Promise<T>;

export interface RefreshQueueOptions {
  /** Ends the wait for the queue and the lock. The task is then never run, not even unlocked. */
  signal?: AbortSignal;
}

export const startDeadline = (ms: number): {signal: AbortSignal; clear: () => void} => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException("The deadline passed", "TimeoutError")), ms);
  return {signal: controller.signal, clear: () => clearTimeout(timer)};
};

const untilAborted = (signal: AbortSignal): Promise<never> =>
  new Promise((_resolve, reject) => {
    if (signal.aborted) reject(signal.reason);
    signal.addEventListener("abort", () => reject(signal.reason), {once: true});
  });

/** Runs the refresh under a lock held across tabs, where the browser has one. */
const acrossTabs = async <T>(lock: string, task: RefreshTask<T>, signal?: AbortSignal): Promise<T> => {
  if (typeof navigator === "undefined" || !navigator.locks) return task();
  if (signal) return navigator.locks.request(lock, {signal}, task);

  let granted = false;
  try {
    return await navigator.locks.request(lock, {signal: AbortSignal.timeout(REFRESH_LOCK_WAIT_MS)}, () => {
      granted = true;
      return task();
    });
  } catch (error) {
    // Waited too long for the lock: refresh without it, as browsers without locks do.
    if (!granted && error instanceof DOMException && error.name === "TimeoutError") return task();
    throw error;
  }
};

const tails = shared("signInRotationQueues", () => new Map<string, Promise<void>>());

/** Serializes rotations for one sign-in without waiting for a previous sign-in's requests. */
export const serializeRefresh = <T>(signIn: string | undefined, task: RefreshTask<T>, {signal}: RefreshQueueOptions = {}): Promise<T> => {
  const lock = signIn ? `${REFRESH_LOCK}:${signIn}` : REFRESH_LOCK;
  const previous = tails.get(lock) ?? Promise.resolve();
  const turn = signal ? Promise.race([previous, untilAborted(signal)]) : previous;
  const run = turn.then(() => acrossTabs(lock, task, signal));
  const tail = Promise.allSettled([previous, run]).then(() => undefined);
  tails.set(lock, tail);
  void tail.then(() => {
    if (tails.get(lock) === tail) tails.delete(lock);
  });
  return run;
};
