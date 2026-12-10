import test from 'node:test'
import assert from 'node:assert/strict'
import { PDFDocument } from 'pdf-lib'

process.env.SUPABASE_URL ||= 'https://example.supabase.co'
process.env.SUPABASE_ANON_KEY ||= 'test-publishable-key'
process.env.SUPABASE_SECRET_KEY ||= 'test-secret-key'
const { Document, quotePdf } = await import('./pdf.js')
const { questPdf } = await import('./quest-pdf.js')
const quote = { destination: 'Kashmir', client_name: 'Sample traveller', adults: 2, days: 1, nights: 0, arrival_date: '2027-05-10', itinerary: [{ day: 1, location: 'Srinagar', name: 'Arrival', description: 'Meet your driver at the airport.' }], stays: [], total_amount: 105, gst_amount: 5, gst_percent: 5, base_amount: 100 }

test('Travel quest is reachable through quotePdf and always has at least five pages', async () => {
  const bytes = await quotePdf(quote, { document_template: 'quest' }, 'Sample agency')
  const pdf = await PDFDocument.load(bytes)
  assert.equal(pdf.getPageCount(), 6)
  assert.equal(pdf.getAuthor(), 'Sample agency')
})

test('long itinerary text paginates intact; optional guide content and source links stay bounded', async () => {
  const doc = new Document()
  const rendered: string[] = []
  const newPage = doc.newPage.bind(doc)
  doc.newPage = (...args) => {
    newPage(...args)
    const draw = doc.page.drawText.bind(doc.page)
    doc.page.drawText = (value, options = {}) => {
      assert.ok((options.y || 0) >= 55, `Text below content area: ${value}`)
      assert.ok((options.y || 0) <= 815, `Text above content area: ${value}`)
      const width = options.font?.widthOfTextAtSize(value, options.size || 10) || 0
      assert.ok((options.x || 0) + width <= 556, `Text outside right margin: ${value}`)
      rendered.push(value)
      draw(value, options)
    }
  }
  await doc.init({})
  const description = Array.from({ length: 95 }, (_, i) => `Stop ${i + 1}: Take time to enjoy the journey and meet your travel representative.`).join('\n') + '\nFINAL ITINERARY SENTINEL'
  await questPdf(doc, { ...quote, client_name: 'राहुल', itinerary: [{ ...quote.itinerary[0], description }], internal_cost: 'DO NOT DISCLOSE' }, { brand_name: 'Your agency', document_config: { sections: ['itinerary'], labels: {} } }, {
    references: ['srinagar'], guides: [{ id: 'srinagar', title: 'Srinagar', photos: [], attractions: [{ name: 'Local garden', description: 'An optional garden visit.', notes: 'Ask your agency about tickets.', map_query: 'Srinagar garden' }], sources: [{ title: 'Official source', url: 'https://srinagar.nic.in/' }] }],
  })
  assert.ok(doc.pdf.getPageCount() > 6)
  const content = rendered.join('\n')
  assert.match(content, /FINAL ITINERARY SENTINEL/)
  assert.match(content, /SIDE QUEST \/ OPTIONAL/)
  assert.match(content, /Optional unless expressly included/)
  assert.doesNotMatch(content, /DO NOT DISCLOSE|TOTAL PACKAGE|INR 105/)
  assert.ok(doc.pdf.getPages().some(page => page.node.Annots()?.size()))
})
