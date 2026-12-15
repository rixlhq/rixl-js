/**
 * A stand-in for the gateway's refresh endpoint that answers each presented
 * refresh token from a script, so several live sign-ins and forged pairs can be
 * modelled. A token with no answer left is refused with 401.
 */
import {ApiError} from "../../auth/api/types";
import {createMockJWT} from "../utils/test-helpers";

export interface SignInRef {
  userId: string;
  signInId: string;
  orgId?: string;
}

export type GatewayAnswer =
  | {pair: SignInRef; lastActiveOrgId?: string}
  | {status: number}
  | "network"
  | "limited"
  | "hang"
  | {held: Promise<GatewayAnswer>};

interface RefreshCall {
  body: {refresh_token?: string; org_id?: string};
  signal?: AbortSignal;
}

export const accessTokenFor = ({userId, signInId, orgId = "org-personal"}: SignInRef, jti = 0): string =>
  createMockJWT({id: userId, sign_in_id: signInId, org_id: orgId, jti});

export const createFakeGateway = () => {
  const scripts = new Map<string, GatewayAnswer[]>();
  const requests: Array<{token?: string; orgId?: string}> = [];
  let issued = 0;

  const pairFor = (signIn: SignInRef, lastActiveOrgId = "") => {
    issued += 1;
    return {
      access_token: accessTokenFor(signIn, issued),
      refresh_token: `rotated-${issued}`,
      expires_in: 900,
      last_active_org_id: lastActiveOrgId,
    };
  };

  const hang = (signal?: AbortSignal) =>
    new Promise<never>((_resolve, reject) => {
      signal?.addEventListener("abort", () => reject(signal.reason), {once: true});
    });

  const answerWith = async (answer: GatewayAnswer, orgId: string | undefined, signal?: AbortSignal): Promise<{data: unknown}> => {
    if (answer === "network") throw new TypeError("Failed to fetch");
    if (answer === "hang") return hang(signal);
    if (answer === "limited") return {data: {access_token: createMockJWT({}), requires_action: "add_email"}};
    if ("held" in answer) return answerWith(await answer.held, orgId, signal);
    if ("status" in answer) throw new ApiError("refused", answer.status, "/auth/v1/token", {error: "refused"});
    return {data: pairFor({orgId, ...answer.pair}, answer.lastActiveOrgId)};
  };

  return {
    /** Scripts the answers to `token`, one per request, in order. */
    answer: (token: string, ...answers: GatewayAnswer[]) => void scripts.set(token, answers),
    /** The tokens an interactive sign-in returns. */
    pairFor,
    refresh: ({body, signal}: RefreshCall) => {
      requests.push({token: body.refresh_token, orgId: body.org_id});
      const answer = scripts.get(body.refresh_token ?? "")?.shift() ?? {status: 401};
      return answerWith(answer, body.org_id, signal);
    },
    requests,
    requestsFor: (token: string) => requests.filter((request) => request.token === token).length,
  };
};

/** Web Locks for tests: one holder per name, granted in request order, honoring the request's signal. */
export const createLocks = () => {
  const chains = new Map<string, Promise<unknown>>();
  const request = <T>(name: string, options: {signal?: AbortSignal}, task: () => Promise<T>): Promise<T> => {
    const previous = chains.get(name) ?? Promise.resolve();
    const {signal} = options;
    const turn = new Promise<void>((resolve, reject) => {
      if (signal?.aborted) return reject(signal.reason);
      signal?.addEventListener("abort", () => reject(signal.reason), {once: true});
      void previous.then(
        () => resolve(),
        () => resolve()
      );
    });
    const run = turn.then(task);
    chains.set(
      name,
      Promise.allSettled([previous, run]).then(() => undefined)
    );
    return run;
  };
  /** Holds `name` until the returned release is called, as another tab mid-refresh would. */
  const hold = (name: string): (() => void) => {
    const released = Promise.withResolvers<void>();
    void request(name, {}, () => released.promise);
    return released.resolve;
  };
  return {locks: {request}, hold};
};
