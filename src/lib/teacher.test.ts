import { describe, expect, it } from 'vitest'
import { checkTask, parseTurn, splitSegs, teacherPrompt, updateNote, voiceParts } from './teacher'
import { englishDone } from './english'

describe('aula com a Mendi', () => {
  it('separa o inglês entre « » para destacar e ler no idioma certo', () => {
    expect(splitSegs('Diga «I would like a coffee» no balcão.')).toEqual([
      { en: false, text: 'Diga ' },
      { en: true, text: 'I would like a coffee' },
      { en: false, text: ' no balcão.' },
    ])
    expect(voiceParts('Diga «Hi!» agora').map((p) => p.lang)).toEqual(['pt', 'en', 'pt'])
  })
  it('confere os desafios aqui mesmo', () => {
    const rep = { tipo: 'repetir' as const, pedido: '', en: "I'd like a coffee, please", aceitas: [] }
    expect(checkTask(rep, "I'd like a coffee please")).toBe('ok')
    expect(checkTask(rep, 'I want coffee')).toBe('errou')
    const comp = { tipo: 'completar' as const, pedido: '', lacuna: 'I ___ like a coffee', en: "'d", aceitas: ['would'] }
    expect(checkTask(comp, 'would')).toBe('ok')
    expect(checkTask(comp, 'I would like a coffee')).toBe('ok')
    const esc = { tipo: 'escolher' as const, pedido: '', opcoes: ['I have 20 years', "I'm 20"], en: "I'm 20", aceitas: [] }
    expect(checkTask(esc, "I'm 20")).toBe('ok')
    expect(checkTask(esc, 'I have 20 years')).toBe('errou')
    expect(checkTask({ tipo: 'responder', pedido: '', en: '', aceitas: [] }, 'I went to the beach')).toBe('duvida')
  })
  it('lê a resposta da IA e descarta desafio quebrado', () => {
    const t = parseTurn({ fala: 'Oi!', tarefa: { tipo: 'completar', pedido: 'x', lacuna: 'sem lacuna', en: 'a' }, avaliacao: 'ok' })
    expect(t.tarefa).toBeNull()
    expect(t.avaliacao).toBe('ok')
    const e = parseTurn({ fala: 'Escolha', tarefa: { tipo: 'escolher', opcoes: ['a b', 'c d'], en: 'e f' } })
    expect(e.tarefa?.opcoes).toContain('e f')
  })
  it('o caderno guarda o que aprendeu e o que falta, sem repetir', () => {
    const n1 = updateNote(null, { aprendeu: ['pedir comida'], revisar: ['did no passado'], frases: [], proxima: 'passado' }, 'Restaurante', '2026-12-25')
    expect(n1.lessons).toBe(1)
    const n2 = updateNote(n1, { aprendeu: ['did no passado'], revisar: [], frases: [], proxima: '' }, 'Passado', '2026-12-26')
    expect(n2.items.filter((i) => i.t === 'did no passado')).toHaveLength(1)
    expect(n2.items[0]).toMatchObject({ t: 'did no passado' })
  })
  it('o prompt manda voltar e explicar de outro jeito depois do erro', () => {
    const p = teacherPrompt({ level: 2, foco: 'misto', note: null, errors: [], history: [{ who: 'eu', text: 'x' }], goal: 'g', minutes: 3, tasksDone: 1, wrapUp: false, streakOk: 0, streakBad: 1 })
    expect(p).toContain('OUTRO jeito')
  })
  it('a aula vale como rodada do treino do dia', () => {
    expect(englishDone([{ kind: 'aula', items: 1, seconds: 300 }])).toBe(true)
  })
})
