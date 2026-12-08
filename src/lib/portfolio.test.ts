import { describe, expect, it } from 'vitest'
import { buildCases, caseReadme, slugOf } from './portfolio'
import type { OfficeProject, SqlProject } from '../db/types'

const office = {
  id: 'o1', createdAt: 1, lang: 'python', level: 'Estagiário', sector: 'Alimentação', company: 'Pastelaria Massa Fina', product: 'Sistema de pedidos', pitch: 'Pastel bom e rápido.',
  manager: { name: 'Rita', role: 'Dona' }, fileName: 'pedidos.py', code: 'def total(itens):\n    return sum(itens)', current: 1, finishedAt: Date.UTC(2026, 10, 20), grade: 8, verdict: 'Bom trabalho.', tips: ['Use nomes claros'],
  tasks: [{ id: 't', title: 'Somar pedido', kind: 'nova', message: 'Some os itens.', criteria: ['retorna a soma'], done: true, attempts: 1 }],
} as unknown as OfficeProject
const sql = { id: 's1', createdAt: 5, level: 'Iniciante', company: 'Padaria Pão de Mel', sector: 'Padaria', pitch: '', manager: { name: 'Carla', role: 'Gerente' }, setup: 'CREATE TABLE p (id INTEGER)', current: 0, tasks: [{ id: 'x', title: 'Doces', kind: 'relatorio', message: 'Traga os doces.', answer: 'consulta', solution: 'SELECT 1', code: 'SELECT nome FROM p', done: true, attempts: 1, log: [] }] } as unknown as SqlProject

describe('portfólio', () => {
  it('entregues primeiro', () => {
    expect(buildCases([office], [sql]).map((c) => c.id)).toEqual(['o1', 's1'])
  })
  it('README do projeto de código traz pedidos, código e nota', () => {
    const md = caseReadme(buildCases([office], [])[0])
    expect(md).toContain('# Pastelaria Massa Fina: Sistema de pedidos')
    expect(md).toContain('```python\ndef total(itens):')
    expect(md).toContain('**Nota:** 8/10')
    expect(md).toContain('- retorna a soma')
  })
  it('README do banco traz a solução de cada pedido', () => {
    const md = caseReadme(buildCases([], [sql])[0])
    expect(md).toContain('```sql\nSELECT nome FROM p\n```')
  })
  it('slug seguro', () => {
    expect(slugOf('Focinho Feliz Clínica Veterinária')).toBe('focinho-feliz-clinica-veterinaria')
  })
})

describe('memória do gerente', () => {
  it('junta os problemas e dicas dos projetos anteriores sem repetir', async () => {
    const { managerMemory } = await import('../components/CodeOffice')
    const p = { ...office, tips: ['Teste com lista vazia'], tasks: [{ ...office.tasks[0], reviews: [{ ok: false, summary: '', points: ['total([]) deveria dar 0', 'Teste com lista vazia'] }] }] } as unknown as OfficeProject
    const m = managerMemory([p], 'python')
    expect(m).toContain('total([]) deveria dar 0')
    expect(m.match(/lista vazia/g)?.length).toBe(1)
    expect(managerMemory([p], 'javascript')).toBe('')
  })
})
