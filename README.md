# PhysioNiva website

Responsive web port of the PhysioNiva Android prototype. The patient, physio,
and owner screens, booking flow, exercise and diet information, health tools,
physio registration, UPI QR/payment intent, support contacts, and public
physio-contact opt-in are in `public/`.

## Run the website

Open `public/index.html` directly or serve the static files locally:

```sh
python3 -m http.server 8080 --directory public
```

The static website runs at `http://localhost:8080`. Its current record adapter
stores data in the visitor's browser only. It does not synchronize records
between devices or provide secure accounts.

## Deploy and configure AI help

Deploy this repository to Vercel so `public/` is served as the website and
`api/assistant.js` runs as a serverless function. Configure `GEMINI_API_KEY`
as a **server-side environment secret** in the hosting dashboard (optionally
set `GEMINI_MODEL`). Never put a provider key in browser code or commit it.
Without that secret, the assistant returns a clear not-configured message.
The assistant provides general information only; it is not medical advice.
AI provider usage can incur charges; set provider quotas and hosting limits.

Select English, Hindi, or Telugu in the website language menu. The current
prototype translates key navigation labels; it is not a complete translation
of all content.

Run the included checks with:

```sh
node --test tests/*.test.js
```

## Important production limitations

This is a website conversion/prototype, **not a production-ready patient
service**. The browser-local data adapter and local owner password from the
prototype are not secure authentication or shared storage. Do not enter real
patient data or use this as a clinical record system.

UPI links and QR codes can launch a payment app, but the website cannot verify
that money arrived. A browser redirect or user click is not proof of payment.
Do not mark a booking paid until a server verifies a payment provider's
signed webhook. This repository does not yet include PhonePe/Paytm merchant
integration or credentials.

Email/WhatsApp booking notifications, owner email password reset, physio email
OTP, session completion management, and cross-device physio/owner dashboards
need a trusted backend, authenticated authorization rules, and configured
email/WhatsApp/payment providers. They are **not implemented** by this static
conversion. Never send patient details directly from browser code or publish
physio contact information without consent.

This prototype has not been designed or load-tested for 100,000 concurrent
users. Reaching that target requires a production database and backend,
privacy/security review, provider capacity and rate limits, monitoring,
backup/recovery, and realistic load testing. No application can promise
crash-free operation without those steps.
