import { readFile } from 'node:fs/promises'
import { clip, endPath, PDFString, popGraphicsState, pushGraphicsState, rectangle, rgb, type PDFFont, type PDFImage, type RGB } from 'pdf-lib'
import sharp from 'sharp'
import { admin } from './core.js'
import { portalGuides } from './guides.js'
import { dayDate } from './guide-data.js'
import type { Document } from './pdf.js'

type Row = Record<string, any>
export type QuestGuides = { guides: Row[]; references: (string | undefined)[] }
const W = 595, H = 842, M = 42, CW = W - M * 2
const ivory = rgb(.984, .973, .945), ink = rgb(.09, .17, .23), grey = rgb(.36, .40, .42), white = rgb(1, 1, 1)
const hex = (value: string | undefined, fallback: string): RGB => {
  const v = /^#[0-9a-f]{6}$/i.test(value || '') ? value! : fallback
  return rgb(parseInt(v.slice(1, 3), 16) / 255, parseInt(v.slice(3, 5), 16) / 255, parseInt(v.slice(5, 7), 16) / 255)
}
const currency = (n: unknown) => `INR ${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const date = (v: string | undefined) => v && Number.isFinite(Date.parse(v)) ? new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(v)) : 'Dates to be arranged'

// This renderer shares the portal's published-guide resolver, including company
// overrides and hidden guides. Drafts never enter a customer PDF.
export async function questPdf(d: Document, q: Row, s: Row, suppliedGuides?: QuestGuides) {
  let bundle: QuestGuides = suppliedGuides || { guides: [], references: [] }
  if (!suppliedGuides && q.company_id) {
    try { bundle = await portalGuides(admin, { company_id: q.company_id, snapshot: q }) }
    catch { console.warn('Destination guides unavailable for PDF; retaining the trip itinerary.') }
  }
  const base = new URL('../assets/fonts/', import.meta.url)
  const embed = async (file: string) => d.pdf.embedFont(await readFile(new URL(file, base)), { subset: true })
  const [body, bold, title, italic] = await Promise.all(['InstrumentSans-Regular.ttf', 'InstrumentSans-Bold.ttf', 'BigShoulders-Bold.ttf', 'InstrumentSerif-Italic.ttf'].map(embed))
  d.font = body!; d.bold = bold!
  const blue = hex(s.document_color, '#163B63'), red = hex(s.document_secondary_color, '#D94332')
  const labels = s.document_config?.labels || {}
  const sections: string[] = s.document_config?.sections || ['itinerary', 'accommodation', 'inclusions', 'exclusions', 'price', 'payment', 'terms']
  const days: Row[] = q.itinerary || [], stays: Row[] = q.stays || []
  const brand = String(s.brand_name || 'Your travel agency')
  const destination = String(q.destination || 'Your next journey')
  const guideFor = (i: number) => bundle.guides.find(g => g.id === bundle.references[i])
  const coverPhoto = (g?: Row) => g?.photos?.find((p: Row) => p.id === g.cover_photo_id) || g?.photos?.[0]
  const used = new Map<string, { photo: Row; pages: Set<number> }>()
  const images = new Map<string, PDFImage | null>()
  const hd: Row[] = JSON.parse(await readFile(new URL('../assets/quest-photos/credits.json', import.meta.url), 'utf8').catch(() => '[]'))
  let chapter = '', chapterTitle = '', cursor = 0

  function rect(x: number, top: number, w: number, h: number, color: RGB, opacity = 1) {
    d.page.drawRectangle({ x, y: H - top - h, width: w, height: h, color, opacity })
  }
  function rule(x: number, top: number, w: number, color = red, dash = false) {
    d.page.drawLine({ start: { x, y: H - top }, end: { x: x + w, y: H - top }, thickness: .8, color, ...(dash ? { dashArray: [3, 4] } : {}) })
  }
  function formatted(value: unknown, font: PDFFont) {
    const t = d.text(String(value ?? ''))
    return { value: t.value, font: /[\u0900-\u097F]/.test(t.value) ? d.devanagari : font }
  }
  function lines(value: unknown, width: number, size: number, font = body!): string[] {
    const t = formatted(value, font), result: string[] = []
    for (const paragraph of t.value.split(/\r?\n/)) {
      let line = ''
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${word}` : word
        if (t.font.widthOfTextAtSize(next, size) <= width) { line = next; continue }
        if (line) { result.push(line); line = '' }
        for (const char of Array.from(word)) {
          if (line && t.font.widthOfTextAtSize(line + char, size) > width) { result.push(line); line = '' }
          line += char
        }
      }
      result.push(line)
    }
    return result
  }
  function text(value: unknown, x: number, top: number, size = 10, font = body!, color = ink, width = CW) {
    const t = formatted(value, font), rows = lines(value, width, size, font)
    rows.forEach((line, i) => { if (line) d.page.drawText(line, { x, y: H - top - size - i * size * 1.38, size, font: t.font, color }) })
    return top + rows.length * size * 1.38
  }
  function fit(value: unknown, x: number, top: number, size: number, width: number, maxLines = 2, font = title!, color = blue) {
    while (size > 5 && lines(value, width, size, font).length > maxLines) size -= 1
    return text(value, x, top, size, font, color, width)
  }
  function link(url: unknown, x: number, top: number, width: number, height: number) {
    if (typeof url !== 'string' || !/^https:\/\//i.test(url)) return
    const annotation = d.pdf.context.register(d.pdf.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [x, H - top - height, x + width, H - top], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PDFString.of(url) } }))
    d.page.node.addAnnot(annotation)
  }
  function page(kicker: string, heading: string, dayNumber?: string) {
    chapter = kicker; chapterTitle = heading
    d.newPage(ivory)
    fit(brand, M, 25, 9, 340, 1, bold!, blue)
    text('TRAVEL FIELD JOURNAL', 397, 27, 7, bold!, blue, 156)
    rule(M, 51, CW, blue)
    text(kicker.toUpperCase(), M, 70, 8, bold!, red)
    cursor = fit(heading, M, 88, 43, dayNumber ? CW - 100 : CW, 2) + 20
    if (dayNumber) fit(dayNumber, 473, 81, 57, 80, 1, title!, red)
  }
  function ensure(height: number) { if (cursor + height > 763) page(chapter.replace(/ \/ CONTINUED$/, '') + ' / CONTINUED', chapterTitle) }
  function flow(value: unknown, options: { size?: number; font?: PDFFont; color?: RGB; x?: number; width?: number } = {}) {
    const size = options.size || 10.5, font = options.font || body!, x = options.x ?? M, width = options.width || CW
    for (const line of lines(value, width, size, font)) {
      ensure(size * 1.5)
      text(line, x, cursor, size, font, options.color || ink, width)
      cursor += size * 1.5
    }
    cursor += 10
  }
  function subheading(value: string) { ensure(56); cursor += 10; flow(value.toUpperCase(), { size: 9, font: bold!, color: red }) }
  async function loadPhoto(photo?: Row) {
    if (!photo?.url) return null
    if (images.has(photo.url)) return images.get(photo.url)!
    let embedded: PDFImage | null = null
    try {
      let bytes: Uint8Array
      if (/^\/destination-guides\/[a-z0-9-]+\.webp$/.test(photo.url)) {
        const id = photo.url.split('/').pop()!.replace('.webp', '')
        const original = hd.find(p => p.id === id && p.source_url === photo.source_url)
        if (original) bytes = await readFile(new URL(`../assets/quest-photos/${id}.jpg`, import.meta.url))
        else bytes = await readFile(new URL(`../../web/public/destination-guides/${id}.webp`, import.meta.url))
      } else {
        // Only the signed storage URLs created by portalGuides may be fetched.
        const u = new URL(photo.url), origin = new URL(process.env.SUPABASE_URL || 'https://invalid.local').origin
        if (u.origin !== origin || !u.pathname.startsWith('/storage/v1/object/sign/destination-guide-photos/')) return null
        const response = await fetch(u, { signal: AbortSignal.timeout(7000), redirect: 'error' })
        if (!response.ok) return null
        bytes = new Uint8Array(await response.arrayBuffer())
        if (bytes.length > 12 * 1024 * 1024) return null
      }
      const jpg = await sharp(bytes, { limitInputPixels: 40_000_000 }).rotate().resize({ width: 4096, height: 4096, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 86, mozjpeg: true }).toBuffer()
      embedded = await d.pdf.embedJpg(jpg)
    } catch { /* An unavailable photograph must not prevent a trip document. */ }
    images.set(photo.url, embedded)
    return embedded
  }
  async function picture(photo: Row | undefined, x: number, top: number, width: number, height: number, privatePath?: string) {
    const owned = privatePath ? await d.image(privatePath) : null
    const image = owned || await loadPhoto(photo)
    if (!image) {
      rect(x, top, width, height, blue)
      for (let i = 0; i < 7; i++) rule(x + 20, top + height * .35 + i * 12, Math.max(0, width - 40), ivory, true)
      fit('THE JOURNEY AWAITS', x + 20, top + 20, 24, width - 40, 2, title!, white)
      return
    }
    const scale = Math.max(width / image.width, height / image.height)
    d.page.pushOperators(pushGraphicsState(), rectangle(x, H - top - height, width, height), clip(), endPath())
    d.page.drawImage(image, { x: x + (width - image.width * scale) / 2, y: H - top - height + (height - image.height * scale) / 2, width: image.width * scale, height: image.height * scale })
    d.page.pushOperators(popGraphicsState())
    if (!owned && photo) {
      const previous = used.get(photo.source_url) || { photo, pages: new Set<number>() }
      previous.pages.add(d.pdf.getPageCount()); used.set(photo.source_url, previous)
    }
  }

  // 01 / Cover. Destination and package photo are quote-specific; the agency
  // contributes its logo, colors, cover fallback, contact information and voice.
  rect(0, 0, W, H, ivory)
  fit(brand, M, 28, 13, 365, 2, bold!, blue)
  await d.logo(s, 465, H - 78, 88, 50)
  rule(M, 91, CW, blue)
  fit(labels.cover_kicker || 'A JOURNEY WORTH KEEPING', M, 109, 8, CW, 1, bold!, red)
  const destinationEnd = fit(destination.toUpperCase(), M - 2, 126, 88, CW, 2)
  const storyTop = Math.max(242, destinationEnd + 4)
  fit(labels.cover_story || 'Your next great story.', M, storyTop, 25, CW, 2, italic!, blue)
  const photoTop = Math.max(295, storyTop + 72)
  const firstPhoto = coverPhoto(guideFor(0))
  await picture(firstPhoto, M, photoTop, CW, Math.max(170, 644 - photoTop), q.cover_image_path || days[0]?.image_path || s.document_cover_path)
  rect(366, 604, 187, 40, red)
  text(`${q.days || days.length || 1} DAYS / ${q.nights ?? Math.max(0, (q.days || days.length || 1) - 1)} NIGHTS`, 382, 616, 10, bold!, white, 160)
  fit(labels.document_title || 'THE TRAVEL QUEST', M, 665, 8, CW, 1, bold!, red)
  fit(q.price_lines?.find((p: Row) => p.category === 'package')?.label || `${destination} · a private escape`, M, 684, 22, CW, 1, title!, blue)
  text(`${date(q.arrival_date)}  /  ${Number(q.adults || 0) + Number(q.children || 0)} travellers`, M, 728, 9, body!, ink)
  fit(`Prepared for ${q.client_name || 'our travellers'}`, M, 748, 10, CW, 1, bold!, blue)
  d.pdf.setTitle(`${destination} — Travel quest`); d.pdf.setAuthor(brand); d.pdf.setSubject('Personalised travel itinerary')

  // 02 / Route overview: factual route order, no invented distances or times.
  page('01 / The big picture', 'FOLLOW THE STORY.')
  cursor = text('A new chapter, every day.', M, cursor - 8, 24, italic!, blue) + 24
  const routeStart = cursor
  for (const [i, day] of days.entries()) {
    ensure(75)
    const top = cursor
    d.page.drawCircle({ x: M + 13, y: H - top - 14, size: 13, color: red })
    text(String(day.day || i + 1).padStart(2, '0'), M + 6, top + 6, 9, bold!, white, 30)
    text(day.location || guideFor(i)?.title || `Chapter ${i + 1}`, M + 42, top, 16, bold!, blue, CW - 42)
    cursor = text(day.name || 'Your planned day', M + 42, top + 26, 10, body!, ink, CW - 42) + 14
    rule(M + 42, cursor, CW - 42, blue, true); cursor += 15
  }
  if (!days.length) flow('Your daily route will appear here when the itinerary is added.')
  if (cursor < 570 && routeStart < 250) {
    await picture(coverPhoto(guideFor(Math.min(1, days.length - 1))), M, cursor + 8, CW, 150)
    cursor += 175
  }
  ensure(65); subheading('Your travel party')
  flow(`${q.adults || 0} adults · ${q.children || 0} children${q.rooms ? ` · ${q.rooms} rooms` : ''}\n${date(q.arrival_date)}${q.arrival_date && days.length ? ` — ${date(dayDate(q.arrival_date, days.length - 1))}` : ''}`)

  // 03 / Daily chapters. The itinerary is complete, including continuation
  // pages for long descriptions. Optional discoveries never imply inclusions.
  if (sections.includes('itinerary')) for (const [i, day] of days.entries()) {
    const guide = guideFor(i), photo = coverPhoto(guide)
    page(`02 / Chapter ${String(day.day || i + 1).padStart(2, '0')}  ·  ${date(dayDate(q.arrival_date || '', i))}`, String(day.location || guide?.title || `Day ${day.day || i + 1}`).toUpperCase(), String(day.day || i + 1).padStart(2, '0'))
    cursor = fit(day.name || 'A day to discover', M, cursor - 10, 20, CW, 2, italic!, blue) + 18
    await picture(photo, M, cursor, CW, 200, day.image_path)
    cursor += 208
    if (photo?.caption && !day.image_path) cursor = text(photo.caption, M, cursor, 7, body!, grey, CW) + 14
    subheading(labels.itinerary || 'Your itinerary')
    flow(day.description || 'Your travel team will share the details for this day.')
    const stay = stays.find((r: Row) => Number(r.night) === Number(day.day || i + 1))
    if (stay && sections.includes('accommodation')) { subheading('Tonight’s basecamp'); flow(`${stay.name}${stay.room_type ? ` / ${stay.room_type}` : ''}${stay.location ? ` · ${stay.location}` : ''}`) }
    const route = q.transport?.included && q.transport.days?.[i]
    if (route?.destination || route?.pickup || route?.dropoff) { subheading('On the move'); flow([route.destination, route.pickup && `Pickup: ${route.pickup}`, route.dropoff && `Drop-off: ${route.dropoff}`].filter(Boolean).join(' · ')) }
    const discovery = guide?.attractions?.[i % Math.max(1, guide.attractions.length)]
    if (discovery) {
      ensure(120); rule(M, cursor, CW, red); cursor += 16
      flow('SIDE QUEST / OPTIONAL', { size: 8, font: bold!, color: red })
      flow(discovery.name, { size: 18, font: italic!, color: blue })
      flow(`${discovery.description}\n${discovery.notes}\nOptional unless expressly included in your package. Ask your travel team about access and cost.`, { size: 9, color: grey })
      ensure(18); text('EXPLORE ON MAPS  >', M, cursor, 8, bold!, blue)
      link(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(discovery.map_query || discovery.name)}`, M, cursor, 170, 18); cursor += 28
    }
  }

  // 04 / Published food and nearby recommendations, curated from the portal.
  const guides = bundle.guides.filter(g => bundle.references.includes(g.id))
  if (guides.some(g => g.food?.length || g.nearby?.length)) {
    page('03 / Off the itinerary', 'LITTLE DISCOVERIES.')
    flow('Ideas from your destination guide. These are optional and are not included unless expressly listed in your package.', { size: 10, color: grey })
    const seenDiscoveries = new Set<string>()
    for (const guide of guides) {
      const food = guide.food?.find((p: Row) => !seenDiscoveries.has(p.name))
      const picks = [{ pick: food, category: 'TASTE' }, { pick: guide.nearby?.[0], category: 'NEARBY' }].filter(row => row.pick && !seenDiscoveries.has(row.pick.name))
      for (const { pick, category } of picks) {
        seenDiscoveries.add(pick.name)
        ensure(215)
        const top = cursor, p = guide.photos?.find((photo: Row) => photo.id === pick.photo_ids?.[0])
        await picture(p, M, top, 165, 128)
        text(`${guide.title.toUpperCase()} / ${category}`, 225, top, 7.5, bold!, red, 328)
        let y = fit(pick.name, 225, top + 20, 24, 328, 2, italic!, blue) + 8
        // The introduction gets the full width below the image if unusually long.
        const summary = lines(pick.description, 328, 9.5)
        if (summary.length <= 5) y = text(pick.description, 225, y, 9.5, body!, ink, 328)
        cursor = Math.max(top + 142, y + 10)
        if (summary.length > 5) flow(pick.description, { size: 9.5 })
        if (pick.notes) flow(pick.notes, { size: 9, color: grey })
        ensure(25); text('OPEN MAP  >', M, cursor, 8, bold!, blue)
        link(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(pick.map_query || pick.name)}`, M, cursor, 125, 18)
        cursor += 26; rule(M, cursor, CW, blue); cursor += 18
      }
    }
  }

  // 05 / Practical pages use the quote's customer-facing fields only.
  page('04 / The practical chapter', 'REST. ROAM. REPEAT.')
  if (sections.includes('accommodation')) {
    subheading(labels.accommodation || 'Your basecamps')
    if (!stays.length) flow('Accommodation details will be shared by your travel team.')
    for (const stay of stays) {
      ensure(65)
      flow(`NIGHT ${String(stay.night || 1).padStart(2, '0')}  /  ${stay.name || 'Stay to be arranged'}`, { font: bold!, color: blue })
      if (stay.room_type || stay.location) flow([stay.room_type, stay.location].filter(Boolean).join(' · '), { size: 9.5, color: grey })
    }
  }
  subheading('Getting there & around')
  flow([q.pickup && `Pickup: ${q.pickup}`, q.dropoff && `Drop-off: ${q.dropoff}`, q.flights && `Flight details: ${q.flights}`, q.transport?.included && `Transport: ${q.transport.vehicle_type || 'As listed in your itinerary'}`, q.transport?.included && q.transport.driver_name && `Driver: ${q.transport.driver_name}${q.transport.driver_phone ? ` · ${q.transport.driver_phone}` : ''}`, q.transport?.included && q.transport.vehicle_number && `Vehicle: ${q.transport.vehicle_number}`].filter(Boolean).join('\n') || 'Please confirm arrival and departure arrangements with your travel team.')
  subheading('Your travel companion')
  flow('Keep the customer portal link supplied by your agency handy for your trip details, travel documents and payment updates. This PDF is a snapshot; contact the agency for later changes.', { size: 10, color: grey })
  subheading('Your travel team')
  flow([brand, s.phone, s.email, s.website, s.address].filter(Boolean).join('\n'))
  if (s.website) { const url = /^https:\/\//i.test(s.website) ? s.website : `https://${s.website}`; link(url, M, cursor - 30, CW, 20) }

  page('05 / Before you set off', 'THE FINER DETAILS.')
  for (const section of sections) {
    if (section === 'inclusions' && q.inclusions) { subheading(labels.inclusions || 'Included in your package'); flow(q.inclusions) }
    if (section === 'exclusions' && q.exclusions) { subheading(labels.exclusions || 'Not included'); flow(q.exclusions) }
    if (section === 'price') {
      subheading(labels.price || 'Your trip investment')
      const priceRows = q.price_lines?.length ? q.price_lines.map((r: Row) => [`${r.label}${Number(r.quantity) !== 1 ? ` × ${r.quantity}` : ''}`, currency(r.amount ?? Number(r.quantity) * Number(r.unit_amount))]) : [['Package cost', currency(q.base_amount)], ['Child cost', currency(q.child_amount)]]
      priceRows.push(['Discount', `− ${currency(q.discount_amount)}`], [`GST (${q.gst_percent || 0}%)`, currency(q.gst_amount)])
      for (const [label, amount] of priceRows) {
        const height = Math.max(24, lines(label, 330, 10).length * 14 + 10); ensure(height)
        text(label, M, cursor, 10, body!, ink, 330); text(amount, 389, cursor, 10, bold!, blue, 164); cursor += height
      }
      ensure(65); rect(M, cursor, CW, 50, blue)
      text('TOTAL PACKAGE', M + 16, cursor + 18, 9, bold!, white, 180)
      fit(currency(q.total_amount), 285, cursor + 12, 22, 250, 1, bold!, white); cursor += 70
      flow('This itinerary is not a payment receipt. Refer to the customer portal or your agency for the current balance.', { size: 9, color: grey })
    }
    if (section === 'payment' && s.bank_details) { subheading(labels.payment || 'Payment details'); flow(s.bank_details) }
    if (section === 'terms') {
      if (s.terms) { subheading(labels.terms || 'Terms & policies'); flow(s.terms, { size: 9.5 }) }
      if (s.cancellation_policy) { subheading('Cancellation'); flow(s.cancellation_policy, { size: 9.5 }) }
    }
  }
  if (cursor < 300) { cursor += 40; flow('Bring a little curiosity.', { size: 34, font: italic!, color: blue }); flow('The best moments often happen between the plans.', { color: grey }) }

  // Sources travel with the PDF. Clickable credits avoid tiny, unreadable URLs.
  page('06 / Colophon', 'A PLACE. A PERSPECTIVE.')
  flow('Photographs introduce the destination; they do not guarantee a specific view, season, room or included activity. Independently licensed images retain the licences linked below.', { size: 9, color: grey })
  if (!used.size) flow('Photographs supplied by your travel agency, where available. Contact the agency for image credits.', { size: 9 })
  for (const { photo, pages } of used.values()) {
    const caption = `${photo.caption} — ${photo.credit}`
    ensure(lines(caption, CW, 9).length * 14 + 45)
    flow(caption, { size: 9, font: bold!, color: blue })
    const credit = `${photo.license}  /  pages ${[...pages].join(', ')}  /  cropped and resized`
    text(credit, M, cursor, 8, body!, grey); cursor += 17
    text('ORIGINAL PHOTOGRAPH', M, cursor, 7, bold!, red); link(photo.source_url, M, cursor, 135, 14)
    text('LICENCE', 205, cursor, 7, bold!, red); link(photo.license_url, 205, cursor, 90, 14); cursor += 28
  }
  if (used.size) flow('Any additional package or agency photographs are supplied by the travel agency.', { size: 8, color: grey })
  if (guides.length) {
    subheading('Destination reading')
    const seen = new Set<string>()
    for (const g of guides) for (const source of g.sources || []) {
      if (seen.has(source.url)) continue; seen.add(source.url)
      const height = lines(source.title, CW, 8).length * 12 + 8; ensure(height)
      text(source.title, M, cursor, 8, body!, blue); link(source.url, M, cursor, CW, height); cursor += height
    }
  }
  // Five substantive core pages remain even for a one-day, text-only package.
}
