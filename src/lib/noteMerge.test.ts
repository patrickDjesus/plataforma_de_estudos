import { expect, it } from 'vitest'
import { splitMerged } from './noteCheck'
it('Melhorar texto: separa o aviso do que juntou', () => {
  expect(splitMerged('<!--juntei: Banana; Maçã--><h2>Banana</h2>')).toEqual({ html: '<h2>Banana</h2>', merged: ['Banana', 'Maçã'] })
  expect(splitMerged('<p>x</p>').merged).toEqual([])
})
