# TravCRM product website

A standalone, single-page B2B SaaS marketing site selling TravCRM software to travel agencies and tour operators. TravCRM provides CRM software and support; it does not sell holidays or operate tours. Built with Next.js App Router, TypeScript, CSS, and GSAP. This folder has its own dependencies and deployment; it does not change the CRM applications, database, or root workspace commands.

## Run locally

Use Node.js 22.x. From this folder:

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open **http://localhost:3001**. Without provider credentials, the site shows an explicit unavailable state for online demo requests and offers the working phone/email links. All product previews use fictional sample records.

Production preview:

```sh
npm run build
npm start
```

## Content and design

- `lib/content.ts`: navigation, public contact information, hero copy, features, workflow stages, example stories, team placeholders, and FAQ.
- `app/page.tsx`: section composition; `app/globals.css`: responsive styles and design tokens.
- `components/ProductPreview.tsx`: illustrative enquiry, booking, and traveller portal screens, based on the existing CRM capabilities. These are visual previews, not a live CRM connection.
- `components/Motion.tsx`: desktop scroll sequence and viewport reveals. Below 1024 px wide or 700 px tall, and with reduced motion, all workflow panels appear in normal document order.
- `components/Terrain.tsx`: vivid blue, broken horizontal canvas strokes anchored to the product preview. The pattern responds to fine-pointer movement and settles at rest; it stays static for reduced motion and touch input and pauses offscreen.
- `components/WorkflowVisual.tsx`: dark sales, booking, and customer-portal illustrations on a monochrome SVG halftone background. Pointer movement adds a soft highlight and small artwork displacement. SVG strokes are merged and use a repeating tile to keep the texture lightweight.
- `components/ContactBackdrop.tsx`: subtle blue halftone ring behind the dark demo and FAQ block, with a pause control, offscreen suspension, and reduced-motion support. Navigation switches to charcoal over this block and stays dark through the inset white footer; the form and verification widget use the same dark palette.
- `components/StoriesCarousel.tsx` and `StorySculpture.tsx`: spacious three-story carousel with keyboard controls, a slide counter, and a procedural blue halftone ribbon. Artwork pauses offscreen, in hidden tabs, on request, or for reduced motion; an SVG fallback remains without JavaScript. Content stays explicitly illustrative until approved client testimonials are supplied.
- `components/SolutionCards.tsx`: three outlined cards with angled top edges, neutral text, and blue halftone diamond, lightning, and open-lock illustrations. Procedural objects rotate in view, respond to pointer movement, and rotate on click/tap or Enter. A shared pause control, reduced-motion handling, hidden-tab suspension, and static SVG fallbacks keep the section accessible. Arrows link to the corresponding workflow stages.
- `components/FeatureCards.tsx`: three large product cards with looping UI illustrations for sales, team assignments, and customer handover. These use CSS animation instead of GIF downloads. Each preview pauses offscreen, all pause in a hidden tab, and the shared pause/play control lets visitors stop them. Reduced motion renders static previews. The illustrations use fictional records and do not claim live collaboration or AI features.

Design reference: [Twenty](https://twenty.com/), inspected at desktop and phone sizes. The revised hero uses a centered 1040 px product window, denser sample tables, a blue horizontal halftone terrain, and a lower-right customer-portal overlay. Desktop navigation and buttons use 13 px utility text; most marketing body copy uses 18 px. Hover lifts and scroll-linked movements respect reduced-motion preferences. TravCRM content, sample screens, icons, route illustrations, and terrain drawings are authored for this project. Customer examples are explicitly illustrative, and the team profiles are placeholders. Replace those with approved content before presenting them as actual clients or team members. Do not add unsupported results, client logos, or roadmap features as shipped capabilities.

The desktop dashboard uses its original full-size layout and all twelve sample rows, with the larger customer-portal overlay. Its height is no longer compressed to fit the first viewport; the pointer-reactive blue background is retained.

The workflow section uses a split layout with a numbered progress rail, a notched grey illustration panel, and three scroll-driven stages. Copy and artwork move during transitions while the background stays in place. Stage links support keyboard navigation. On mobile, short viewports, and reduced-motion settings, the stages read vertically; reduced motion also disables the hover highlight and displacement.

On desktop, individual sales modules arrive first; booking chips then descend from above into their matching rows, briefly highlight the workspace, and reveal each status. Customer-portal tiles arrive in sequence in the last stage. All item movements share one scrubbed timeline, reverse with upward scrolling, and reset to complete static content when motion is reduced or the viewport becomes small. Browser checks cover the descent, progressive row reveals, reverse scrolling, and reduced-motion cleanup.

## Demo request delivery

The form posts JSON to `POST /api/demo-requests`. Required fields: `name`, `email`, `company`, and `consent: true`. Optional fields: `phone`, `teamSize`, and `message`. The client also includes a Turnstile `token`, UUID `requestId`, and the empty `website` honeypot.

The handler validates size, content type, origin, contact fields, consent, and the server-side Turnstile result (including hostname and `demo` action). It emails the configured inbox through Resend with the visitor as Reply-To. It stores no CRM or database record and reserves no calendar slot. Delivery uses a stable provider idempotency key for identical retries within Resend’s retention window. Success means provider acceptance, not confirmed inbox delivery.

Responses contain `{ "message": "..." }`: `202` accepted, `400` invalid form, `403` invalid origin/challenge, `413` oversized body, `502` provider failure, and `503` missing configuration. Failure preserves entered values; retry renews the challenge. No secrets, submitted contact details, or challenge tokens are logged by application code.

Configure before building:

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Exact origin of this deployment; local testing uses `http://localhost:3001`. Also controls canonical metadata and origin validation. |
| `NEXT_PUBLIC_CRM_URL` | Existing CRM login; defaults to `https://travcrm-ten.vercel.app`. |
| `RESEND_API_KEY` | Server-only key with email sending access. |
| `DEMO_FROM_EMAIL` | Sender on a domain verified in Resend, e.g. `TravCRM Website <demo@travcrm.com>`. |
| `DEMO_TO_EMAIL` | `contact@travcrm.com`. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Public widget key for the deployment hostname. |
| `TURNSTILE_SECRET_KEY` | Matching server-only verification key. |
| `SITE_INDEXABLE` | Defaults to `false`. Set `true` only for the intended public production site. Vercel previews remain unindexed. |

Register the exact hostname with Turnstile. Set a preview deployment’s own URL and permitted hostname if testing delivery there. Never expose server secrets through `NEXT_PUBLIC_` variables. The marketing page is prerendered, so changing delivery availability, public settings, or indexing requires a rebuild. The endpoint checks configuration at request time as well.

Provider setup: [Resend with Next.js](https://resend.com/docs/send-with-nextjs), [Turnstile validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).

## Separate Vercel deployment

1. Create a **new** Vercel project from this repository, with Root Directory **`website`**, Framework **Next.js**, Node **22.x**, install command `npm ci`, and build command `npm run build`.
   The versioned `website/vercel.json` sets the website framework and build commands and uses the default Next.js output directory. The repository-root `vercel.json` belongs to the Vite CRM and must remain separate. In the website project's Build and Deployment settings, remove any old `@travcrm/web` build command or `apps/web/dist` output override; also leave Include files outside the root directory disabled because this site is self-contained. Root Directory is a dashboard setting and must still be `website`.
2. Add the environment values above for each applicable environment. Keep preview indexing disabled and use provider credentials appropriate to that environment.
3. Deploy to a preview URL. Review mobile layouts, example labels, contact links, privacy copy, and branding.
4. After configuring the verified sender and Turnstile, submit an intentional test request from the actual deployment and confirm receipt at the sales inbox. Inspect Resend delivery status; browser/unit tests mock delivery and do not send mail.
5. Connect the intended production domain and rebuild with its exact `NEXT_PUBLIC_SITE_URL`. Set `SITE_INDEXABLE=true` only when ready for search engines.

Do not use a static export: the demo endpoint requires the Node runtime. No database migration or changes to the existing CRM’s Vercel/Render projects are required. No hosting project or production deployment is created by this local implementation.

If a deployment reports `No workspaces found: --workspace=@travcrm/web`, it is using the CRM build command. Check the website project's Root Directory and Framework settings above, then deploy the latest `main` commit containing `website/vercel.json`. Retrying an older commit will not include the fix. Successful website logs should run `npm run build` followed by `next build`.

## Verification

```sh
npm run check
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:browser
```

Browser tests start their own dev server on port 3002 with **fake test credentials**. Stop any existing `next dev` process in this folder first because Next.js uses one development lock. Provider requests are mocked: tests do not send real email or use real Turnstile challenges. To use an already installed Chromium, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. For visual/interaction checks against an existing server, set `PLAYWRIGHT_BASE_URL`; this skips starting a server. Exclude the configured-form test with `--grep-invert 'demo failure'` if that server has no demo credentials.

Tests cover viewport widths 360–1920 px, mobile menu/focus behaviour, keyboard tabs, story carousel navigation, artwork pause and visibility, FAQ expansion, scroll stages, resize cleanup, reduced motion, JavaScript-disabled content, and failure/retry/success form states in Chromium, Firefox, and WebKit. API tests cover validation, request origin, size limits, bot rejection, email content, retries, and provider failures.

For a production performance check, start the production server and run Lighthouse against `http://localhost:3001` with the default mobile simulation. Targets: performance 90+, LCP under 2.5 s, CLS under 0.1. Deployment infrastructure and third-party configuration can change results; repeat after connecting delivery and the public domain. INP requires representative interaction/field measurement and is not inferred from a Lighthouse navigation score.

After the B2B positioning and hero revision on 3 December 2026, TypeScript and the production build passed, along with all **15 visual/interaction checks** across Chromium, Firefox, and WebKit. The revised mobile Lighthouse production run scored **96 performance and 100 accessibility**, with **0.9 s LCP, 0 CLS, and 230 ms total blocking time**. These checks used the unconfigured contact fallback. The earlier full suite also covered API and mocked delivery behaviour; real provider delivery remains to be verified after adding credentials.

The subsequent viewport-fit and pointer-reactive background revision passed the production build and **18 visual/interaction checks** across all three browsers. After compacting the booking preview, the expanded dashboard-fit regression passed again in all three engines, including internal footer clearance, pointer response, and reduced motion. The Lighthouse figures above describe the earlier revision; they were not remeasured for this follow-up.

## Assets

Fonts are locally served through `next/font/local` using installed Fontsource files. Their SIL Open Font License notices are in `public/licenses/`. No external image CDN, stock-person portraits, competitor assets, tracking scripts, or customer data are needed to render the page. Turnstile loads only when a configured demo form approaches the viewport.
