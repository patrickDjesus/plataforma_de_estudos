import { describe, expect, it } from 'vitest'
import { CHUNKS, GRAMMAR, pickGrammar, SCENES, SOUNDS, addErrors, guessSound, errTipo, groupErrors, nextChunks, pickThemes, rankSounds, scenesFor, wordCheck, addToDay, flattenDay, cefrOf, cefrIndex, englishDone, englishMaestria, hoursTo, judgePrompt, localCheck, monthsAtPace, nextLevel, normalizeEn, parseMisheard, parseSound, phraseRating, placementLevel, pullLevel, similarity, isJunk, speakPrompt, speakTheme, stressParts, wpmOf } from './english'

describe('conferência local', () => {
  it('abre contrações e tira pontuação', () => {
    expect(normalizeEn("I'm gonna, CAN'T stop!")).toBe('i am going to can not stop')
    expect(normalizeEn("It's what's next")).toBe('it is what is next')
  })
  it('mesma frase com contração é igual', () => {
    expect(similarity("I've been trying to improve my English", 'I have been trying to improve my english.')).toBe(1)
  })
  it('decide sozinho os casos claros e pergunta à IA no meio', () => {
    const acc = ['I should have asked for help before the deadline.']
    expect(localCheck('i should have asked for help before the deadline', acc)).toBe('ok')
    // diferente vai para a IA (v180): pode ser outra forma certa
    expect(localCheck('I like pizza', acc)).toBe('duvida')
    expect(localCheck('I should asked help before deadline', acc)).toBe('duvida')
    expect(localCheck('   ', acc)).toBe('errou')
  })
})

describe('nível', () => {
  it('anda com o desempenho e fica entre A1 e C1', () => {
    expect(nextLevel(2.5, ['ok', 'ok', 'ok'])).toBeCloseTo(2.65)
    expect(nextLevel(2.5, ['travou', 'errou'])).toBeCloseTo(2.41)
    expect(nextLevel(1, ['travou'])).toBe(1)
    expect(nextLevel(5.9, ['ok', 'ok'])).toBe(5.95)
    expect(cefrOf(2.99)).toBe('A2')
    expect(cefrOf(3)).toBe('B1')
    expect(cefrIndex('b2')).toBe(4)
    expect(cefrIndex('xx')).toBeNull()
  })
  it('a fala puxa um pouco para o nível ouvido', () => {
    expect(pullLevel(2, 4)).toBeCloseTo(2.25)
    expect(pullLevel(2, null)).toBe(2)
  })
  it('nivelamento junta leitura, tradução e fala', () => {
    expect(cefrOf(placementLevel([0, 0, 0], [0, 0, 0, 0, 0, 0], 1))).toBe('A1')
    expect(cefrOf(placementLevel([2, 1, 0], [2, 2, 1, 0, 0, 0], 2))).toBe('A2')
    expect(cefrOf(placementLevel([2, 2, 2], [2, 2, 2, 2, 2, 1], 4))).toBe('B2')
    expect(placementLevel([2, 2, 2], [2, 2, 2, 2, 2, 2], 5)).toBeLessThanOrEqual(5.6)
  })
})

describe('treino e progresso', () => {
  it('o treino do dia conta com 1 rodada ou 10 min praticando', () => {
    expect(englishDone([{ kind: 'treino', items: 1, seconds: 500 }])).toBe(true)
    expect(englishDone([{ kind: 'fala', seconds: 300 }, { kind: 'ponte', seconds: 320 }])).toBe(true)
    expect(englishDone([{ kind: 'fora', seconds: 3600 }])).toBe(false)
  })
  it('maestria do inglês tem teto por dia', () => {
    expect(englishMaestria([{ kind: 'treino', items: 1 }, { kind: 'traducao', correct: 4 }, { kind: 'fala', items: 1 }])).toBe(11)
    expect(englishMaestria([{ kind: 'treino', items: 3 }, { kind: 'traducao', correct: 40 }])).toBe(40)
  })
  it('frase do banco: rápido e certo é fácil', () => {
    expect(phraseRating('ok', 5)).toBe('facil')
    expect(phraseRating('ok', 20)).toBe('ok')
    expect(phraseRating('travou', 3)).toBe('dificil')
  })
  it('horas até B2 e meses no ritmo', () => {
    expect(hoursTo(3, 4)).toBe(250)
    expect(hoursTo(4.5, 4)).toBe(0)
    expect(monthsAtPace(250, 1)).toBe(9)
    expect(monthsAtPace(250, 0)).toBeNull()
    expect(wpmOf(90, 60)).toBe(90)
    expect(wpmOf(20, 5)).toBe(0)
  })
  it('tema da fala do nível', () => {
    expect(typeof speakTheme(3.2, 12)).toBe('string')
    expect(speakTheme(1, 0)).not.toBe(speakTheme(5, 0))
  })
})

describe('registro do dia', () => {
  it('um registro por dia soma cada tipo e o inglês de fora', () => {
    let d = addToDay(undefined, '2026-12-14', 'traducao', { seconds: 30.4, items: 1, correct: 1 })
    d = addToDay(d, '2026-12-14', 'traducao', { seconds: 20, items: 1, stuck: 1 })
    d = addToDay(d, '2026-12-14', 'fora', { seconds: 1800 }, 'serie')
    d = addToDay(d, '2026-12-14', 'fora', { seconds: 900 }, 'serie')
    expect(d.id).toBe('2026-12-14')
    expect(d.k.traducao).toEqual({ seconds: 50, items: 2, correct: 1, stuck: 1 })
    const flat = flattenDay(d)
    expect(flat).toContainEqual({ date: '2026-12-14', kind: 'fora', what: 'serie', seconds: 2700 })
    expect(flat.find((l) => l.kind === 'traducao')?.items).toBe(2)
  })
})

describe('pronúncia', () => {
  it('lê o som da IA e descarta o que veio vazio', () => {
    expect(parseSound({ fala: '  aim GÂ-nâ TCHÉ-ki-RÁUT ', juncoes: [{ escrito: 'going to', falado: 'gâ-nâ', dica: 'na fala vira gonna' }, { escrito: '', falado: 'x' }] })).toEqual({
      say: 'aim GÂ-nâ TCHÉ-ki-RÁUT',
      links: [{ written: 'going to', spoken: 'gâ-nâ', tip: 'na fala vira gonna' }],
    })
    expect(parseSound({ fala: '' })).toBeUndefined()
    expect(parseSound(null)).toBeUndefined()
    expect(parseSound({ fala: 'uóter' })).toEqual({ say: 'uóter' })
  })
  it('marca as sílabas fortes (maiúsculas, com acento)', () => {
    const parts = stressParts('aim GÂ-nâ TCHÉ-ki-RÁUT')
    expect(parts.filter((p) => p.strong).map((p) => p.t)).toEqual(['GÂ', 'TCHÉ', 'RÁUT'])
    expect(parts.map((p) => p.t).join('')).toBe('aim GÂ-nâ TCHÉ-ki-RÁUT')
    // uma letra só (ex.: "I") não conta como sílaba forte
    expect(stressParts('ai NIID').filter((p) => p.strong).map((p) => p.t)).toEqual(['NIID'])
  })
  it('o que o ditado ouviu errado: ignora vazio e igual', () => {
    expect(parseMisheard([{ ouviu: 'tree', era: 'three', dica: 'língua entre os dentes' }, { ouviu: 'ship', era: 'Ship' }, { ouviu: '', era: 'x' }])).toEqual([{ heard: 'tree', meant: 'three', tip: 'língua entre os dentes' }])
    expect(parseMisheard('nada')).toEqual([])
  })
  it('só pede o que o ditado ouviu quando ele falou', () => {
    expect(judgePrompt('a', 'b', 'c', 2, true)).toContain('"ouvido"')
    expect(judgePrompt('a', 'b', 'c', 2, false)).not.toContain('"ouvido"')
    expect(speakPrompt('t', 'hello', 2, 60, true)).not.toContain('"ouvido"')
    expect(speakPrompt('t', 'hello', 2, 60, false)).toContain('"som"')
  })
})

describe('repita comigo', () => {
  it('confere palavra por palavra e aponta o que o ditado ouviu', () => {
    const r = wordCheck('I think so.', 'I sink so')
    expect(r.marks.map((m) => m.ok)).toEqual([true, false, true])
    expect(r.marks[1].heard).toBe('sink')
    expect(r.score).toBeCloseTo(2 / 3)
  })
  it('contrações e números não contam como erro', () => {
    expect(wordCheck("I'm ready for 2 tests", 'I am ready for two tests').score).toBe(1)
    expect(wordCheck("It's okay", 'it is ok').score).toBe(1)
  })
  it('adivinha o som pelo par mínimo e por padrões', () => {
    expect(guessSound('think', 'sink')).toBe('th')
    expect(guessSound('ship', 'sheep')).toBe('i')
    expect(guessSound('red', 'head')).toBe('r')
    expect(guessSound('the', 'de')).toBe('th')
    expect(guessSound('worked', 'work')).toBe('ed')
    expect(guessSound('dog', 'cat')).toBeUndefined()
  })
  it('palavra que faltou fica sem "ouviu"', () => {
    const r = wordCheck('Get it out', 'get out')
    expect(r.marks.map((m) => m.ok)).toEqual([true, false, true])
    expect(r.marks[1].heard).toBeUndefined()
    expect(wordCheck('Hello there', '').score).toBe(0)
  })
})

describe('erros da semana', () => {
  it('guarda só até o teto e corta textos longos', () => {
    const base = Array.from({ length: 5 }, (_, i) => ({ d: '2026-12-01', t: 'tempo', de: `a${i}`, para: 'b' }))
    const out = addErrors(base, [{ d: '2026-12-02', t: 'artigo', de: 'x'.repeat(300), para: 'y' }, { d: '2026-12-02', t: '', de: 'z', para: 'w' }], 4)
    expect(out).toHaveLength(4)
    expect(out[3].de).toHaveLength(140)
    expect(out[0].de).toBe('a2')
  })
  it('tipo desconhecido vira outro', () => {
    expect(errTipo('Preposicao')).toBe('preposicao')
    expect(errTipo('xyz')).toBe('outro')
  })
  it('agrupa a semana, conta a semana anterior e põe os sons com nome', () => {
    const g = groupErrors(
      [
        { d: '2026-12-10', t: 'preposicao', de: 'in Monday', para: 'on Monday' },
        { d: '2026-12-12', t: 'preposicao', de: 'depend of', para: 'depend on' },
        { d: '2026-12-01', t: 'preposicao', de: 'x', para: 'y' },
        { d: '2026-12-13', t: 'som:th', de: 'tree', para: 'three' },
        { d: '2026-11-01', t: 'tempo', de: 'x', para: 'y' },
      ],
      '2026-12-13',
    )
    expect(g.map((x) => [x.t, x.n, x.before])).toEqual([
      ['preposicao', 2, 1],
      ['som:th', 1, 0],
    ])
    expect(g[0].examples[0].de).toBe('depend of')
    expect(g[1].sound).toBe(true)
    expect(g[1].label).toContain('TH')
  })
})

describe('sons, pedaços e cenas', () => {
  it('o som sugerido é o que mais apareceu nos erros', () => {
    const r = rankSounds({ th: { n: 10, ok: 10, d: '2026-12-12' } }, [{ d: '2026-12-12', t: 'som:r', de: 'head', para: 'red' }], '2026-12-13')
    expect(r[0].id).toBe('r')
    expect(r[r.length - 1].id).toBe('th')
    expect(SOUNDS.every((s) => s.say.length >= 4 && (s.pairs?.length || s.quiz?.length))).toBe(true)
  })
  it('pedaços: não vistos primeiro, do nível, puxando o foco', () => {
    const next = nextChunks({}, 2, 'trabalho', 5)
    expect(next).toHaveLength(5)
    expect(next.every((c) => c.lvl <= 3 && c.work)).toBe(true)
    const seen = Object.fromEntries(CHUNKS.map((c) => [c.id, '2026-12-01']))
    expect(nextChunks(seen, 5, 'misto', 3)).toHaveLength(3)
    expect(new Set(CHUNKS.map((c) => c.id)).size).toBe(CHUNKS.length)
  })
  it('cenas do nível, as de trabalho primeiro no foco trabalho', () => {
    const s = scenesFor(1, 'trabalho')
    expect(s.every((x) => x.min <= 2)).toBe(true)
    expect(s[0].work).toBe(true)
    expect(scenesFor(5).length).toBe(SCENES.length)
  })
  it('temas pelo foco', () => {
    const r = () => 0
    expect(pickThemes('misto', r)[1]).toContain('daily')
    expect(pickThemes('vida', r)[0]).not.toContain('daily')
  })
})

describe('v120: retrato, palavras, série, portas', () => {
  it('retrato do mês só a cada 28 dias e compara com o anterior', async () => {
    const { makePortrait, portraitIn, comparePortraits } = await import('./english')
    const a = makePortrait({ text: 'I study programming and I like coffee', seconds: 60, stuck: 3, typed: false, errs: 3, level: 2 }, '2026-11-10')
    const b = makePortrait({ text: 'I am studying software engineering and I really enjoy building small apps with my friends', seconds: 60, stuck: 1, typed: false, errs: 1, level: 3 }, '2026-12-14')
    expect(portraitIn([], '2026-12-14')).toBe(0)
    expect(portraitIn([a], '2026-11-20')).toBe(18)
    expect(portraitIn([a], '2026-12-14')).toBe(0)
    const rows = comparePortraits(b, a)
    expect(rows.find((r) => r.label === 'Palavras diferentes')?.better).toBe(true)
    expect(rows.find((r) => r.label === 'Travadas por minuto')?.better).toBe(true)
    expect(rows.find((r) => r.label === 'Erros')?.better).toBe(true)
    expect(comparePortraits(a)[0].better).toBeNull()
  })
  it('conta palavras usadas, novas e as básicas repetidas', async () => {
    const { addWords, vocabSize, overused, topWords } = await import('./english')
    let r = addWords({}, 'It was very good, very good, very good and very good. I think the code is good.')
    expect(r.fresh).toContain('code')
    expect(r.map['~very good']).toBe(4)
    r = addWords(r.map, 'The code was very good again')
    expect(r.fresh).toEqual(['again'])
    expect(overused(r.map)[0].up.w).toBe('very good')
    expect(vocabSize(r.map)).toBeGreaterThan(5)
    expect(topWords(r.map).map(([w]) => w)).toContain('code')
  })
  it('um capítulo novo da série por semana', async () => {
    const { chapterStatus, seriesFor, chapterPrompt } = await import('./english')
    expect(chapterStatus([], '2026-12-14')).toEqual({ next: 1, open: true, inDays: 0 })
    const ch = [{ n: 1, d: '2026-12-14', titulo: 'Day one', resumo: 'Ana começa na startup' }]
    expect(chapterStatus(ch, '2026-12-16')).toMatchObject({ next: 2, open: false, inDays: 5 })
    expect(chapterStatus(ch, '2026-12-21').open).toBe(true)
    expect(seriesFor('vida').id).toBe('leo')
    expect(chapterPrompt(seriesFor('trabalho'), 2, ch, 2)).toContain('Ana começa na startup')
  })
  it('portas lembram nota e dias', async () => {
    const { markDoorIn, doorAge, starsOf } = await import('./english')
    const m = markDoorIn({}, 'eco', 0.9, '2026-12-08')
    expect(m.eco).toEqual({ d: '2026-12-08', s: 0.9, n: 1 })
    expect(markDoorIn(m, 'eco', 0.5, '2026-12-14').eco.n).toBe(2)
    expect(doorAge(m.eco, '2026-12-14')).toBe(6)
    expect(doorAge(undefined, '2026-12-14')).toBeNull()
    expect([starsOf(0.9), starsOf(0.7), starsOf(0.2), starsOf(0)]).toEqual([3, 2, 1, 0])
  })
  it('chefão: só aceita questões de inglês bem formadas', async () => {
    const { parseBossEnglish } = await import('./english')
    const ok = { enunciado: 'Qual está certa?', alternativas: ['a', 'b', 'c', 'd'], correta: 2, explicacao: 'x' }
    expect(parseBossEnglish({ questoes: [ok, { ...ok, correta: 7 }, { ...ok, alternativas: ['a'] }] }, 3)).toHaveLength(1)
  })
  it('cidade: prédios pelo nível e janelas pelas horas', async () => {
    const { cityTowers, cityLit } = await import('./english')
    expect(cityTowers(1)).toBe(4)
    expect(cityTowers(2.5)).toBe(5)
    expect(cityTowers(5.9)).toBe(8)
    expect(cityLit(12.7)).toBe(12)
  })
})

describe('pickGrammar', () => {
  it('no A1 só pega pontos do nível dele', () => {
    for (let s = 0; s < 30; s++) {
      const g = pickGrammar(1, [], {}, '2026-12-15', s)
      expect(g.min).toBeLessThanOrEqual(1.5)
    }
  })
  it('puxa o ponto do erro que mais apareceu', () => {
    const errs = Array.from({ length: 6 }, () => ({ d: '2026-12-14', t: GRAMMAR.find((g) => g.id === 'did')!.err }))
    const hits = Array.from({ length: 20 }, (_, s) => pickGrammar(3, errs, {}, '2026-12-15', s)).filter((g) => g.err === errs[0].t)
    expect(hits.length).toBeGreaterThan(15)
  })
  it('não repete o ponto treinado hoje', () => {
    const first = pickGrammar(2, [], {}, '2026-12-15', 7)
    const again = pickGrammar(2, [], { [first.id]: { n: 1, ok: 0, t: 4, d: '2026-12-15' } }, '2026-12-15', 7)
    expect(again.id).not.toBe(first.id)
  })
  it('todo ponto tem exemplo e regra', () => {
    expect(new Set(GRAMMAR.map((g) => g.id)).size).toBe(GRAMMAR.length)
    for (const g of GRAMMAR) expect(g.ex.length && g.rule.length).toBeTruthy()
  })
})

import { fixedIt, pickWarmup, wordDiff } from './english'
describe('conserto relâmpago', () => {
  it('wordDiff risca e põe o certo', () => {
    expect(wordDiff('I go to school yesterday', 'I went to school yesterday.')).toEqual([
      { w: 'I', k: 'same' },
      { w: 'go', k: 'del' },
      { w: 'went', k: 'add' },
      { w: 'to', k: 'same' },
      { w: 'school', k: 'same' },
      { w: 'yesterday.', k: 'same' },
    ])
    expect(wordDiff('She like coffee', 'She likes coffee').filter((t) => t.k !== 'same').map((t) => t.k)).toEqual(['del', 'add'])
  })
  it('fixedIt exige a palavra certa', () => {
    expect(fixedIt('I go to school yesterday', 'I went to school yesterday', 'I went to school yesterday')).toBe(true)
    expect(fixedIt('I go to school yesterday', 'I went to school yesterday', 'i went to the school yesterday')).toBe(true)
    expect(fixedIt('I go to school yesterday', 'I went to school yesterday', 'I go to school yesterday')).toBe(false)
    expect(fixedIt('I go to school yesterday', 'I went to school yesterday', 'went')).toBe(false)
    // outra ordem vai para a IA (v180); faltar palavra não
    expect(fixedIt('Yesterday I go to the gym', 'Yesterday I went to the gym', 'I went to the gym yesterday')).toBe(false)
    expect(fixedIt('Where you are going?', 'Where are you going?', 'Where you are going')).toBe(false)
    expect(fixedIt('Yesterday I go to the gym', 'Yesterday I went to the gym', 'Yesterday I went to gym')).toBe(false)
  })
  it('pickWarmup pega erros antigos não consertados', () => {
    const errs = [
      { d: '2026-12-20', t: 'tempo', de: 'I go', para: 'I went' },
      { d: '2026-12-19', t: 'tempo', de: 'I goed', para: 'I went' },
      { d: '2026-12-21', t: 'artigo', de: 'a apple', para: 'an apple' },
      { d: '2026-12-18', t: 'som:th', de: 'tink', para: 'think' },
      { d: '2026-12-17', t: 'artigo', de: 'the life', para: 'life' },
      { d: '2026-11-01', t: 'artigo', de: 'x', para: 'y' },
    ]
    const got = pickWarmup(errs, { life: { d: '2026-12-20', ok: true } }, '2026-12-21')
    expect(got.map((e) => e.de)).toEqual(['I go'])
  })
})

describe('tempo da rodada (v164)', () => {
  it('estima pelo que vai cair', async () => {
    const { roundMinutes, QUICK_TRANSLATIONS, QUICK_WARMUP } = await import('./english')
    expect(roundMinutes({ warm: 3, phrases: 5, grammar: true, translations: 5 })).toBe(12)
    expect(roundMinutes({ warm: QUICK_WARMUP, phrases: 0, grammar: false, translations: QUICK_TRANSLATIONS })).toBeLessThanOrEqual(5)
  })
})

describe('conferência dos testadores (v180)', () => {
  it('1 palavra errada em frase longa não passa sozinha', () => {
    expect(localCheck("I didn't went to the meeting because I was sick yesterday", ["I didn't go to the meeting because I was sick yesterday"])).toBe('duvida')
    expect(localCheck('I waited a hour at the bus stop with a friend from college', ['I waited an hour at the bus stop with a friend from college'])).toBe('duvida')
  })
  it('sem apóstrofo, número e erro de digitação', () => {
    expect(localCheck('im proud of you', ["I'm proud of you"])).toBe('ok')
    expect(localCheck('wheres the bathroom', ["Where's the bathroom?"])).toBe('ok')
    expect(localCheck('see you at 3', ['See you at three'])).toBe('ok')
    expect(localCheck('she is my grandmoter', ['She is my grandmother'], true)).toBe('ok')
    expect(localCheck('she is my grandmoter', ['She is my grandmother'])).toBe('duvida')
    expect(wordCheck('It costs fifteen dollars', 'it costs 15 dollars').pass).toBe(true)
    expect(wordCheck('we kind of need it', 'we kinda need it').pass).toBe(true)
  })
  it('repetir reprova palavra-chave, número e terminação', () => {
    expect(wordCheck('I have three tickets left for this sprint', 'I have tree tickets left for this sprint').pass).toBe(false)
    expect(wordCheck('Why did you decide to leave the company last year', 'why does you decide to leave the company last year').pass).toBe(false)
    expect(wordCheck('She worked late last night at the office again', 'she work late last night at the office again').pass).toBe(false)
    expect(wordCheck('I have three tickets left for this sprint', 'I have three tickets left for this sprint').pass).toBe(true)
  })
  it('lixo não é tentativa', () => {
    expect(isJunk('lol gg ez', 'I woke up late today')).toBe(true)
    expect(isJunk('I wake up late', 'I woke up late today')).toBe(false)
  })
  it('erro guarda o português e não repete', () => {
    const e = { d: '2026-12-25', t: 'artigo', de: 'a apple', para: 'an apple', pt: 'uma maçã' }
    const l = addErrors(addErrors([], [e]), [e])
    expect(l).toHaveLength(1)
    expect(l[0].pt).toBe('uma maçã')
  })
  it('diferença intercala riscado e certo', () => {
    expect(wordDiff('yesterday I work in the login', 'yesterday I worked on the login').map((t) => t.k + ':' + t.w).join(' ')).toBe('same:yesterday same:I del:work add:worked del:in add:on same:the same:login')
  })
})
