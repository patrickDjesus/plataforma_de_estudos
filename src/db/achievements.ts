import { db } from './db'
import { dutySolves, loadDutyDays } from './daily'
import type { ExtraStats } from '../lib/achievements'
import { longestDutyRun } from '../lib/dailyDuty'

/** Números das outras partes do site para as conquistas. */
export async function loadAchievementExtras(): Promise<ExtraStats> {
  const [practice, code, sql, projects, sqlProjects, exams, errors, dutyDays] = await Promise.all([
    db.practice.toArray(),
    db.code.filter((c) => !!c.solvedAt).toArray(),
    db.sql.filter((c) => !!c.solvedAt).toArray(),
    db.projects.toArray(),
    db.sqlProjects.toArray(),
    db.exams.toArray(),
    db.errors.filter((e) => e.resolved).count(),
    loadDutyDays(),
  ])
  const rush = practice.filter((p) => p.source === 'rush')
  const sim = practice.filter((p) => p.source === 'simulado' && p.done >= 10)
  const solves = dutySolves(code, sql)
  const passed = exams.filter((e) => e.passed)
  const roleOf = (track: 'codigo' | 'banco') => passed.filter((e) => e.track === track).length
  return {
    rushQuestions: rush.reduce((a, p) => a + p.done, 0),
    rushPerfect: rush.filter((p) => p.done >= 10 && p.correct === p.done).length,
    questionsTotal: practice.reduce((a, p) => a + p.done, 0),
    simuladoBest: Math.max(0, ...sim.map((p) => Math.round(((p.correct ?? 0) / p.done) * 100))),
    codeSolved: solves.codeAt.length,
    sqlSolved: solves.sqlAt.length,
    projectsDone: projects.filter((p) => p.finishedAt).length + sqlProjects.filter((p) => p.finishedAt).length,
    promotions: passed.length,
    bestRole: Math.max(roleOf('codigo'), roleOf('banco')),
    dutyDays: dutyDays.size,
    dutyBestRun: longestDutyRun(dutyDays),
    errorsResolved: errors,
  }
}
