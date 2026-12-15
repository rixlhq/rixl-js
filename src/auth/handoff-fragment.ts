import {decodeJwt} from "jose";

const MARKER_KEY = "rixl_handoff";
const ACCESS_KEY = "rixl_at";
const REFRESH_KEY = "rixl_rt";
const SIGNED_IN_KEY = "rixl_signin";
const PASSKEY_KEY = "rixl_passkey";

const HANDOFF_KEYS: ReadonlyArray<string> = [MARKER_KEY, ACCESS_KEY, REFRESH_KEY, "rixl_exp", SIGNED_IN_KEY, PASSKEY_KEY];

interface HandoffClaims {
  userId: string;
  signInId: string;
  orgId: string;
}

export interface HandoffFragment {
  refreshToken: string;
  claims: HandoffClaims;
  signedIn: boolean;
  passkeyCredentialId: string | undefined;
}

export type FragmentReading = {kind: "none"} | {kind: "malformed"} | {kind: "handoff"; handoff: HandoffFragment};

const keyOf = (part: string): string => {
  const eq = part.indexOf("=");
  return eq === -1 ? part : part.slice(0, eq);
};

const rawValueOf = (part: string): string => {
  const eq = part.indexOf("=");
  return eq === -1 ? "" : part.slice(eq + 1);
};

const decodeValue = (raw: string): string => new URLSearchParams(`k=${raw}`).get("k") ?? "";

const firstValue = (parts: ReadonlyArray<string>, key: string): string | undefined => {
  const part = parts.find((candidate) => keyOf(candidate) === key);
  return part === undefined ? undefined : decodeValue(rawValueOf(part));
};

const stripHandoffKeys = (parts: ReadonlyArray<string>): void => {
  const kept = parts.filter((part) => !HANDOFF_KEYS.includes(keyOf(part)));
  const {href, hash} = window.location;
  const base = href.slice(0, href.length - hash.length);
  const rest = kept.join("&");
  window.history.replaceState(window.history.state, "", kept.some(Boolean) ? `${base}#${rest}` : base);
};

const nonEmptyString = (value: unknown): value is string => typeof value === "string" && value.length > 0;

const claimsOf = (accessToken: string): HandoffClaims | undefined => {
  try {
    const {id, sign_in_id: signInId, org_id: orgId} = decodeJwt(accessToken);
    if (!nonEmptyString(id) || !nonEmptyString(signInId) || !nonEmptyString(orgId)) return undefined;
    return {userId: id, signInId, orgId};
  } catch {
    return undefined;
  }
};

// The sender sets the whole fragment, so a repeated key means someone else put one there.
const hasRepeatedKey = (parts: ReadonlyArray<string>): boolean => {
  const keys = parts.map(keyOf).filter((key) => HANDOFF_KEYS.includes(key));
  return new Set(keys).size !== keys.length;
};

const readHandoff = (parts: ReadonlyArray<string>): HandoffFragment | undefined => {
  if (hasRepeatedKey(parts)) return undefined;
  const accessToken = firstValue(parts, ACCESS_KEY);
  const refreshToken = firstValue(parts, REFRESH_KEY);
  const claims = accessToken ? claimsOf(accessToken) : undefined;
  if (!refreshToken || !claims) return undefined;

  return {
    refreshToken,
    claims,
    signedIn: firstValue(parts, SIGNED_IN_KEY) === "1",
    passkeyCredentialId: firstValue(parts, PASSKEY_KEY) || undefined,
  };
};

export const takeHandoffFragment = (): FragmentReading => {
  if (typeof window === "undefined" || !window.location || !window.history) return {kind: "none"};

  const parts = window.location.hash.slice(1).split("&");
  if (firstValue(parts, MARKER_KEY) !== "1") return {kind: "none"};

  stripHandoffKeys(parts);
  const handoff = readHandoff(parts);
  return handoff ? {kind: "handoff", handoff} : {kind: "malformed"};
};
