import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import * as tls from "tls";
import { clientIp, createRateLimiter } from "@/lib/rateLimit";
import { isBlockedHostname, pinnedLookup, resolvePublic, safeFetch } from "@/lib/ssrfGuard";
import {
  parseHsts,
  sslGrade,
  sslInvalidError,
  sslNetworkError,
  type HstsState,
  type LegacyProbe,
  type SslError,
  type SslGrade,
  type SslReason,
} from "@/lib/sslGrade";

export const runtime = "nodejs";

const MAX_REQUESTS = 10;
const WINDOW_MS = 60_000;

const checkRateLimit = createRateLimiter(MAX_REQUESTS, WINDOW_MS);

const schema = z.object({
  domain: z
    .string()
    .max(253)
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9\-.]{0,252}[a-zA-Z0-9]$|^[a-zA-Z0-9]{1}$/, "Invalid domain")
    .refine((v) => !isBlockedHostname(v), "Blocked"),
});

export interface SslResult {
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
  grade?: SslGrade;
  reasons?: SslReason[];
  error?: SslError;
}

type Pin = { address: string; family: 4 | 6 };

interface Handshake {
  issuer: string;
  subject: string;
  validFrom: string;
  validTo: string;
  daysRemaining: number;
  sans: string[];
  protocol: string;
  cipher: string;
  keyType: string;
  keyBits?: number;
  signatureAlgorithm?: string;
  chainTrusted: boolean;
  nameMatches: boolean;
}

function handshake(domain: string, pin: Pin): Promise<Handshake | { error: SslError }> {
  return new Promise((resolve) => {
    let done = false;

    // Without these two options, a server that only speaks TLS 1.0/1.1 never presents its certificate.
    const socket = tls.connect({
      host: domain,
      port: 443,
      servername: domain,
      rejectUnauthorized: false,
      minVersion: "TLSv1",
      ciphers: "DEFAULT@SECLEVEL=0",
      lookup: pinnedLookup(pin.address, pin.family),
    });

    const finish = (result: Handshake | { error: SslError }) => {
      if (done) return;
      done = true;
      socket.destroy();
      resolve(result);
    };

    socket.on("secureConnect", () => {
      const cert = socket.getPeerCertificate();
      if (!cert || !cert.subject || !cert.valid_to) {
        finish({ error: "no-certificate" });
        return;
      }

      const issuer = cert.issuer as unknown as Record<string, string>;
      const subject = cert.subject as unknown as Record<string, string>;
      const validTo = new Date(cert.valid_to);
      const validFrom = new Date(cert.valid_from);
      const authorizationError = socket.authorized ? undefined : String(socket.authorizationError);
      const x509 = socket.getPeerX509Certificate();
      const sans: string[] = cert.subjectaltname
        ? cert.subjectaltname
            .split(", ")
            .filter((s) => s.startsWith("DNS:"))
            .map((s) => s.slice(4))
        : [];

      finish({
        issuer: issuer.O || issuer.CN || "Unknown",
        subject: subject.CN || domain,
        validFrom: validFrom.toISOString(),
        validTo: validTo.toISOString(),
        daysRemaining: Math.floor((validTo.getTime() - Date.now()) / 86_400_000),
        sans,
        protocol: socket.getProtocol() ?? "",
        cipher: socket.getCipher()?.name ?? "",
        keyType: x509?.publicKey.asymmetricKeyType ?? "unknown",
        keyBits: cert.bits,
        signatureAlgorithm: (x509 as { signatureAlgorithm?: string } | undefined)?.signatureAlgorithm,
        chainTrusted:
          !authorizationError ||
          authorizationError === "CERT_HAS_EXPIRED" ||
          authorizationError === "ERR_TLS_CERT_ALTNAME_INVALID",
        nameMatches: tls.checkServerIdentity(domain, cert) === undefined,
      });
    });

    socket.on("error", (err: Error & { code?: string }) => finish({ error: sslNetworkError(err.code) }));

    socket.setTimeout(8_000, () => {
      finish({ error: "timeout" });
    });
  });
}

function probeLegacy(domain: string, pin: Pin, version: "TLSv1" | "TLSv1.1"): Promise<LegacyProbe> {
  return new Promise((resolve) => {
    let done = false;

    // Without SECLEVEL=0, local OpenSSL refuses TLS 1.0/1.1 before sending anything, so the probe would say nothing about the server.
    const socket = tls.connect({
      host: domain,
      port: 443,
      servername: domain,
      rejectUnauthorized: false,
      minVersion: version,
      maxVersion: version,
      ciphers: "DEFAULT@SECLEVEL=0",
      lookup: pinnedLookup(pin.address, pin.family),
    });

    const finish = (result: LegacyProbe) => {
      if (done) return;
      done = true;
      socket.destroy();
      resolve(result);
    };

    socket.on("secureConnect", () => {
      finish(socket.getProtocol() === version ? "accepted" : "unknown");
    });

    socket.on("error", (err: Error & { code?: string }) => {
      finish(/ALERT|UNSUPPORTED_PROTOCOL|WRONG_VERSION_NUMBER|^ECONNRESET$/.test(err.code ?? "") ? "rejected" : "unknown");
    });

    socket.setTimeout(5_000, () => {
      finish("unknown");
    });
  });
}

async function checkHsts(domain: string): Promise<HstsState> {
  try {
    const result = await safeFetch(`https://${domain}/`, { method: "HEAD", signal: AbortSignal.timeout(5_000) }, 0);
    if (!result.ok) return { status: "unknown" };
    return parseHsts(result.res.headers.get("strict-transport-security"));
  } catch {
    return { status: "unknown" };
  }
}

export async function GET(req: NextRequest) {
  if (!checkRateLimit(clientIp(req.headers))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const parsed = schema.safeParse({ domain: req.nextUrl.searchParams.get("domain") ?? "" });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid domain" }, { status: 400 });
  }
  const domain = parsed.data.domain;

  const guard = await resolvePublic(`https://${domain}`);
  if (!guard.ok) {
    return NextResponse.json({ domain, valid: false, error: guard.unresolved ? "unresolved" : "blocked" } satisfies SslResult);
  }

  const [hs, tls10, tls11, hsts] = await Promise.all([
    handshake(domain, guard),
    probeLegacy(domain, guard, "TLSv1"),
    probeLegacy(domain, guard, "TLSv1.1"),
    checkHsts(domain),
  ]);

  if ("error" in hs) {
    return NextResponse.json({ domain, valid: false, error: hs.error } satisfies SslResult);
  }

  const error = sslInvalidError(hs);
  const valid = error === undefined;
  const legacy = { tls10, tls11 };
  const { grade, reasons } = sslGrade({
    chainTrusted: hs.chainTrusted,
    nameMatches: hs.nameMatches,
    daysRemaining: hs.daysRemaining,
    rsaBits: hs.keyType === "rsa" ? (hs.keyBits ?? null) : null,
    protocol: hs.protocol,
    legacy,
    hsts,
  });

  const result: SslResult = {
    domain,
    valid,
    issuer: hs.issuer,
    subject: hs.subject,
    validFrom: hs.validFrom,
    validTo: hs.validTo,
    daysRemaining: hs.daysRemaining,
    sans: hs.sans,
    protocol: hs.protocol,
    cipher: hs.cipher,
    keyType: hs.keyType,
    keyBits: hs.keyBits,
    signatureAlgorithm: hs.signatureAlgorithm,
    chainTrusted: hs.chainTrusted,
    nameMatches: hs.nameMatches,
    legacy,
    hsts,
    grade,
    reasons,
    error,
  };
  return NextResponse.json(result);
}
