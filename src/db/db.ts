import Dexie, { type EntityTable } from 'dexie'
import type { CodeConcept } from '../lib/concepts'
import type { OfficeProject, Block, Challenge, ErrorEntry, Writing, Flashcard, MapLink, MapPosition, Note, Review, Session, Settings, Subject, TimerState, Topic, UnlockedAchievement, Week, Practice, CodeChallenge, CodeReview, SqlChallenge, SqlProject, CareerExam, WalletEvent, KV, EnPhrase, EnDay } from './types'

/**
 * Banco local (IndexedDB). Toda leitura/escrita passa por `src/db/*`,
 * então trocar por Supabase no futuro mexe só nesta pasta.
 */
export class MendoncaDB extends Dexie {
  subjects!: EntityTable<Subject, 'id'>
  topics!: EntityTable<Topic, 'id'>
  notes!: EntityTable<Note, 'id'>
  weeks!: EntityTable<Week, 'id'>
  blocks!: EntityTable<Block, 'id'>
  sessions!: EntityTable<Session, 'id'>
  settings!: EntityTable<Settings, 'id'>
  timer!: EntityTable<TimerState, 'id'>
  reviews!: EntityTable<Review, 'topicId'>
  mapPositions!: EntityTable<MapPosition, 'id'>
  mapLinks!: EntityTable<MapLink, 'id'>
  achievements!: EntityTable<UnlockedAchievement, 'id'>
  cards!: EntityTable<Flashcard, 'id'>
  challenges!: EntityTable<Challenge, 'id'>
  errors!: EntityTable<ErrorEntry, 'id'>
  writings!: EntityTable<Writing, 'id'>
  practice!: EntityTable<Practice, 'id'>
  code!: EntityTable<CodeChallenge, 'id'>
  snippets!: EntityTable<CodeReview, 'id'>
  projects!: EntityTable<OfficeProject, 'id'>
  concepts!: EntityTable<CodeConcept, 'id'>
  sql!: EntityTable<SqlChallenge, 'id'>
  sqlProjects!: EntityTable<SqlProject, 'id'>
  exams!: EntityTable<CareerExam, 'id'>
  wallet!: EntityTable<WalletEvent, 'id'>
  kv!: EntityTable<KV, 'id'>
  enPhrases!: EntityTable<EnPhrase, 'id'>
  enDays!: EntityTable<EnDay, 'id'>

  constructor() {
    super('mendonca')
    this.version(1).stores({
      subjects: 'id, areaId',
      topics: 'id, subjectId, order',
      notes: 'id, subjectId, topicId, title, updatedAt',
      weeks: 'id',
      blocks: 'id, weekId, date, subjectId, topicId',
      sessions: 'id, startedAt, subjectId',
      settings: 'id',
      timer: 'id',
    })
    // V2: revisões espaçadas
    this.version(2).stores({ reviews: 'topicId, due, subjectId' })
    // V3: mapa mental e conquistas
    this.version(3).stores({ mapPositions: 'id', mapLinks: 'id, source, target', achievements: 'id' })
    // Estudo eficaz: flashcards
    this.version(4).stores({ cards: 'id, subjectId, topicId, noteId, due' })
    this.version(5).stores({ challenges: 'id, subjectId, topicId, createdAt' })
    this.version(6).stores({ errors: 'id, subjectId, topicId, due, source, createdAt', writings: 'id, createdAt' })
    // Questões do Rush e extras registradas à mão
    this.version(7).stores({ practice: 'id, date, source, subjectId, topicId' })
    // Desafios de programação
    this.version(8).stores({ code: 'id, createdAt' })
    // Biblioteca de códigos aprovados
    this.version(9).stores({ snippets: 'id, createdAt' })
    // Modo Empresarial (projetos com tarefas do gerente)
    this.version(10).stores({ projects: 'id, createdAt' })
    // Banco de conceitos do modo Empresarial
    this.version(11).stores({ concepts: 'id, lang, due' })
    // Treino de banco de dados (SQL)
    this.version(12).stores({ sql: 'id, createdAt' })
    // Modo Empresarial de banco de dados
    this.version(13).stores({ sqlProjects: 'id, createdAt' })
    // Provas de promoção da carreira
    this.version(14).stores({ exams: 'id, at' })
    // Carteira (salário do modo carreira)
    this.version(15).stores({ wallet: 'id, at' })
    // Estado sincronizado entre aparelhos (Rush, maestria, duelo)
    this.version(16).stores({ kv: 'id' })
    // Inglês: banco de frases e registro diário
    this.version(17).stores({ enPhrases: 'id, due, createdAt', enDays: 'id' })
  }
}

export const db = new MendoncaDB()

export const uid = () => crypto.randomUUID()
