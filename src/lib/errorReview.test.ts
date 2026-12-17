import { describe, expect, it } from 'vitest'
import { errTag, parseReviewQ, questionOf, stepsOf } from './errorReview'
import { aiHostSubject } from '../db/activity'
import type { ErrorEntry, Subject } from '../db/types'

const base = { id: 'x', source: 'rush', createdAt: 0, due: '2026-12-16', streak: 0, resolved: false, history: [] } as unknown as ErrorEntry

describe('questionOf', () => {
  it('remonta alternativas dos erros antigos', () => {
    const q = questionOf({ ...base, question: 'Qual é $x$?\nA) um\nB) dois\nC) três', yourAnswer: 'A) um', correctAnswer: 'B) dois', explanation: 'Ideia-chave: conte\n1. passo' })
    expect(q.enunciado).toBe('Qual é $x$?')
    expect(q.alternativas).toEqual(['um', 'dois', 'três'])
    expect(q.correta).toBe(1)
    expect(q.ideia).toBe('conte')
    expect(q.resolucao).toBe('1. passo')
  })
  it('aberta fica sem alternativas', () => {
    const q = questionOf({ ...base, question: 'Quanto é 2+2?', yourAnswer: '5', correctAnswer: '4' })
    expect(q.alternativas).toEqual([])
    expect(q.correta).toBeNull()
  })
})

describe('parseReviewQ', () => {
  const b = questionOf({ ...base, question: 'Q', yourAnswer: '', correctAnswer: 'x' })
  it('aceita questão válida', () => {
    const q = parseReviewQ('{"enunciado":"E","alternativas":["a","b","c","d","e"],"correta":3,"erros":["","","","",""],"resolucao":"1. a\\n2. b","ideia":"i"}', b)
    expect(q?.correta).toBe(3)
    expect(stepsOf(q!.resolucao)).toEqual(['a', 'b'])
  })
  it('recusa índice inválido', () => {
    expect(parseReviewQ('{"enunciado":"E","alternativas":["a","b","c","d","e"],"correta":7}', b)).toBeNull()
  })
})

it('errTag separa o tipo do distrator', () => {
  expect(errTag('Extrapola: troca pode por sempre')).toEqual(['Extrapola', 'troca pode por sempre'])
  expect(errTag('qualquer coisa')).toBeNull()
})

it('Trilha IA conta para Engenharia de Dados', () => {
  const subs = [
    { id: 'trilha-ia', name: 'Desenvolvimento de IA', areaId: 'faculdade' },
    { id: 'bd', name: 'Banco de Dados', areaId: 'faculdade' },
    { id: 'eng', name: 'Engenharia de Dados', areaId: 'faculdade' },
  ] as Subject[]
  expect(aiHostSubject(subs)).toBe('eng')
  expect(aiHostSubject(subs.slice(0, 2))).toBe('bd')
})
