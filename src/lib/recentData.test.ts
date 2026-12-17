import { expect, it } from 'vitest'
import { asksMemorizedData } from './recent'

it('descarta lacuna com dado decorado do exercício', () => {
  const code = "INSERT INTO vendas (id, cliente, valor) VALUES (\n 11, ____, ____\n);"
  expect(asksMemorizedData(code, 'Quais valores você inseriu?', '3, 12.5 e 4 (seu João)')).toBe(true)
  expect(asksMemorizedData("SELECT * FROM t WHERE id = ____", 'Complete', '42')).toBe(true)
})
it('mantém lacuna de comando e pergunta de resultado', () => {
  expect(asksMemorizedData('SELECT cidade, COUNT(*) FROM c ____ cidade', 'Complete', 'GROUP BY')).toBe(false)
  expect(asksMemorizedData('SELECT 2 + 3', 'O que retorna?', '5')).toBe(false)
})
