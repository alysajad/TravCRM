# Travel quest itinerary

Open **kashmir-travel-quest.pdf** for the complete, 15-page example. The agency, travellers, prices and hotels in this sample are fictional. Destination photographs and guide sources are real and credited inside the PDF.

## Use in TravCRM

1. Apply `supabase/migrations/0013_quest_itinerary_template.sql` in the Supabase SQL editor. It adds `quest` to the permitted document styles without changing an agency’s current selection.
2. Run/deploy the updated API and web app. Under **Company & documents → Document style**, select **Travel quest**.
3. Set your agency name, logo, primary and secondary colors, cover collection label, cover storyline, contact information and policies. Save settings before downloading the preview.
4. In a quotation, select a package and optionally upload **Package cover / day photo** on the first day. This photo takes priority over the agency cover; the destination guide supplies the fallback. Other days may have their own photos.
5. Download the quotation PDF using the existing download action. The package title comes from the package price line; destination, dates, guests, itinerary, stays, transfers and prices come from the quotation.

The renderer produces at least five core pages. Additional days and long text add pages automatically. The sample has a cover, route overview, six day chapters, three discovery pages, stays and transfers, package details, and two credit/source pages. Daily chapters use numbered stops and optional side quests with clickable map links.

Destination content comes from the same **published** guides as the Customer portal. Company overrides and hidden guides are respected. Guide photos, food and nearby places are optional recommendations, not promised inclusions. The PDF is a quotation snapshot; current payment balances, uploads and voucher availability remain in the portal.

## Regenerate the sample

```sh
node --env-file=apps/api/.env --import tsx scripts/preview-quest-pdf.mts
```

The generator uses the production PDF renderer with an illustrative package and bundled guide content. It does not modify customer data or publish anything.

## Design and photography

The Fieldwork design pairs Big Shoulders Bold, Instrument Sans and Instrument Serif Italic, with ivory paper, deep blue ink and vermilion accents. Fonts and their licences are in `apps/api/assets/fonts`. The accompanying `design-philosophy.md` records the canvas-design direction.

The visual direction takes its brief from the supplied [blue/red Canva planner](https://www.canva.com/templates/EAHHMGvnpcg-blue-and-red-modern-travel-itinerary-planner/), [red/white Bangkok planner](https://www.canva.com/templates/EAHUe4I5jhw-red-and-white-modern-travel-bangkok-itinerary-planner/) and [Envato travel itinerary search](https://app.envato.com/search/graphic-templates/49c7a271-7aa3-45bf-b6cc-73e3e5821717?itemType=graphic-templates&term=travel+itinerary). Their restricted previews prevented exact font/layout inspection; this is an original design, not a reproduction of those templates.

`apps/api/assets/quest-photos/credits.json` records the source, photographer, licence, original dimensions and packaged dimensions for each higher-resolution photograph. Native 3840-pixel photographs are used where available; smaller originals retain their native resolution. New agency uploads preserve up to 4096 pixels without upscaling. JPEG compression keeps the downloadable PDF practical while preserving those pixel dimensions. Image and licence links travel with the PDF.

## Verification

- TypeScript checks and API/web production builds.
- API tests for the template dispatch, five-page minimum, long-content pagination, optional-content labelling, private-field omission, section visibility, text bounds and clickable references.
- Desktop (1440px) and mobile (390px) checks of template selection, branding controls and saved settings payloads.
- Rendered-page inspection of the sample PDF.

Apply the database migration before selecting Travel quest in production. Pushing the application code does not apply this migration automatically.
