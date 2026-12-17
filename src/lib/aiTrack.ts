/**
 * Trilha de IA: matéria "Desenvolvimento de IA" com tópicos em degraus.
 * O Rush puxa só o degrau aberto (e o que ficou fraco nos de trás); o próximo
 * abre quando a força média do degrau chega a STEP_PASS e todo tópico já foi estudado.
 */

export const AI_SUBJECT_ID = 'trilha-ia'
export const AI_SUBJECT_NAME = 'Desenvolvimento de IA'
export const AI_COLOR = '#7c4dff'
export const STEP_PASS = 60
/** Tópico de degrau já passado que volta para o Rush quando cai abaixo disto. */
export const STEP_RECALL = 45

export interface AiStep {
  id: string
  name: string
  short: string
  topics: { slug: string; name: string }[]
}

export const AI_STEPS: AiStep[] = [
  {
    id: 'base',
    name: 'Base',
    short: 'Python e a matemática que a IA usa',
    topics: [
      { slug: 'python-dados', name: 'Python para dados (listas, dicionários, funções)' },
      { slug: 'vetores', name: 'Vetores e produto escalar' },
      { slug: 'matrizes', name: 'Matrizes e multiplicação de matrizes' },
      { slug: 'derivada', name: 'Derivada e inclinação (a ideia)' },
      { slug: 'probabilidade', name: 'Probabilidade e média/desvio padrão' },
    ],
  },
  {
    id: 'ml',
    name: 'Machine learning',
    short: 'Ensinar a máquina com dados',
    topics: [
      { slug: 'o-que-e-ml', name: 'O que é aprender com dados (features, rótulo, modelo)' },
      { slug: 'regressao', name: 'Regressão linear e erro quadrático' },
      { slug: 'gradiente', name: 'Gradiente descendente e taxa de aprendizado' },
      { slug: 'classificacao', name: 'Classificação e regressão logística' },
      { slug: 'knn-arvores', name: 'k-NN e árvores de decisão' },
      { slug: 'treino-teste', name: 'Treino, validação, teste e overfitting' },
      { slug: 'metricas', name: 'Métricas: acurácia, precisão, recall, F1' },
    ],
  },
  {
    id: 'redes',
    name: 'Redes neurais',
    short: 'Do neurônio ao backpropagation',
    topics: [
      { slug: 'perceptron', name: 'Neurônio artificial e perceptron' },
      { slug: 'ativacao', name: 'Funções de ativação (sigmoid, ReLU, softmax)' },
      { slug: 'camadas', name: 'Redes com camadas e forward pass' },
      { slug: 'backprop', name: 'Função de perda e backpropagation' },
      { slug: 'treinamento', name: 'Épocas, lotes e regularização' },
      { slug: 'embeddings', name: 'Embeddings e similaridade de cosseno' },
    ],
  },
  {
    id: 'llm',
    name: 'Modelos de linguagem',
    short: 'Como funcionam o ChatGPT e o Claude',
    topics: [
      { slug: 'tokens', name: 'Tokens e tokenização' },
      { slug: 'atencao', name: 'Atenção e transformer' },
      { slug: 'geracao', name: 'Como um LLM gera texto (próximo token, temperatura)' },
      { slug: 'prompt', name: 'Engenharia de prompt' },
      { slug: 'rag', name: 'RAG: busca em documentos + LLM' },
      { slug: 'fine-tuning', name: 'Ajuste fino (fine-tuning)' },
      { slug: 'agentes', name: 'Agentes e uso de ferramentas' },
    ],
  },
  {
    id: 'projeto',
    name: 'Projeto (TCC)',
    short: 'Do problema ao modelo apresentado',
    topics: [
      { slug: 'problema', name: 'Escolher o problema e o tipo de modelo' },
      { slug: 'dados', name: 'Coletar, limpar e rotular dados' },
      { slug: 'baseline', name: 'Baseline e comparação de modelos' },
      { slug: 'avaliacao', name: 'Avaliar e analisar os erros do modelo' },
      { slug: 'etica', name: 'Viés, privacidade e ética em IA' },
      { slug: 'deploy', name: 'Colocar no ar (API) e apresentar' },
    ],
  },
]

export const aiTopicId = (slug: string) => `${AI_SUBJECT_ID}-${slug}`

/** Nível que vai para o prompt do Rush. */
export const AI_LEVEL =
  'INICIANTE em IA (faculdade de computação, nunca estudou IA; trilha para o TCC). Linguagem do dia a dia: todo termo técnico é explicado no próprio enunciado em poucas palavras; nada de notação com letras (X, W, θ, matrizes simbólicas), use palavras e exemplos concretos com números pequenos (ex.: 3 alunos, notas 6 e 8); uma ideia por questão; enunciado curto; alternativas simples. Comece pelo "para que serve" e pela intuição antes da fórmula.'
/** Texto antigo do nível (Rush em andamento é atualizado ao abrir). */
export const AI_LEVEL_OLD = 'faculdade de computação, trilha para desenvolver uma IA no TCC'
/** Dificuldade máxima das questões da trilha no Rush (ele achou difícil demais). */
export const AI_MAX_DIF = 3

export interface StepState {
  step: AiStep
  index: number
  /** Força média do degrau (tópico nunca estudado = 0). */
  avg: number
  studied: number
  firm: number
  passed: boolean
  open: boolean
}

/**
 * Situação dos degraus pela força de cada tópico (undefined = nunca estudado).
 * Um degrau passa com média ≥ STEP_PASS e todos os tópicos estudados; o primeiro que não passou é o atual.
 */
export function trackState(strength: (topicId: string) => number | undefined): { steps: StepState[]; current: number } {
  let current = -1
  const steps = AI_STEPS.map((step, index) => {
    const vals = step.topics.map((t) => strength(aiTopicId(t.slug)))
    const studied = vals.filter((v) => v !== undefined).length
    const avg = Math.round(vals.reduce<number>((a, v) => a + (v ?? 0), 0) / vals.length)
    const firm = vals.filter((v) => (v ?? 0) >= STEP_PASS).length
    const passed = studied === vals.length && avg >= STEP_PASS
    if (!passed && current < 0) current = index
    return { step, index, avg, studied, firm, passed, open: false }
  })
  if (current < 0) current = AI_STEPS.length - 1
  steps.forEach((s) => (s.open = s.index <= current))
  return { steps, current }
}

/** Tópicos do Rush: o degrau atual inteiro + os dos degraus passados que ficaram fracos. */
export function rushTopics(strength: (topicId: string) => number | undefined, current: number): string[] {
  const now = AI_STEPS[current].topics.map((t) => aiTopicId(t.slug))
  const back = AI_STEPS.slice(0, current)
    .flatMap((s) => s.topics.map((t) => aiTopicId(t.slug)))
    .filter((id) => (strength(id) ?? 0) < STEP_RECALL)
  return [...now, ...back]
}
