import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { Document } from '../apps/api/src/pdf.js'
import { questPdf, type QuestGuides } from '../apps/api/src/quest-pdf.js'

// Fictional traveller and package; real, credited destination photography.
const guides = JSON.parse(await readFile(new URL('../catalog/destination-guides.json', import.meta.url), 'utf8')).map((g: any) => ({ ...g, id: g.title, photos: g.photos.map((p: any) => ({ ...p, url: p.path })) }))
// The sample uses brighter cover selections from the same published photo library.
guides.find((g: any) => g.title === 'Gulmarg').cover_photo_id = 'gulmarg-gondola'
guides.find((g: any) => g.title === 'Pahalgam').cover_photo_id = 'lidder-river'
export const sample = {
  client_name: 'Aarav & Meera', destination: 'Kashmir', days: 6, nights: 5, adults: 2, children: 0, rooms: 1,
  arrival_date: '2027-05-10', pickup: 'Srinagar Airport', dropoff: 'Srinagar Airport',
  itinerary: [
    { day: 1, location: 'Srinagar', name: 'A softer landing.', description: 'Meet your representative at Srinagar Airport and transfer to your hotel.\nCheck in, settle into your room and leave the afternoon open to unwind.\nYour journey begins at an easy pace, with time to enjoy the lakefront.' },
    { day: 2, location: 'Sonamarg', name: 'Follow the river into the mountains.', description: 'After breakfast, travel towards Sonamarg along the Sind River valley.\nTake in the mountain scenery and enjoy free time around the meadows.\nReturn to your Srinagar hotel after the excursion.' },
    { day: 3, location: 'Gulmarg', name: 'Trade the city for mountain air.', description: 'Leave Srinagar after breakfast and travel to Gulmarg.\nCheck in and spend the afternoon exploring the meadow paths at your own pace.\nGondola tickets and any mountain activities are separate unless expressly included.' },
    { day: 4, location: 'Pahalgam', name: 'The valley opens up.', description: 'Check out after breakfast and continue towards Pahalgam.\nArrive, check into your hotel and enjoy a relaxed evening beside the Lidder valley.\nYour driver will confirm the following day’s local arrangements.' },
    { day: 5, location: 'Pahalgam', name: 'Make room for a little wonder.', description: 'Enjoy breakfast and an unhurried day in Pahalgam.\nSpend time around town or speak to your travel team about a local excursion.\nOptional valley visits and locally arranged taxis are payable separately.' },
    { day: 6, location: 'Srinagar', name: 'One last look. A thousand memories.', description: 'Check out after breakfast and return to Srinagar Airport.\nYour pickup time will be coordinated around your flight and current road conditions.\nTake your photographs, field notes and favourite stories home with you.' },
  ],
  stays: [
    { night: 1, name: 'Srinagar boutique stay', room_type: 'Deluxe double', location: 'Srinagar' },
    { night: 2, name: 'Srinagar boutique stay', room_type: 'Deluxe double', location: 'Srinagar' },
    { night: 3, name: 'Gulmarg mountain stay', room_type: 'Mountain-view double', location: 'Gulmarg' },
    { night: 4, name: 'Pahalgam valley stay', room_type: 'Deluxe double', location: 'Pahalgam' },
    { night: 5, name: 'Pahalgam valley stay', room_type: 'Deluxe double', location: 'Pahalgam' },
  ],
  transport: { included: true, vehicle_type: 'Private SUV', days: [] },
  inclusions: 'Five nights in the stays listed, subject to the final booking confirmation.\nDaily breakfast for two guests.\nPrivate SUV for the route and airport transfers shown.\nAgency assistance throughout the trip.',
  exclusions: 'Flights, lunches and dinners.\nGondola tickets, entry fees, guides, pony rides and optional excursions.\nLocal union taxis where required, personal expenses and travel insurance.',
  price_lines: [{ category: 'package', label: 'The Kashmir Valley Escape', quantity: 1, unit_amount: 78000, amount: 78000 }],
  base_amount: 78000, child_amount: 0, discount_amount: 3000, gst_percent: 5, gst_amount: 3750, total_amount: 78750,
}
export const settings = {
  brand_name: 'NORTHBOUND TRAVEL', document_template: 'quest', document_color: '#163B63', document_secondary_color: '#D94332',
  email: 'hello@example.com', website: 'https://example.com', company_footer: 'NORTHBOUND TRAVEL / ILLUSTRATIVE PACKAGE',
  document_config: { sections: ['itinerary', 'accommodation', 'inclusions', 'exclusions', 'price', 'payment', 'terms'], labels: { cover_kicker: 'THE VALLEY COLLECTION / VOL. 01', cover_story: 'Some places stay with you.' } },
  terms: 'This is an illustrative design preview, not a bookable offer. Property names, prices and services are examples. In a live itinerary these fields come from the selected quotation and agency settings.\nActual arrangements are subject to the agency’s written confirmation. Keep your identity documents and confirmed vouchers accessible during travel.',
  cancellation_policy: 'The agency’s cancellation policy for your confirmed package will appear here. Please review it before paying a deposit.',
}
const bundle: QuestGuides = { guides, references: sample.itinerary.map(d => d.location) }
const doc = new Document(); await doc.init(settings)
await questPdf(doc, sample, settings, bundle)
const output = new URL('../design/quest-itinerary/', import.meta.url)
await mkdir(output, { recursive: true })
const bytes = await doc.bytes(settings)
await writeFile(new URL('kashmir-travel-quest.pdf', output), bytes)
console.log(`Travel quest: ${doc.pdf.getPageCount()} pages, ${(bytes.length / 1024 / 1024).toFixed(1)} MB`)
