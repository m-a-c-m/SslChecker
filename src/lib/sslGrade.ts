export type SslGrade = "A+" | "A" | "A-" | "B" | "C" | "F";

export type LegacyProbe = "accepted" | "rejected" | "unknown";

export type HstsState =
  | { status: "unknown" }
  | { status: "absent" }
  | { status: "present"; maxAge: number };

export type SslReason =
  | "untrusted-chain"
  | "name-mismatch"
  | "expired"
  | "expires-7d"
  | "expires-14d"
  | "rsa-lt-1024"
  | "rsa-lt-2048"
  | "legacy-tls-accepted"
  | "legacy-tls-untested"
  | "no-tls13"
  | "hsts-missing"
  | "hsts-short"
  | "hsts-untested";

export interface SslFacts {
  chainTrusted: boolean;
  nameMatches: boolean;
  daysRemaining: number;
  rsaBits: number | null;
  protocol: string;
  legacy: { tls10: LegacyProbe; tls11: LegacyProbe };
  hsts: HstsState;
}

export type SslError =
  | "unresolved"
  | "blocked"
  | "refused"
  | "timeout"
  | "no-tls"
  | "connection"
  | "no-certificate"
  | "expired"
  | "name-mismatch"
  | "untrusted-chain";

export const HSTS_LONG_MAX_AGE = 15_552_000;

const ORDER: SslGrade[] = ["F", "C", "B", "A-", "A", "A+"];

export function sslNetworkError(code: string | undefined): SslError {
  if (code === "ECONNREFUSED") return "refused";
  if (code === "timeout" || code === "ETIMEDOUT") return "timeout";
  if (code === "ERR_SSL_WRONG_VERSION_NUMBER") return "no-tls";
  return "connection";
}

export function sslInvalidError(facts: Pick<SslFacts, "chainTrusted" | "nameMatches" | "daysRemaining">): SslError | undefined {
  if (facts.daysRemaining < 0) return "expired";
  if (!facts.nameMatches) return "name-mismatch";
  if (!facts.chainTrusted) return "untrusted-chain";
  return undefined;
}

export function parseHsts(value: string | null): HstsState {
  for (const directive of (value ?? "").split(";")) {
    const match = directive.trim().match(/^max-age\s*=\s*"?(\d+)"?$/i);
    if (match) return { status: "present", maxAge: Number(match[1]) };
  }
  return { status: "absent" };
}

export function sslGrade(facts: SslFacts): { grade: SslGrade; reasons: SslReason[] } {
  const caps: [SslReason, SslGrade][] = [];

  if (!facts.chainTrusted) caps.push(["untrusted-chain", "F"]);
  if (!facts.nameMatches) caps.push(["name-mismatch", "F"]);
  if (facts.daysRemaining < 0) caps.push(["expired", "F"]);
  else if (facts.daysRemaining < 7) caps.push(["expires-7d", "C"]);
  else if (facts.daysRemaining < 14) caps.push(["expires-14d", "B"]);

  if (facts.rsaBits !== null && facts.rsaBits < 1024) caps.push(["rsa-lt-1024", "F"]);
  else if (facts.rsaBits !== null && facts.rsaBits < 2048) caps.push(["rsa-lt-2048", "C"]);

  const { tls10, tls11 } = facts.legacy;
  if (tls10 === "accepted" || tls11 === "accepted") caps.push(["legacy-tls-accepted", "B"]);
  else if (tls10 === "unknown" || tls11 === "unknown") caps.push(["legacy-tls-untested", "A"]);

  if (facts.protocol !== "TLSv1.3") caps.push(["no-tls13", "A-"]);

  if (facts.hsts.status === "absent") caps.push(["hsts-missing", "A"]);
  else if (facts.hsts.status === "present" && facts.hsts.maxAge < HSTS_LONG_MAX_AGE) caps.push(["hsts-short", "A"]);
  else if (facts.hsts.status === "unknown") caps.push(["hsts-untested", "A"]);

  const grade = caps.reduce<SslGrade>((best, [, cap]) => (ORDER.indexOf(cap) < ORDER.indexOf(best) ? cap : best), "A+");
  return { grade, reasons: caps.map(([reason]) => reason) };
}
