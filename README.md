# 🔐 SSL Certificate Checker — Free Online Tool

**Free SSL checker.** Inspect the TLS certificate of any domain: validity dates, issuer, covered names, legacy protocol support, HSTS and a security grade from A+ to F. No sign-up, no ads, no API key.

🌐 **Live demo:** [miguelacm.es/tools/ssl-checker](https://miguelacm.es/tools/ssl-checker)

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss)](https://tailwindcss.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-green)](LICENSE)

---

## ✨ Features

- **🔐 Certificate details:** Issuer, subject, validity dates, days remaining, covered names, key type and signature algorithm.
- **🔌 Connection details:** Negotiated TLS version and cipher.
- **🕰 Legacy protocols:** Checks whether the server still accepts TLS 1.0 and TLS 1.1.
- **🛡 HSTS:** Reads the `Strict-Transport-Security` header and its `max-age`.
- **🏅 Security grade:** A letter grade from A+ to F, with the reasons behind it.
- **🔒 Public addresses only:** Loopback, private and link-local addresses are refused, and the connection is pinned to the address that was validated.
- **⚡ Rate limited:** 10 checks per minute per client IP.
- **📦 Embeddable:** Use it as an iframe on any website.
- **📄 Open source:** MIT license, use it freely.

---

## 🚀 Quick start

```bash
git clone https://github.com/m-a-c-m/SslChecker.git
cd SslChecker
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), type a domain such as `example.com` and press **Check**. A pasted URL works too: only the host part is used.

### Environment variables (optional)

```env
NEXT_PUBLIC_SITE_URL=https://miguelacm.es/tools/ssl-checker
NEXT_PUBLIC_EMBED_URL=https://miguelacm.es/embed/ssl-checker
```

### API

```
GET /api/ssl?domain=example.com
```

Returns JSON with `domain`, `valid`, the certificate and connection fields, `legacy`, `hsts`, `grade`, `reasons` and `error` when the check fails. Responses are `400` for an invalid domain and `429` when the rate limit is reached.

---

## 📦 Embed on your website

### Iframe

```html
<iframe
  src="https://miguelacm.es/embed/ssl-checker"
  width="100%"
  height="700"
  style="border:none;border-radius:12px;"
  title="SSL Certificate Checker — miguelacm.es"
  loading="lazy"
></iframe>
```

### Link with attribution

```html
<a href="https://miguelacm.es/tools/ssl-checker" target="_blank" rel="noopener">
  SSL Certificate Checker — free tool by MACM
</a>
```

---

## 🛠 Tech Stack

| Technology | Version | Purpose |
|---|---|---|
| [Next.js](https://nextjs.org) | 16 | React framework + API route |
| [TypeScript](https://www.typescriptlang.org) | 5 | Type safety |
| [Tailwind CSS](https://tailwindcss.com) | 4 | Styling |
| [Zod](https://zod.dev) | 4 | Input validation |
| [react-icons](https://react-icons.github.io/react-icons/) | 5 | Icons |

---

## 📄 License

MIT © [Miguel Ángel Colorado Marin (MACM)](https://miguelacm.es)

Built by **[MACM](https://miguelacm.es)**, Full Stack Developer & Cybersecurity Specialist from Guadalajara, Spain.

- 🌐 Portfolio: [miguelacm.es](https://miguelacm.es)
- 💼 LinkedIn: [linkedin.com/in/macm](https://www.linkedin.com/in/macm/)
- 🐙 GitHub: [github.com/m-a-c-m](https://github.com/m-a-c-m)
