"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { FiAlertCircle, FiCheckCircle, FiSearch, FiXCircle } from "react-icons/fi";

type Grade = "A+" | "A" | "A-" | "B" | "C" | "F";
type LegacyProbe = "accepted" | "rejected" | "unknown";
type HstsState = { status: "unknown" } | { status: "absent" } | { status: "present"; maxAge: number };
type SslError =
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
type SslReason =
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

interface SslResult {
  domain: string;
  valid: boolean;
  issuer?: string;
  subject?: string;
  validFrom?: string;
  validTo?: string;
  daysRemaining?: number;
  sans?: string[];
  protocol?: string;
  cipher?: string;
  keyType?: string;
  keyBits?: number;
  signatureAlgorithm?: string;
  chainTrusted?: boolean;
  nameMatches?: boolean;
  legacy?: { tls10: LegacyProbe; tls11: LegacyProbe };
  hsts?: HstsState;
  grade?: Grade;
  reasons?: SslReason[];
  error?: SslError;
}

interface ErrorResponse {
  error?: string;
}

const ERROR_TEXT: Record<SslError, string> = {
  unresolved: "This domain does not resolve to any address.",
  blocked: "This address is not public, so it cannot be checked.",
  refused: "The server refused the connection on port 443.",
  timeout: "The server did not answer in time.",
  "no-tls": "The server does not speak TLS on port 443.",
  connection: "The connection to port 443 failed.",
  "no-certificate": "The server did not present a certificate.",
  expired: "The certificate has expired.",
  "name-mismatch": "The certificate does not cover this domain.",
  "untrusted-chain": "The certificate chain is not trusted.",
};

const REASON_TEXT: Record<SslReason, string> = {
  "untrusted-chain": "The certificate chain is not trusted.",
  "name-mismatch": "The certificate does not cover this domain.",
  expired: "The certificate has expired.",
  "expires-7d": "The certificate expires in less than 7 days.",
  "expires-14d": "The certificate expires in less than 14 days.",
  "rsa-lt-1024": "The RSA key is shorter than 1024 bits.",
  "rsa-lt-2048": "The RSA key is shorter than 2048 bits.",
  "legacy-tls-accepted": "The server accepts TLS 1.0 or TLS 1.1.",
  "legacy-tls-untested": "TLS 1.0 and 1.1 support could not be tested.",
  "no-tls13": "The connection does not use TLS 1.3.",
  "hsts-missing": "The HSTS header is missing.",
  "hsts-short": "The HSTS max-age is shorter than six months.",
  "hsts-untested": "The HSTS header could not be checked.",
};

const LEGACY_TEXT: Record<LegacyProbe, string> = {
  accepted: "Accepted",
  rejected: "Rejected",
  unknown: "Unknown",
};

function gradeClass(grade: Grade): string {
  if (grade.startsWith("A")) return "text-green-400";
  if (grade === "B" || grade === "C") return "text-yellow-400";
  return "text-red-400";
}

function hstsText(hsts: HstsState | undefined): string {
  if (!hsts) return "—";
  if (hsts.status === "present") return `Present (max-age ${hsts.maxAge} s)`;
  if (hsts.status === "absent") return "Absent";
  return "Could not be checked";
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-border/20 bg-white/[0.02] p-4">
      <h2 className="mb-3 text-sm font-semibold text-primary">{title}</h2>
      {children}
    </div>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/15 py-2 last:border-0">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="min-w-0 break-all text-right font-mono text-xs text-text">{value}</dd>
    </div>
  );
}

export default function SslChecker() {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<SslResult | null>(null);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Accept a pasted URL too: keep only the host part.
    const domain = input
      .trim()
      .toLowerCase()
      .replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
      .split(/[/?#]/)[0];
    if (!domain) {
      setData(null);
      setError("Enter a domain, for example example.com.");
      return;
    }

    const params = new URLSearchParams({ domain });

    setLoading(true);
    setError("");
    setData(null);
    try {
      // The API runs a TLS handshake, two legacy probes and an HSTS request in parallel: allow up to 30 s.
      const res = await fetch(`/api/ssl?${params.toString()}`, { signal: AbortSignal.timeout(30_000) });
      const body = (await res.json()) as SslResult & ErrorResponse;
      if (!res.ok) {
        setError(body.error ?? "The check could not be completed.");
      } else {
        setData(body);
      }
    } catch {
      setError("The check could not be completed. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="domain" className="sr-only">Domain</label>
        <input
          id="domain"
          type="text"
          inputMode="url"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="example.com"
          autoComplete="off"
          spellCheck={false}
          maxLength={2000}
          className="flex-1 rounded-xl border border-border/40 bg-surface px-4 py-3 text-text placeholder:text-text-muted/50 focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 font-semibold text-background transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FiSearch aria-hidden="true" />
          {loading ? "Checking…" : "Check"}
        </button>
      </form>

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <FiAlertCircle className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {data && (
        <section aria-label="SSL results" className="space-y-4">
          {data.grade && (
            <Section title="Grade">
              <div className="flex items-baseline justify-between gap-3">
                <p className={`text-4xl font-bold ${gradeClass(data.grade)}`}>{data.grade}</p>
                <p className="flex items-center gap-2 text-sm text-text-muted">
                  {data.valid ? (
                    <FiCheckCircle className="text-green-400" aria-hidden="true" />
                  ) : (
                    <FiXCircle className="text-red-400" aria-hidden="true" />
                  )}
                  {data.valid ? "Certificate is valid for this domain" : "Certificate is not valid for this domain"}
                </p>
              </div>
              {data.reasons && data.reasons.length > 0 && (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-text-muted">
                  {data.reasons.map((reason) => (
                    <li key={reason}>{REASON_TEXT[reason]}</li>
                  ))}
                </ul>
              )}
            </Section>
          )}

          {data.error && (
            <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              <FiAlertCircle className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{ERROR_TEXT[data.error]}</span>
            </div>
          )}

          {data.issuer && (
            <Section title="Certificate">
              <dl>
                <Row label="Domain" value={data.domain} />
                <Row label="Issuer" value={data.issuer} />
                <Row label="Subject" value={data.subject} />
                <Row label="Valid from" value={data.validFrom?.slice(0, 10)} />
                <Row label="Valid until" value={data.validTo?.slice(0, 10)} />
                <Row label="Days remaining" value={data.daysRemaining} />
                <Row label="Key" value={`${data.keyType ?? "unknown"}${data.keyBits ? ` ${data.keyBits} bits` : ""}`} />
                <Row label="Signature" value={data.signatureAlgorithm ?? "—"} />
                <Row label="Chain trusted" value={data.chainTrusted ? "Yes" : "No"} />
                <Row label="Name matches" value={data.nameMatches ? "Yes" : "No"} />
                <Row label="Covered names" value={data.sans && data.sans.length > 0 ? data.sans.join(", ") : "—"} />
              </dl>
            </Section>
          )}

          {data.protocol !== undefined && (
            <Section title="Connection">
              <dl>
                <Row label="Protocol" value={data.protocol || "—"} />
                <Row label="Cipher" value={data.cipher || "—"} />
                <Row label="TLS 1.0" value={data.legacy ? LEGACY_TEXT[data.legacy.tls10] : "—"} />
                <Row label="TLS 1.1" value={data.legacy ? LEGACY_TEXT[data.legacy.tls11] : "—"} />
                <Row label="HSTS" value={hstsText(data.hsts)} />
              </dl>
            </Section>
          )}
        </section>
      )}
    </div>
  );
}
