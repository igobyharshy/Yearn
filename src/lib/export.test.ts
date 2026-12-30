import { expect, it } from 'vitest'
import { buildExport } from './export'

it('keeps words as words, never as markup', () => {
  const page = buildExport('<b>Ann</b>', [{ title: 'Answers', entries: [{ title: 'Why?', text: '<script>alert(1)</script>\n"quoted"', lines: [['Need', null], ['Part', 'a & b']] }] }, { title: 'Dates', entries: [] }])
  expect(page).not.toContain('<script>')
  expect(page).not.toContain('<b>Ann')
  expect(page).toContain('&#60;script&#62;alert(1)')
  expect(page).toContain('a &#38; b')
  expect(page).not.toContain('Need')
  expect(page).not.toContain('Dates')
})
