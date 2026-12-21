/*
 * Modos de jogo do Banco de dados (v153): Turno ao vivo, Caso SQL e Auditoria da semana.
 * Não contam para carreira, nota nem obrigatório: pagam na Carteira e guardam recordes.
 */

export type ArcLevel = 'facil' | 'medio' | 'dificil'

export const ARC_LEVELS: Record<ArcLevel, { name: string; mult: number; rule: string }> = {
  facil: { name: 'Fácil', mult: 1, rule: 'só SELECT, WHERE, ORDER BY, LIMIT, DISTINCT, LIKE, BETWEEN, IN, COUNT/SUM/AVG/MIN/MAX sem GROUP BY. Uma tabela por consulta.' },
  medio: { name: 'Médio', mult: 1.5, rule: 'tudo do fácil + JOIN e LEFT JOIN de 2 ou 3 tabelas, GROUP BY, HAVING, CASE WHEN simples, IS NULL.' },
  dificil: { name: 'Difícil', mult: 2.2, rule: 'tudo do médio + subconsultas, CTE (WITH), datas com date()/strftime(), funções de janela (ROW_NUMBER, RANK, SUM OVER), armadilhas com NULL e empate.' },
}
export const ARC_LEVEL_IDS: ArcLevel[] = ['facil', 'medio', 'dificil']

export const SQLITE_RULES = "Banco SQLite 3.4x: sem SHOW, AUTO_INCREMENT, NOW(), ILIKE; datas como texto 'AAAA-MM-DD'. Tabelas e colunas em português, sem acento, snake_case."

/* ---------------- Turno ao vivo ---------------- */

export type TurnoPedido = { id: string; cliente: string; titulo: string; mensagem: string; solucao: string; peso: 1 | 2 | 3; dica: string }
export type TurnoCompany = { empresa: string; setor: string; montagem: string }

export const turnoPrompt = (level: ArcLevel, wave: number, company: TurnoCompany | null, avoid: string[]) => `Você cria um TURNO de atendimento de pedidos de SQL para um estudante de Engenharia de Dados. É um jogo: os pedidos chegam numa fila com prazo.
${SQLITE_RULES}
Nível dos comandos: ${ARC_LEVELS[level].name} = ${ARC_LEVELS[level].rule} NUNCA use comando acima desse nível.
${
  company
    ? `A empresa já existe: ${company.empresa} (${company.setor}). Banco (não mude nada nele, não mande montagem):
${company.montagem.slice(0, 3500)}
Onda ${wave}: pedidos um pouco maiores que os anteriores (mais colunas, mais condições, uma pegadinha nos dados).
Não repita: ${avoid.slice(-20).join('; ')}.`
    : `Invente uma empresa brasileira (ramo variado: hamburgueria, academia, petshop, oficina, loja de games, clínica, transportadora, cinema...). "montagem": CREATE TABLE de 3 a 4 tabelas ligadas por id + INSERT com 12 a 25 linhas cada (dados variados, com NULL, empate e valores no limite). Máximo 60 linhas de SQL.`
}
Crie 7 pedidos de CONSULTA (só SELECT, nada de alterar o banco), cada um de um cliente interno diferente (vendas, financeiro, gerente, marketing, RH...).
- "mensagem": 1 ou 2 frases curtas e diretas, como no chat da empresa. Diga exatamente as colunas e a ordem que quer.
- "solucao": o SELECT certo. Se a ordem importa, use ORDER BY e peça a ordem na mensagem.
- "peso": 1 = rápido, 2 = médio, 3 = grande. Misture (uns 3 de peso 1, 3 de peso 2, 1 de peso 3).
- "dica": uma frase dizendo o caminho, sem entregar a consulta.
Responda SOMENTE com JSON:
{${company ? '' : '"empresa":"","setor":"","montagem":"",'}"pedidos":[{"cliente":"Bia, do financeiro","titulo":"curto","mensagem":"","solucao":"","peso":1,"dica":""}]}`

/** Cartas boas: escolhe 1 de 3 a cada 3 entregas no turno. */
export type PerkId = 'tempo' | 'espiar' | 'escudo' | 'cafe' | 'vida' | 'dobro' | 'calma' | 'gorjeta'
export const PERKS: Record<PerkId, { name: string; text: string; from: string; to: string }> = {
  tempo: { name: 'Hora extra', text: '+45 s em todos os prazos.', from: '#38bdf8', to: '#0b5cad' },
  espiar: { name: 'Espiadinha', text: '2 vezes: vê a 1ª linha do resultado esperado.', from: '#a78bfa', to: '#6d28d9' },
  escudo: { name: 'Escudo', text: 'O próximo erro ou atraso não zera o combo.', from: '#34d399', to: '#047857' },
  cafe: { name: 'Café forte', text: 'Congela os prazos por 60 s.', from: '#fbbf24', to: '#b45309' },
  vida: { name: 'Cliente paciente', text: '+1 vida (até 5).', from: '#fb7185', to: '#be123c' },
  dobro: { name: 'Embalo', text: 'O combo sobe de 2 em 2 nas próximas 3 entregas.', from: '#f472b6', to: '#a21caf' },
  calma: { name: 'Fila calma', text: 'Pedidos chegam 25% mais devagar.', from: '#5eead4', to: '#0f766e' },
  gorjeta: { name: 'Gorjeta', text: '+30% de pontos nas próximas 3 entregas.', from: '#fde047', to: '#ca8a04' },
}
export const PERK_IDS = Object.keys(PERKS) as PerkId[]

export type TurnoMods = { extraMs: number; peeks: number; shield: number; frozenMs: number; lives: number; doubleLeft: number; calm: number; tipLeft: number }
export const START_MODS: TurnoMods = { extraMs: 0, peeks: 0, shield: 0, frozenMs: 0, lives: 3, doubleLeft: 0, calm: 0, tipLeft: 0 }

export function applyPerk(m: TurnoMods, p: PerkId): TurnoMods {
  switch (p) {
    case 'tempo':
      return { ...m, extraMs: m.extraMs + 45_000 }
    case 'espiar':
      return { ...m, peeks: m.peeks + 2 }
    case 'escudo':
      return { ...m, shield: m.shield + 1 }
    case 'cafe':
      return { ...m, frozenMs: m.frozenMs + 60_000 }
    case 'vida':
      return { ...m, lives: Math.min(5, m.lives + 1) }
    case 'dobro':
      return { ...m, doubleLeft: m.doubleLeft + 3 }
    case 'calma':
      return { ...m, calm: Math.min(2, m.calm + 1) }
    case 'gorjeta':
      return { ...m, tipLeft: m.tipLeft + 3 }
  }
}

/** 3 cartas diferentes; "vida" só aparece se ainda cabe. */
export function drawPerks(m: TurnoMods, rnd: () => number = Math.random): PerkId[] {
  const pool = PERK_IDS.filter((p) => !(p === 'vida' && m.lives >= 5) && !(p === 'calma' && m.calm >= 2))
  const out: PerkId[] = []
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0])
  return out
}

/** Prazo de um pedido (ms): cresce com o peso e encurta a cada onda. */
export function deadlineMs(peso: number, wave: number, extraMs = 0): number {
  const base = peso === 3 ? 390_000 : peso === 2 ? 300_000 : 210_000
  return Math.round(base * Math.pow(0.92, Math.max(0, wave - 1))) + extraMs
}

/** Intervalo até o próximo pedido chegar (ms). */
export function arrivalMs(wave: number, calm = 0): number {
  return Math.max(35_000, Math.round(75_000 * Math.pow(0.86, Math.max(0, wave - 1)))) * (1 + 0.25 * calm)
}

export const comboMult = (combo: number) => Math.min(3, 1 + 0.25 * combo)

/** Pontos de uma entrega certa. */
export function deliveryPoints(o: { peso: number; level: ArcLevel; combo: number; leftMs: number; totalMs: number; tip?: boolean }): number {
  const base = 100 * o.peso * ARC_LEVELS[o.level].mult * comboMult(o.combo)
  const speed = 50 * o.peso * Math.max(0, Math.min(1, o.leftMs / Math.max(1, o.totalMs)))
  return Math.round((base + speed) * (o.tip ? 1.3 : 1))
}

export const turnoPay = (points: number) => Math.round(points / 5)
/** Turno + Caso pagam no máximo isto por dia (depois só valem pontos e recorde): jogar não pode render mais que estudar. */
export const ARCADE_DAY_CAP = 600
export const capArcadePay = (amount: number, earnedToday: number) => Math.max(0, Math.min(amount, ARCADE_DAY_CAP - earnedToday))
/** Quanto Turno e Caso já pagaram neste dia. */
export const arcadeEarned = (turnos: { day: string; pay: number }[], casos: { day: string; pay: number }[], day: string) =>
  [...turnos, ...casos].filter((r) => r.day === day).reduce((a, r) => a + r.pay, 0)

export type TurnoRun = { at: number; day: string; level: ArcLevel; points: number; deliveries: number; bestCombo: number; pay: number; empresa: string }
export const TURNO_KEY = 'sql-turnos'

export function turnoRecord(runs: TurnoRun[], level?: ArcLevel): number {
  return runs.filter((r) => !level || r.level === level).reduce((m, r) => Math.max(m, r.points), 0)
}

/* ---------------- Caso SQL ---------------- */

export type CasoSuspect = { nome: string; cargo: string; perfil: string }
export type CasoPista = { pergunta: string; solucao: string; achado: string; dica: string }
export type CasoData = { id: string; level: ArcLevel; titulo: string; setor: string; resumo: string; suspeitos: CasoSuspect[]; culpado: string; montagem: string; pistas: CasoPista[]; conclusao: string }

export const casoPrompt = (level: ArcLevel, avoid: string[]) => `Você cria um CASO de detetive resolvido com SQL para um estudante de Engenharia de Dados. É um jogo: ele investiga o banco de uma empresa para descobrir o culpado.
${SQLITE_RULES}
Nível dos comandos: ${ARC_LEVELS[level].name} = ${ARC_LEVELS[level].rule} NUNCA use comando acima desse nível nas soluções.
${avoid.length ? `Não repita estes casos: ${avoid.slice(-15).join('; ')}.` : ''}
Regras:
- Um crime de empresa, sem violência: sumiço de estoque, fraude de reembolso, cliente fantasma, desconto falso, vazamento de cupom, sabotagem de pedidos, ponto batido por outro... Empresa brasileira de ramo variado.
- "resumo": 2 a 3 frases, como um chefe pedindo ajuda. Diga o que aconteceu e quando.
- "suspeitos": 4 pessoas (nome, cargo, perfil curto de 1 frase). Todas aparecem nos dados. Só uma é culpada ("culpado" = nome exato).
- "montagem": CREATE TABLE de 4 a 5 tabelas (funcionários, registros de acesso/movimento, pedidos, pagamentos...) + INSERT com 15 a 30 linhas cada. Os dados têm que contar a história: a prova está escondida no meio de muito registro normal, com pistas falsas que apontam para outro suspeito. Máximo 90 linhas de SQL.
- "pistas": 5 linhas de investigação. Ele investiga LIVRE, em qualquer ordem, com as consultas que quiser; a pista se revela sozinha quando o resultado de qualquer consulta dele mostra os mesmos valores da solução. As 2 primeiras são concretas ("Quem entrou no estoque entre 22h e 6h do dia 12?"); as 3 últimas mais abertas ("Siga o dinheiro: para onde foram os reembolsos dessa pessoa?"). Juntas, apontam o culpado e descartam os outros.
- "solucao" de cada pista: o SELECT que mostra o fato-chave com SÓ as colunas essenciais (nome, data, valor) e de 1 a 6 linhas. Sem colunas calculadas com nome inventado nem formatação (nada de ROUND/printf/concatenar texto): valores crus, como estão nas tabelas ou numa conta simples. "achado": 1 frase do que a pista revela (ele só vê depois de achar). "dica": o caminho (tabelas e filtro), sem entregar.
- "conclusao": 2 frases explicando como as pistas provam o culpado.
Responda SOMENTE com JSON:
{"titulo":"O caso do ...","setor":"","resumo":"","suspeitos":[{"nome":"","cargo":"","perfil":""}],"culpado":"","montagem":"","pistas":[{"pergunta":"","solucao":"","achado":"","dica":""}],"conclusao":""}`

export type CasoProgress = { found: number[]; hints: number[]; wrongAccuse: string[]; notes: string; ms: number; done?: 'resolvido' | 'perdido'; pay?: number }
export const CASO_PAY = 240
/** Cada dica e cada acusação errada somam tempo; a nota só olha o tempo. */
export const CASO_HINT_MS = 3 * 60_000
export const CASO_WRONG_MS = 5 * 60_000
export const casoTime = (p: Pick<CasoProgress, 'ms' | 'hints' | 'wrongAccuse'>) => p.ms + p.hints.length * CASO_HINT_MS + p.wrongAccuse.length * CASO_WRONG_MS

/** Acusar só depois de achar pistas: sem isso dava para chutar e ganhar nota 100 em segundos. */
export const MIN_PISTAS = 3
/**
 * Nota do caso pelo tempo (até 12 min vale 100, cai até 40 em 45 min) menos 10 por pista
 * que ficou sem achar (`total` = pistas do caso; sem ele, só o tempo).
 */
export function casoScore(p: Pick<CasoProgress, 'ms' | 'hints' | 'wrongAccuse'> & { found?: number[] }, total?: number): number {
  const min = casoTime(p) / 60_000
  const time = min <= 12 ? 100 : Math.max(40, Math.round(100 - ((min - 12) / 33) * 60))
  const missing = total ? Math.max(0, total - (p.found?.length ?? 0)) : 0
  return Math.max(10, time - missing * 10)
}
export const casoPayFor = (level: ArcLevel, score: number) => Math.round(CASO_PAY * ARC_LEVELS[level].mult * (score / 100))
export const MAX_ACCUSE = 2

type Cell = string | number | Uint8Array | null
const norm = (c: Cell) => (c == null ? '∅' : typeof c === 'number' ? String(Math.round(c * 100) / 100) : c instanceof Uint8Array ? '[bin]' : String(c).trim().toLowerCase())

/**
 * A consulta dele revelou a pista? Folgado de propósito: vale qualquer ordem, nome de coluna e
 * colunas a mais; basta o resultado ter todos os valores da solução sem despejar a tabela inteira.
 */
export function pistaFound(expected: Cell[][], got: { columns: string[]; rows: Cell[][] }): boolean {
  if (!expected.length || !got.rows.length) return false
  if (got.rows.length > Math.max(20, expected.length * 3)) return false
  // Pista de um valor só (uma contagem, um total): precisa de resposta curta, senão um id qualquer bate
  if (expected.flat().length <= 2 && got.rows.length > 3) return false
  const have = new Set(got.rows.flat().map(norm))
  return expected.every((row) => row.every((c) => have.has(norm(c))))
}

/** Progresso salvo antes da v157 (pistas conferidas uma a uma) vira o formato livre. */
export function upgradeProgress(p: Partial<CasoProgress> & { solved?: number[] }): CasoProgress {
  return { found: p.found ?? p.solved ?? [], hints: Array.isArray(p.hints) ? p.hints : [], wrongAccuse: p.wrongAccuse ?? [], notes: p.notes ?? '', ms: p.ms ?? 0, done: p.done }
}

export type CasoRun = { at: number; day: string; level: ArcLevel; titulo: string; solved: boolean; score: number; pay: number; ms?: number }
export const CASO_KEY = 'sql-casos'

/* ---------------- Auditoria da semana ---------------- */

export type AuditQ = { pergunta: string; solucao: string }
export type AuditData = { id: string; week: string; level: ArcLevel; empresa: string; resumo: string; montagem: string; perguntas: AuditQ[] }

export const auditPrompt = (level: ArcLevel) => `Você cria a AUDITORIA DA SEMANA: o chefão de SQL de um estudante de Engenharia de Dados. Um banco grande e bagunçado e 5 perguntas da diretoria, 30 minutos.
${SQLITE_RULES}
Nível dos comandos: ${ARC_LEVELS[level].name} = ${ARC_LEVELS[level].rule} NUNCA use comando acima desse nível nas soluções.
Regras:
- Empresa brasileira inventada, "resumo" de 2 frases (o que a diretoria desconfia).
- "montagem": 5 a 6 tabelas. As grandes são geradas com WITH RECURSIVE + INSERT ... SELECT (200 a 800 linhas, variando com abs(random()) % N e o contador); junte algumas linhas escritas à mão. Dados SUJOS de propósito: nomes com espaço sobrando e caixa diferente, NULL, duplicados, número como texto, status escrito de jeitos diferentes ("pago", "PAGO", "Pago "). Máximo 70 linhas de SQL.
- A pergunta fala com quem não conhece o banco: chame a empresa de "a empresa" (o banco inteiro é dela, nunca use o nome da empresa como se fosse um valor de coluna), diga o que contar ou listar ("quantos clientes…", "liste cidade e total…") e cite valores exatamente como aparecem no banco.
- "perguntas": 5, da mais fácil para a mais difícil. Cada uma tem uma resposta exata e curta (1 a 10 linhas). A resposta CERTA exige tratar a sujeira (TRIM, LOWER, IS NULL, DISTINCT). Como os dados são aleatórios, a "solucao" é o SELECT que calcula a resposta.
Responda SOMENTE com JSON:
{"empresa":"","resumo":"","montagem":"","perguntas":[{"pergunta":"","solucao":""}]}`

export const AUDIT_MS = 30 * 60_000
export const AUDIT_TRIES = 2
export const AUDIT_PASS = 4
export const AUDIT_PRIZE = 300
export const AUDIT_PER_HIT = 40

export type AuditRun = { at: number; week: string; level: ArcLevel; hits: number; total: number; won: boolean; pay: number }
export const AUDIT_KEY = 'sql-auditorias'

export const auditPayFor = (level: ArcLevel, hits: number, total: number) =>
  Math.round((hits >= Math.min(AUDIT_PASS, total) ? AUDIT_PRIZE : AUDIT_PER_HIT * hits) * ARC_LEVELS[level].mult)

/* ---------------- Carteira ---------------- */

export type ArcPrize = { at: number; amount: number; kind: 'turno' | 'caso' | 'auditoria' }

export function arcadePrizes(turnos: TurnoRun[], casos: CasoRun[], audits: AuditRun[]): ArcPrize[] {
  // Auditoria: só a melhor tentativa da semana paga
  const best = new Map<string, AuditRun>()
  for (const a of audits) if (!best.get(a.week) || best.get(a.week)!.pay < a.pay) best.set(a.week, a)
  return [
    ...turnos.map((r) => ({ at: r.at, amount: r.pay, kind: 'turno' as const })),
    ...casos.map((r) => ({ at: r.at, amount: r.pay, kind: 'caso' as const })),
    ...[...best.values()].map((r) => ({ at: r.at, amount: r.pay, kind: 'auditoria' as const })),
  ].filter((p) => p.amount > 0)
}

/* ---------------- Montagem ---------------- */

/** Nome do suspeito acusado bate com o culpado (sem acento, caixa ou espaço). */
export const sameName = (a: string, b: string) => {
  const n = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
  return n(a) === n(b)
}
