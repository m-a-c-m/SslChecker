import type { Metadata } from "next";
import SslChecker from "@/components/SslChecker";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://miguelacm.es/tools/ssl-checker";
const EMBED_URL = process.env.NEXT_PUBLIC_EMBED_URL || "https://miguelacm.es/embed/ssl-checker";
const DESCRIPTION =
  "Inspect the TLS certificate of any domain: validity, issuer, covered names, legacy protocol support and a security grade. No sign-up.";

export const metadata: Metadata = {
  title: "SSL Certificate Checker — Free Online Tool",
  description: DESCRIPTION,
  alternates: { canonical: SITE_URL },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "SSL Certificate Checker",
  url: SITE_URL,
  description: DESCRIPTION,
  applicationCategory: "UtilityApplication",
  operatingSystem: "Web",
  inLanguage: "en",
  offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
  author: { "@type": "Person", name: "Miguel Ángel Colorado Marin", url: "https://miguelacm.es" },
};

const FEATURES = [
  { icon: "🔐", title: "Certificate details", desc: "Issuer, subject, validity dates and the names the certificate covers." },
  { icon: "🏅", title: "Security grade", desc: "A letter grade based on the certificate, legacy TLS support and HSTS." },
  { icon: "⚡", title: "Fair usage", desc: "Requests are rate limited per client IP to keep the service available for everyone." },
];

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main className="min-h-screen px-4 py-12">
        <div className="mx-auto max-w-4xl">
          <header className="mb-10 text-center">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-1.5 text-sm text-primary">
              Free tool · Open source
            </p>
            <h1 className="mb-3 text-4xl font-bold text-white md:text-5xl">SSL Certificate Checker</h1>
            <p className="mb-2 text-lg text-text-muted">{DESCRIPTION}</p>
            <p className="text-sm text-text-muted/60">
              By{" "}
              <a href="https://miguelacm.es" target="_blank" rel="noopener noreferrer" className="gradient-text font-medium hover:opacity-80 transition-opacity">
                MACM
              </a>{" "}
              · No sign-up · No ads
            </p>
          </header>

          <div className="glass rounded-2xl border border-border/20 p-6 md:p-8">
            <SslChecker />
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {FEATURES.map((item) => (
              <div key={item.title} className="glass rounded-xl border border-border/15 p-5">
                <span className="mb-3 block text-2xl">{item.icon}</span>
                <h2 className="mb-1 font-semibold text-white">{item.title}</h2>
                <p className="text-sm leading-relaxed text-text-muted">{item.desc}</p>
              </div>
            ))}
          </div>

          <section className="mt-8 rounded-xl border border-border/20 bg-white/[0.03] p-6">
            <h2 className="mb-2 font-semibold text-white">Embed this tool on your website</h2>
            <p className="mb-4 text-sm text-text-muted">Add SSL Certificate Checker to any page with a simple iframe, or link to it with attribution.</p>
            <div className="mb-3 rounded-lg bg-black/40 p-3">
              <p className="mb-1 text-xs text-text-muted/60">Iframe:</p>
              <code className="break-all text-xs text-green-400">{`<iframe src="${EMBED_URL}" width="100%" height="700" style="border:none;border-radius:12px;" title="SSL Certificate Checker — miguelacm.es" loading="lazy"></iframe>`}</code>
            </div>
            <div className="rounded-lg bg-black/40 p-3">
              <p className="mb-1 text-xs text-text-muted/60">Link with attribution:</p>
              <code className="break-all text-xs text-green-400">{`<a href="${SITE_URL}" target="_blank" rel="noopener">SSL Certificate Checker — free tool by MACM</a>`}</code>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
