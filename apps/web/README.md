# CRM web app

The internal CRM, owner console and authentication screens share the marketing website's visual language. The website remains independently deployable from `website/`.

## Theme

`src/styles.css` owns the CRM layout, component styles and color/type tokens. Host Grotesk (registered as `TravCRM Brand`), Aleo and Azeret Mono are bundled locally. Font licenses are beside the assets.

Internal styles are scoped to `.crm-theme` and exclude `.public-theme` descendants. Public enquiry forms and customer trip pages, including embedded previews, retain their agency branding through `public-theme.css` and `portal.css`. PDF rendering is independent of these styles.

Use the shared color tokens for new controls and preserve semantic success, warning and error colors. Allow long content to wrap; keep wide tables within their scroll containers. Login artwork respects reduced motion and supports pausing. Shared dialog keyboard handling lives in `components/useDialogAccessibility.ts`.

## Validation

From the repository root:

```sh
npm run build --workspace @travcrm/web
npx playwright install chromium firefox webkit
npm run test:browser --workspace @travcrm/web
```

Browser tests start an isolated Vite server on port 5179. They use mocked authentication and API data; no production records are read or written. Coverage includes staff/owner routes, responsive layouts, long names and large amounts, text contrast, dialog keyboard behavior, representative quotation/payment controls, permissions, errors and public-screen branding. These checks do not replace live backend integration tests.

For a preinstalled Chromium binary, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. Screenshots and failure traces are written to the ignored `test-results/` directory.
