import { describe, expect, it } from 'vitest'
import { checkTask, langOf, looksQuestion, parseTurn, shuffleOpts, splitSegs, taskHint, teacherPrompt, updateNote, voiceParts } from './teacher'
import { statusOf } from './ficha'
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

describe('ficha do aluno', async () => {
  const { applyMarks, addHits, fichaGroups, fichaPrompt, seedFicha, statusOf } = await import('./ficha')
  it('separa firme, fraco e escorregando', () => {
    expect(statusOf({ l: 'x', ok: 6, err: 0, h: 'oooooo', d: '' })).toBe('firme')
    expect(statusOf({ l: 'x', ok: 1, err: 4, h: 'xxoxx', d: '' })).toBe('fraco')
    expect(statusOf({ l: 'x', ok: 6, err: 1, h: 'ooooooox'.slice(-7), d: '' })).toBe('escorregando')
  })
  it('grava marcas e frases certas sem repetir', () => {
    let f = applyMarks(null, [{ k: 't:artigo', l: 'Artigo', ok: false, ex: 'a apple → an apple' }, { k: 't:artigo', l: 'Artigo', ok: true }], '2026-12-25')
    expect(f.pts['t:artigo']).toMatchObject({ ok: 1, err: 1, h: 'xo' })
    f = addHits(addHits(f, [{ en: 'I have an idea', s: 'aula' }], '2026-12-25'), [{ en: 'I have an idea.', s: 'aula' }], '2026-12-26')
    expect(f.hits).toHaveLength(1)
    expect(fichaGroups(f).novo).toHaveLength(1)
    expect(fichaPrompt(f)).toContain('I have an idea')
  })
  it('primeira vez usa os erros e a gramática que já existem', () => {
    const f = seedFicha([{ d: '2026-12-20', t: 'artigo', de: 'a apple', para: 'an apple' }], { 'to-be': { n: 1, ok: 3, t: 4, d: '2026-12-20' } }, {}, '2026-12-25')
    expect(f.pts['t:artigo'].err).toBe(1)
    expect(Object.keys(f.pts).length).toBeGreaterThanOrEqual(1)
  })
  it('a aula começa pela teoria com quadro', () => {
    const p = teacherPrompt({ level: 2, foco: 'misto', note: null, errors: [], history: [], goal: '', minutes: 0, tasksDone: 0, wrapUp: false, streakOk: 0, streakBad: 0, tema: 'a e an' })
    expect(p).toContain('TEMA PEDIDO POR ELE: "a e an"')
    expect(p).toContain('"quadro"')
    const t = parseTurn({ fala: 'x', etapa: 'teoria', quadro: { titulo: 'A ou AN', regra: ['Depende do som'], exemplos: [{ en: 'an hour', pt: 'uma hora' }] } })
    expect(t.quadro?.exemplos[0].en).toBe('an hour')
    expect(t.etapa).toBe('teoria')
  })
})

describe('correções dos testadores (v180)', () => {
  it('voz: português entre « » e inglês solto', () => {
    expect(langOf('isso é uma frase em português', true)).toBe('pt')
    expect(langOf('I have a dog', true)).toBe('en')
    expect(langOf('What do you do on the weekend', false)).toBe('en')
    expect(langOf('Muito bem, Patrick!', false)).toBe('pt')
  })
  it('pergunta em português na caixa do desafio', () => {
    expect(looksQuestion('como assim?')).toBe(true)
    expect(looksQuestion('não entendi')).toBe(true)
    expect(looksQuestion('I am an engineer')).toBe(false)
    expect(looksQuestion('Do you like coffee?')).toBe(false)
  })
  it('dica e opções embaralhadas', () => {
    expect(taskHint("I've got an idea.")).toBe('I___ g__ a_ i___.')
    const xs = ['a', 'b', 'c', 'd']
    const out = shuffleOpts(xs, 7)
    expect([...out].sort()).toEqual(xs)
    expect(shuffleOpts(xs, 7)).toEqual(out)
  })
  it('conferência local não reprova sinônimo, só manda para a professora', () => {
    expect(checkTask({ tipo: 'traduzir', pedido: '', pt: 'Claro', en: 'Of course', aceitas: [] }, 'Sure')).toBe('duvida')
    expect(checkTask({ tipo: 'repetir', pedido: '', en: 'I have three tickets', aceitas: [] }, 'I have tree tickets')).toBe('errou')
  })
  it('1 erro só não vira "precisa de aula"', () => {
    expect(statusOf({ l: 'x', ok: 0, err: 1, h: 'x', d: '2026-12-25' })).toBe('novo')
    expect(statusOf({ l: 'x', ok: 0, err: 2, h: 'xx', d: '2026-12-25' })).toBe('fraco')
  })
})

describe('voz da aula numa fala só', () => {
  it('junta trechos seguidos do mesmo idioma', () => {
    const p = voiceParts('Exatamente, Patrick! Você está certo: «in», «on», «at».')
    expect(p.map((x) => x.lang)).toEqual(['pt', 'en'])
    expect(p[1].text).toBe('in on at')
  })
})
