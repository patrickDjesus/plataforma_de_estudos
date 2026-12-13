import { describe, expect, it } from 'vitest'
import { numbersLine } from './capiTalk'

describe('Mendi fala dos números', () => {
  it('ontem e semana', () => {
    expect(numbersLine({ yMin: 80, yQ: 34, yAcc: 71, weekMin: 300, lastWeekMin: 200 })).toBe(' Ontem: 1h20 de estudo e 34 questões (71% de acerto). A semana está 50% acima da passada.')
    expect(numbersLine({ yMin: 0, yQ: 0, yAcc: null, weekMin: 50, lastWeekMin: 100 })).toBe(' A semana está 50% abaixo da passada até aqui.')
    expect(numbersLine({ yMin: 2, yQ: 0, yAcc: null, weekMin: 0, lastWeekMin: 0 })).toBe('')
  })
})
