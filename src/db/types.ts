export type AreaId = 'faculdade' | 'ensino' | 'idiomas'

export interface Area {
  id: AreaId
  name: string
  order: number
}

export interface Subject {
  id: string
  areaId: AreaId
  name: string
  color: string // hex
  icon?: string // chave em SUBJECT_ICONS
  weight: number // 1–5
  mandatory: boolean
  deadline?: string // YYYY-MM-DD
  createdAt: number
}

export interface Topic {
  id: string
  subjectId: string
  name: string
  order: number
  done: boolean
  studiedSeconds: number
  /** Quando o tópico foi concluído (inicia as revisões). */
  doneAt?: number
}

export interface Note {
  id: string
  title: string
  subjectId: string
  topicId?: string
  content: string // HTML do editor
  updatedAt: number
  /** Vezes que você escreveu a nota de memória na Recuperação (nota de 0 a 10). */
  recalls?: { at: number; score: number }[]
}

/** Janela de disponibilidade em minutos desde 00:00. */
export interface TimeWindow {
  start: number
  end: number
}

/** 0 = segunda … 6 = domingo */
export type Availability = TimeWindow[][]

export type AreaPercents = Record<AreaId, number>

export interface Week {
  id: string // YYYY-MM-DD da segunda-feira
  percents: AreaPercents
  availability: Availability
  pausedSubjectIds: string[]
  createdAt: number
  /** Revisão semanal feita no check-in seguinte. */
  retro?: WeekRetro
  /** Semana temática: a matéria da semana de cada área (sem isso, a semana é variada). */
  themes?: Partial<Record<AreaId, string>>
  /** Modo flexível: minutos de estudo por dia (seg..dom), sem horário marcado. Sem isso, vale a disponibilidade por horário. */
  dailyMinutes?: number[]
}

export type RetroTag = 'pouco-tempo' | 'cansaco' | 'distracoes' | 'materia-dificil' | 'plano-irreal'

export interface WeekRetro {
  worked: string
  blocked: string
  tags: RetroTag[]
  at: number
}

export type BlockKind = 'study' | 'revisao' | 'compromisso' | 'prova'

export interface Block {
  id: string
  weekId: string
  date: string // YYYY-MM-DD
  start: number // minutos desde 00:00
  end: number
  kind: BlockKind
  subjectId?: string
  topicId?: string
  title?: string
  done: boolean
  studiedSeconds: number
  /** true quando foi gerado pelo planejador (pode ser regerado). */
  auto: boolean
  /** Passou do horário sem ser feito; o conteúdo foi remarcado. */
  missed?: boolean
  /** Bloco sem hora marcada (modo flexível): vale o dia inteiro; start/end só ordenam. */
  flex?: boolean
  /** Questões feitas por fora (livro, lista) neste bloco; 0 = respondeu "não fiz". */
  questions?: number
  /** Quantas dessas questões acertou (opcional). */
  correct?: number
  /** Dia em que o bloco estava antes de ele arrastar para outro dia: o tempo vai junto (o dia de origem não ganha bloco novo no lugar). */
  from?: string
}

export type ReviewRating = 'dificil' | 'ok' | 'facil'

/** Estado da revisão espaçada de um tópico concluído. */
export interface Review {
  topicId: string
  subjectId: string
  due: string // YYYY-MM-DD
  intervalDays: number
  count: number // revisões feitas
  history: { date: string; rating: ReviewRating }[]
  createdAt: number
}

export interface Session {
  id: string
  blockId?: string
  subjectId?: string
  topicId?: string
  startedAt: number
  seconds: number
  /** Sessão guiada: objetivo escrito antes de começar. */
  goal?: string
  /** Sessão guiada: autoavaliação de confiança (1–5) no fim. */
  confidence?: number
  /** Sessão guiada: o que você lembrou de memória ("tela em branco"). */
  recall?: string
  /** Tempo contado sozinho fora do cronômetro (Rush, Código, Banco, Recuperação, Simulado). */
  source?: ActivitySource
  /** Assuntos vistos nesse tempo (ex.: tópicos das questões do Rush), para o calendário mostrar o que foi estudado. */
  topics?: string[]
}

export type ActivitySource = 'rush' | 'simulado' | 'codigo' | 'banco' | 'recuperacao' | 'ingles' | 'duvida'

/** Estado pequeno que precisa ser igual em todo aparelho (Rush, maestria, duelo...). */
export interface KV {
  id: string
  v: unknown
  /** Quando foi salvo (vence o mais novo). */
  u: number
}

export interface Settings {
  id: 'main'
  blockMinutes: number
  minBlockMinutes: number
  maxBlockMinutes: number
  breakMinutes: number
  maxSameSubjectInRow: number
  defaultAvailability: Availability
  /** Como planejar: horas por dia (padrão) ou horários fixos. */
  scheduleMode?: 'horas' | 'horarios'
  /** Últimos minutos por dia usados no modo de horas (seg..dom). */
  defaultDailyMinutes?: number[]
  lastPercents: AreaPercents
  userName?: string
  /** Carteira: o que a Mendi está vestindo e o tema do editor. */
  outfit?: Partial<Record<'chapeu' | 'oculos' | 'pescoco' | 'roupa', string>>
  editorTheme?: string
  /** Itens da mesa guardados (comprados mas escondidos). */
  deskHidden?: string[]
  /** Loja: o que está em uso em cada slot (cursor, efeito de vitória, cor do site...). */
  equip?: Record<string, string>
  /** Duração de um bloco de revisão (min). */
  reviewMinutes?: number
  /** Fatia máxima da semana para revisões (0–1). */
  maxReviewShare?: number
  /** Sessão guiada: minutos de foco e de pausa por ciclo. */
  focusMinutes?: number
  focusPauseMinutes?: number
  /** Versão dos conteúdos padrão já aplicada. */
  seedVersion?: number
  /** Mendi dá boas-vindas ao abrir o site (padrão: sim). */
  mascotWelcome?: boolean
  /** Preferência: semanas temáticas (uma matéria por área). Padrão: sim. */
  themeWeeks?: boolean
  /** Meta de questões por dia (padrão 20). */
  dailyGoal?: number
  /** Prova alvo (ex.: ENEM, Fuvest) para a IA imitar o estilo. */
  targetExam?: string
  /** Matéria que o Código e o Banco alimentam (tempo e maestria). Vazio: adivinha pelo nome. */
  codeSubjectId?: string
  sqlSubjectId?: string
}

export interface TimerState {
  id: 'timer'
  blockId?: string
  subjectId?: string
  topicId?: string
  label: string
  startedAt: number | null // ms; null = pausado
  accumulated: number // segundos acumulados antes do último start
  /** Pausado sozinho porque você saiu (ms em que parou de contar); volta sozinho quando você mexe. */
  autoPaused?: number
}

/** Posição salva de um nó no mapa mental (id do nó: "s:<id>", "t:<id>", "n:<id>"). */
export interface MapPosition {
  id: string
  x: number
  y: number
}

/** Ligação criada à mão no mapa mental. */
export interface MapLink {
  id: string
  source: string
  target: string
  createdAt: number
}

export interface UnlockedAchievement {
  id: string
  unlockedAt: number
}

/** Flashcard com revisão espaçada própria. */
export interface Flashcard {
  id: string
  subjectId: string
  topicId?: string
  noteId?: string
  front: string
  back: string
  source: 'manual' | 'ia'
  createdAt: number
  due: string // YYYY-MM-DD
  intervalDays: number
  count: number
  history: { date: string; rating: ReviewRating }[]
}

// ---------- Desafios ----------

export type ChallengeItem =
  | { type: 'multipla'; question: string; options: string[]; correct: number; explanation?: string }
  | { type: 'vf'; statement: string; answer: boolean; explanation?: string }
  | { type: 'aberta'; question: string; expected: string }
  | { type: 'explique'; prompt: string; keyPoints: string[] }
  | { type: 'lacunas'; text: string; answers: string[] }

export interface ChallengeResult {
  /** 0–1 */
  score: number
  correct: boolean
  feedback?: string
  missing?: string[]
  /** Você contestou a correção (sai da nota). */
  contested?: boolean
}

export interface Challenge {
  id: string
  subjectId: string
  topicId?: string
  origin: 'bloco' | 'revisao' | 'demanda' | 'questoes'
  /** Lista de questões: o que foi pedido (pedido livre, dificuldade). */
  request?: string
  fromNotes: boolean
  createdAt: number
  items: ChallengeItem[]
  /** Resposta do estudante por item (texto, índice, V/F ou lista de lacunas). */
  answers: (string | number | boolean | string[] | null)[]
  results: ChallengeResult[]
  /** Nota final 0–1 (sem os itens contestados). */
  score: number
}

// ---------- Caderno de erros ----------

export type ErrorReason = 'nao-sabia' | 'confundi' | 'desatencao' | 'tempo'
export type WritingCategory = 'crase' | 'virgula' | 'concordancia' | 'regencia' | 'acentuacao' | 'ortografia' | 'pontuacao' | 'colocacao' | 'outro'

export interface ErrorEntry {
  id: string
  source: 'desafio' | 'questoes' | 'flashcard' | 'escrita' | 'rush' | 'simulado' | 'codigo' | 'banco'
  subjectId?: string
  topicId?: string
  question: string
  yourAnswer: string
  correctAnswer: string
  explanation?: string
  /** Só no treino de escrita. */
  category?: WritingCategory
  reason?: ErrorReason
  /** Conceito da questão (Rush, Simulado), para agrupar os erros. */
  concept?: string
  /** Quantas vezes errou esse mesmo conceito (o Rush junta numa entrada só). */
  misses?: number
  createdAt: number
  due: string // YYYY-MM-DD
  /** Acertos seguidos; com 2, o erro é resolvido. */
  streak: number
  resolved: boolean
  history: { date: string; ok: boolean }[]
  /** Questão inteira (Rush/Simulado), para revisar com alternativas de verdade. */
  rq?: StoredQ
}

/** Questão guardada no erro. */
export interface StoredQ {
  enunciado: string
  alternativas: string[]
  correta: number | null
  erros: string[]
  gabarito: string
  resolucao: string
  ideia: string
  tipo?: 'conta' | 'teoria'
  conceito?: string
  topico?: string
  dificuldade?: number
}

export interface WritingDeviation {
  excerpt: string
  correction: string
  category: WritingCategory
  explanation: string
}

export interface Writing {
  id: string
  theme: string
  text: string
  createdAt: number
  summary?: string
  strengths?: string[]
  deviations: WritingDeviation[]
}

/** Questões feitas fora dos blocos: no Rush (somadas por dia/matéria/tópico) ou extras registradas à mão. */
export interface Practice {
  id: string
  date: string // YYYY-MM-DD
  source: 'rush' | 'extra' | 'simulado'
  subjectId?: string
  topicId?: string
  done: number
  /** Acertos (o Rush sempre sabe; nas extras é opcional). */
  correct?: number
  note?: string
  createdAt: number
}

/** Desafio de programação (aba Código das Questões). */
/** Entrega que conta para a carreira (cargo na hora da entrega e nota de 0 a 10). */
export interface CareerMark {
  role: string
  score: number
  at: number
  /** Tema da entrega (conta para "temas diferentes"). */
  topic?: string
  /** Viu a solução: entra na média com 0 e não conta como entrega. */
  fail?: boolean
  /** Calculado (não salvo): tarefa de projeto do Empresarial ainda sem nota final; conta como entrega mas fica fora da média. */
  pending?: boolean
  /** Empresarial: tempo trabalhando no pedido (só com você presente). Demorar corta o salário do pedido (`slowFactor`). */
  ms?: number
}

/** Prova de promoção: 3 tarefas do cargo de cima, 60 min, precisa resolver todas. */
export interface CareerExam {
  id: string
  track: 'codigo' | 'banco'
  /** Cargo de quem fez a prova (e o que tentou). */
  role: string
  next: string
  at: number
  solved: number
  total: number
  seconds: number
  passed: boolean
}

type TestCase = { args: unknown[]; expected: unknown }

export interface CodeChallenge {
  id: string
  createdAt: number
  lang: 'python' | 'javascript'
  level: string
  /** Tema escolhido (para achar seus pontos fracos). */
  topic?: string
  title: string
  statement: string
  examples: { input: string; output: string }[]
  hint?: string
  solution?: string
  fn?: string
  tests?: { args: unknown[]; expected: unknown }[]
  code: string
  solved: boolean
  attempts: number
  feedback?: string
  /** Quando foi resolvido (conta para o obrigatório do dia). */
  solvedAt?: number
  /** Testes do QA que você não vê (a entrega roda todos). */
  hidden?: TestCase[]
  /** Regra que o enunciado não conta: só sabe quem perguntar. */
  hiddenRule?: string
  /** Quem fez o pedido (responde as perguntas e muda o pedido). */
  requester?: { name: string; role: string }
  qa?: { q: string; a: string }[]
  /** Pedido que muda depois da primeira entrega aprovada. */
  change?: { message: string; tests: TestCase[]; hidden: TestCase[]; solution: string }
  changed?: boolean
  /** Biblioteca interna da empresa: código que roda junto e a documentação que você lê. */
  library?: { code: string; docs: { sig: string; doc: string }[] }
  /** Estimativa de tempo (min) e quando começou a contar. */
  estimateMin?: number
  /** Café comprado: +10 min no prazo. */
  coffee?: boolean
  /** Trocada por outra (paga na loja): não fica mais em andamento. */
  dropped?: boolean
  startedAt?: number
  /** Entregas que voltaram do QA. */
  failedDeliveries?: number
  usedHint?: boolean
  /** Dicas em degraus (da mais leve à mais forte) e quantas ele abriu (v163). */
  hints?: string[]
  usedHints?: number
  /** Cartão "Novo: COMANDO" (iniciante). */
  newConcept?: { name: string; text: string; example: string }
  sawSolution?: boolean
  career?: CareerMark
}

/** Desafio do modo Banco de dados: um banco pronto (SQLite no navegador) e uma tarefa em SQL. */
export interface SqlChallenge {
  id: string
  createdAt: number
  level: string
  topic: string
  title: string
  statement: string
  /** consulta = o resultado do último SELECT vale; alteracao = confere o banco depois (INSERT, UPDATE, CREATE...). */
  kind: 'consulta' | 'alteracao'
  /** SQL que cria e preenche o banco. */
  setup: string
  solution: string
  /** Para "alteracao": SELECT que mostra se o banco ficou certo. */
  check?: string
  hint?: string
  /** Dicas em 3 níveis: direção, qual cláusula, metade da consulta. */
  /** Cartão "Novo: COMANDO" (iniciante). */
  newConcept?: { name: string; text: string; example: string }
  hints?: string[]
  code: string
  solved: boolean
  solvedAt?: number
  /** Outros jeitos certos de escrever (conferidos no banco). */
  alternatives?: { label: string; sql: string }[]
  /** Pipeline: SELECT que extrai as linhas e a solução em Python (def transformar). */
  pipeline?: { extract: string; py: string }
  attempts: number
  feedback?: string
  usedHints?: number
  sawSolution?: boolean
  career?: CareerMark
}

/** Pedido do gerente no modo Empresarial de banco de dados. */
export interface SqlTask {
  id: string
  title: string
  /** relatorio = consulta; correcao = consertar dados; estrutura = mudar tabelas; incidente = algo quebrou e precisa recuperar. */
  kind: 'relatorio' | 'correcao' | 'estrutura' | 'incidente'
  message: string
  answer: 'consulta' | 'alteracao'
  /** SQL que muda a empresa antes deste pedido (ex.: chegou uma tabela nova). */
  patch?: string
  solution: string
  check?: string
  hint?: string
  /** Comando que aparece pela primeira vez no projeto, explicado (Estagiário e Júnior). */
  concept?: { name: string; text: string; example: string }
  /** Foco sorteado para este pedido no roteiro do projeto (`FOCUS` em sqlOffice.ts). */
  focus?: string
  /** Carta "Só 3 execuções": quantas vezes já rodou. */
  runs?: number
  code: string
  done: boolean
  doneAt?: number
  attempts: number
  /** Conversa com o gerente: entregas e respostas. */
  log: { at: number; who: 'gerente' | 'voce'; text: string; ok?: boolean }[]
  career?: CareerMark
}

/** Pedido extra de uma carta de maldição (urgente ou bug que volta). */
export interface SideTask {
  /** Índice do pedido em que aparece. */
  at: number
  title: string
  message: string
  /** Banco: SQL de referência. Código: nome da função e testes. */
  solution?: string
  fn?: string
  tests?: { args: unknown[]; expected: unknown }[]
  code?: string
  shownAt?: number
  /** Resolvido (pago). */
  paidAt?: number
  /** Passou do tempo ou desistiu. */
  failedAt?: number
  /** Bug que volta: o SQL dele aguentou sozinho. */
  held?: boolean
}

/** Projeto do modo Empresarial de banco: uma empresa inventada com um banco que muda a cada pedido. */
export interface SqlProject {
  id: string
  createdAt: number
  level: string
  company: string
  sector: string
  pitch: string
  manager: { name: string; role: string; gender?: 'm' | 'f' }
  /** Banco inicial da empresa. */
  setup: string
  tasks: SqlTask[]
  current: number
  finishedAt?: number
  /** Dificuldade escolhida no medidor (1 Normal … 5 Impossível); paga mais (`HEAT` em lib/heat.ts). */
  heat?: number
  /** Cartas de maldição sorteadas ao pegar o projeto (`CURSES` em lib/curses.ts). */
  curses?: string[]
  /** Carta "Urgente!": pedido que interrompe o pedido `at`. */
  urgent?: SideTask
  /** Carta "Bug que volta": dado novo que reabre o pedido `of` quando o pedido `at` chega. */
  comeback?: SideTask & { of: number; data: string }

  /** Avaliação final da Mendi (o SQL de todos os pedidos). */
  grade?: number
  verdict?: string
  tips?: string[]
  scores?: { clareza: number; eficiencia: number; seguranca: number; testes: number }
}

/** Tarefa do modo Empresarial: uma ordem do gerente dentro do projeto. */
export interface OfficeTask {
  id: string
  title: string
  /** refatorar = deixar legível sem mudar o resultado; testes = escrever os testes; otimizar = ficar rápido; revisao = revisar o código de um colega. */
  kind: 'nova' | 'bug' | 'melhoria' | 'refatorar' | 'testes' | 'otimizar' | 'revisao'
  message: string
  criteria: string[]
  /** Código que entra no arquivo quando a tarefa começa (função pela metade, código com defeito...). */
  patch?: string
  patched?: boolean
  fn?: string
  tests?: { args: unknown[]; expected: unknown }[]
  hint?: string
  done: boolean
  attempts: number
  feedback?: { ok: boolean; summary: string; points: string[]; next: string; criteria?: boolean[]; extra?: string; usedConcept?: boolean }
  /** Conversa da tarefa com o gerente, em ordem. */
  log?: OfficeLog[]
  /** Histórico das revisões (para o gerente não mudar de ideia entre uma entrega e outra). */
  reviews?: { ok: boolean; summary: string; points: string[] }[]
  qa?: { q: string; a: string }[]
  /** Conceito do banco que a tarefa usa: apresentado pelo nome (novo) ou cobrado sem aviso (revisão). */
  concept?: string
  conceptKind?: 'novo' | 'revisao'
  /** Quando a tarefa chegou (para o tempo na tela de entrega). */
  startedAt?: number
  career?: CareerMark
}

export type OfficeLog =
  | { t: 'entrega'; at: number; n: number }
  | { t: 'revisao'; at: number; ok: boolean; fala: string; problemas: string[]; extra?: string; mood: 'feliz' | 'chateado' | 'bravo'; concept?: { name: string; kind: 'novo' | 'revisao'; used: boolean } }
  | { t: 'pergunta' | 'resposta' | 'dica'; at: number; text: string }

/** Projeto do modo Empresarial: uma empresa inventada, um arquivo que cresce e uma fila de tarefas. */
export interface OfficeProject {
  id: string
  createdAt: number
  lang: 'python' | 'javascript'
  level: string
  sector: string
  company: string
  product: string
  pitch: string
  manager: { name: string; role: string; gender?: 'm' | 'f' }
  fileName: string
  code: string
  tasks: OfficeTask[]
  current: number
  finishedAt?: number
  /** Dificuldade escolhida no medidor (1 Normal … 5 Impossível); paga mais (`HEAT` em lib/heat.ts). */
  heat?: number
  /** Cartas de maldição sorteadas ao pegar o projeto (`CURSES` em lib/curses.ts). */
  curses?: string[]
  /** Carta "Urgente!": pedido que interrompe o pedido `at`. */
  urgent?: SideTask

  grade?: number
  verdict?: string
  tips?: string[]
  /** Notas por critério na avaliação final (0 a 10). */
  scores?: { clareza: number; bordas: number; organizacao: number; testes: number }
}

/** Código revisado pela Mendi e aprovado (biblioteca do "Meu código"). */
export interface CodeReview {
  id: string
  createdAt: number
  lang: 'python' | 'javascript'
  goal: string
  code: string
  grade: number
  verdict: string
  tips: string[]
  capiCode?: string
}

/** Movimento da carteira do modo carreira (compras e poupança). Os ganhos vêm das entregas. */
export interface WalletEvent {
  id: string
  at: number
  /** venda = brechó (devolve metade do preço e tira o item da coleção). */
  kind: 'compra' | 'deposito' | 'saque' | 'venda'
  amount: number
  item?: string
  /** Folga: o dia protegido (AAAA-MM-DD). Café e troca: a tarefa. */
  day?: string
  ref?: string
}

/** Inglês: frase que você não soube dizer (ou errou) e volta para lembrar, na agenda das revisões. */
/** Como uma frase em inglês soa na fala real, escrito para um brasileiro ler em voz alta. */
export interface EnSound {
  /** Escrita aproximada com letras do português; sílaba forte em MAIÚSCULAS. */
  say: string
  /** Onde a fala real foge da escrita (reduções, ligações, letra muda). */
  links?: { written: string; spoken: string; tip?: string }[]
}

export interface EnPhrase {
  id: string
  /** O que você queria dizer (português). */
  pt: string
  /** Como se diz (inglês natural). */
  en: string
  /** Outras formas aceitas. */
  alts?: string[]
  /** Pedaço útil ou dica curta. */
  tip?: string
  source: 'traducao' | 'fala' | 'ponte' | 'nivel' | 'manual' | 'pedaco' | 'conversa' | 'reconto' | 'erros' | 'retrato' | 'codigo' | 'aula'
  /** Como se fala de verdade (vem da IA junto com a correção). */
  say?: EnSound
  createdAt: number
  due: string
  intervalDays: number
  count: number
  history: { date: string; rating: ReviewRating }[]
}

/**
 * treino = rodada de 10 min; eco = Repita comigo; sons = sons que o brasileiro erra; escuta = ditado de ouvido;
 * conversa = conversa encenada; reconto = Conte de novo; pedacos = pedaços prontos; erros = treino dos erros da semana;
 * retrato = fala do mês (comparada com a de 30 dias atrás); codigo = explicar o próprio código em inglês.
 */
export type EnKind = 'jogos' | 'treino' | 'gramatica' | 'traducao' | 'fala' | 'frases' | 'ponte' | 'nivel' | 'fora' | 'eco' | 'sons' | 'escuta' | 'conversa' | 'reconto' | 'pedacos' | 'erros' | 'retrato' | 'codigo' | 'aula'

/** Um erro anotado (kv en-erros): tipo de erro de gramática ou som (som:th) para o resumo da semana. */
export interface EnError {
  /** AAAA-MM-DD */
  d: string
  /** Tipo (ERR_TIPOS) ou som:ID (SOUNDS). */
  t: string
  /** O que ele disse (ou o que o ditado ouviu). */
  de: string
  /** Como fica (ou a palavra que era). */
  para: string
  /** Motivo curto. */
  p?: string
  /** O que ele queria dizer, em português (v164). */
  pt?: string
}

/** Números de um tipo de exercício num dia. */
export interface EnStat {
  /** Tempo gasto (no "fora": o tempo informado). */
  seconds: number
  /** Frases tentadas / rodadas do treino. */
  items?: number
  correct?: number
  /** Vezes que travou (não soube, pausa longa). */
  stuck?: number
  /** Palavras faladas na fala de 1 minuto. */
  words?: number
  /** Segundos falando (para palavras por minuto). */
  speakSeconds?: number
}

/** Inglês: um registro por dia (cada tipo soma ao longo do dia; poucos registros na nuvem). */
export interface EnDay {
  /** AAAA-MM-DD */
  id: string
  k: Partial<Record<Exclude<EnKind, 'fora'>, EnStat>>
  /** Inglês de fora do app: segundos por tipo (série, vídeo, podcast...). */
  fora?: Record<string, number>
}

/** Visão "achatada" de um dia (não é guardada assim). */
export interface EnLog extends EnStat {
  date: string
  kind: EnKind
  what?: string
}
