// Layout whitespace is handled by the PDF renderer, not by font glyphs.
export function pdfText(value: string, characters: Set<number>): string {
  const fallbacks: Record<string, string> = { '→': '>', '←': '<', '↔': '<>' }
  return Array.from(value.replace(/\r\n?/g, '\n').replace(/\t/g, ' '))
    .map(char => char === '\n' || characters.has(char.codePointAt(0)!) ? char : fallbacks[char] || '?')
    .join('')
}
