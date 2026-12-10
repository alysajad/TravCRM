import test from 'node:test'
import assert from 'node:assert/strict'
import { pdfText } from './pdf-text.js'

const ascii = new Set(Array.from({ length: 95 }, (_, i) => i + 32))

test('PDF text keeps itinerary line breaks even when the font has no whitespace glyphs', () => {
  assert.equal(pdfText('Arrive\r\nCheck in\nRest\tand explore', ascii), 'Arrive\nCheck in\nRest and explore')
})

test('PDF text uses readable route separators only when arrows are unsupported', () => {
  assert.equal(pdfText('Srinagar → Sonamarg → Gulmarg → Pahalgam', ascii), 'Srinagar > Sonamarg > Gulmarg > Pahalgam')
  assert.equal(pdfText('Srinagar → Gulmarg', new Set([...ascii, 0x2192])), 'Srinagar → Gulmarg')
})
