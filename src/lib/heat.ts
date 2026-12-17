/*
 * Medidor de dificuldade do Empresarial (código e banco): 1 Normal … 5 Impossível.
 * NUNCA sobe o nível técnico do cargo: o difícil vem do jeito de pedir (nomes trocados,
 * gerente confuso, tabela sem nome, dado sujo, pedido maior, critério que ninguém escreveu).
 * Paga mais: +20% a +100% no salário de cada entrega e no bônus do projeto.
 */

export type HeatLevel = 1 | 2 | 3 | 4 | 5

export interface HeatInfo {
  lv: HeatLevel
  name: string
  /** Frase curta embaixo do medidor. */
  tag: string
  /** Quanto a mais no salário (0,2 = +20%). */
  bonus: number
  color: string
  from: string
  to: string
}

export const HEAT: HeatInfo[] = [
  { lv: 1, name: 'Normal', tag: 'Um dia tranquilo no escritório.', bonus: 0, color: '#22a06b', from: '#38bdf8', to: '#0b5cad' },
  { lv: 2, name: 'Corrido', tag: 'Pedido maior, chefe com pressa.', bonus: 0.2, color: '#d9a400', from: '#fbbf24', to: '#d97706' },
  { lv: 3, name: 'Pressão', tag: 'Ninguém fala o nome da tabela.', bonus: 0.45, color: '#ea6a12', from: '#fb923c', to: '#c2410c' },
  { lv: 4, name: 'Caos', tag: 'Chefe muda de ideia no meio da frase.', bonus: 0.7, color: '#e0322b', from: '#f87171', to: '#b91c1c' },
  { lv: 5, name: 'Impossível', tag: 'Só o exemplo do resultado. Descubra a regra.', bonus: 1, color: '#9f1239', from: '#ef4444', to: '#4c0519' },
]

export const heatOf = (h: number | undefined): HeatInfo => HEAT[Math.max(1, Math.min(5, Math.round(h ?? 1))) - 1]
export const clampHeat = (h: unknown): HeatLevel => heatOf(Number(h) || 1).lv

/** Salário com o adicional da dificuldade. */
export const heatPay = (base: number, h: number | undefined) => Math.round(base * (1 + heatOf(h).bonus))

/** kv com a última dificuldade escolhida em cada trilha. */
/** Demora no pedido: até 20 min recebe tudo; depois cai até a metade em 1 h (e para aí). */
export const SLOW_FREE_MIN = 20
export const SLOW_HALF_MIN = 60
/** Carta "Prazo pela metade": 10 min sem corte, metade em 30 min. */
export const slowLimits = (short = false) => (short ? { free: SLOW_FREE_MIN / 2, half: SLOW_HALF_MIN / 2 } : { free: SLOW_FREE_MIN, half: SLOW_HALF_MIN })
export function slowFactor(ms: number | undefined, short = false): number {
  const m = (ms ?? 0) / 60_000
  const { free, half } = slowLimits(short)
  if (m <= free) return 1
  if (m >= half) return 0.5
  return 1 - (0.5 * (m - free)) / (half - free)
}

export const HEAT_KEY = 'empresarial-dificuldade'
export type HeatPrefs = { codigo?: number; banco?: number }

/* ---------------- Critérios escondidos (Código) ---------------- */

/** Quantos critérios o gerente "escreveu" (o resto ele cobra mesmo assim; aparece quando você erra). */
export function shownCriteria(total: number, h: number | undefined): number {
  const lv = heatOf(h).lv
  if (lv <= 2 || total <= 1) return total
  if (lv === 3) return total - 1
  if (lv === 4) return Math.ceil(total / 2)
  return 0
}
/** Quantos exemplos aparecem (no caos o gerente manda menos). */
export const shownExamples = (h: number | undefined) => [4, 4, 3, 2, 1][heatOf(h).lv - 1]

/* ---------------- Regras para a IA ---------------- */

const GUARD = `As regras do NÍVEL DE CAOS valem MAIS que as regras de jeito de escrever do cargo (tamanho do pedido, dizer o nome da coluna, mensagem curta e clara), mas NUNCA liberam comando ou recurso proibido.
TRAVA DE NÍVEL (mais importante que tudo do NÍVEL DE CAOS): a dificuldade NÃO sobe o nível técnico. Só use comandos e recursos que as regras do cargo deixam. O difícil vem do jeito de pedir, dos nomes, das pessoas e dos dados, nunca de matéria nova. Tudo continua tendo UMA resposta certa que dá para descobrir com o que está na tela (tabelas, dados, arquivo, mensagem).`

const SQL_RULES: Record<HeatLevel, string> = {
  1: '',
  2: `NÍVEL DE CAOS 2/5 (Corrido):
- Pedidos MAIORES: cada pedido junta 2 coisas ligadas (ex.: filtrar e ordenar, contar e renomear a coluna com AS), mesmo no Estagiário (sempre com comandos permitidos).
- Mais 1 tabela no banco que um ou outro pedido usa.
- O(a) gerente escreve apressado(a), informal, com abreviação ("vlw", "pfv", "rapidão") e pede o formato da saída (ordem, nome das colunas).
- Colunas com nomes de sistema de verdade, abreviados: dt_cadastro, vl_total, qtd, id_cli.`,
  3: `NÍVEL DE CAOS 3/5 (Pressão):
- Tudo do nível 2.
- O(a) gerente NUNCA diz o nome da tabela nem da coluna: usa o nome de negócio ("a galera do pós-venda", "o pessoal que cancelou", "o faturamento"), e ele tem que achar no esquema qual tabela/coluna é.
- Colunas com nome que engana: status com códigos ('A', 'I', 'C'), valor guardado em centavos, data como texto.
- Dados sujos de propósito: espaços sobrando, maiúscula/minúscula misturada, NULL no meio, que mudam o resultado se ele não cuidar (dá para resolver com o que o cargo sabe).
- Cada pedido cobra 3 detalhes (ex.: só ativos, ordem decrescente, nome da coluna) e algum é dito só de passagem.`,
  4: `NÍVEL DE CAOS 4/5 (Caos):
- Tudo do nível 3.
- O(a) gerente se corrige no meio da mensagem ("traz todos os clientes... não, pera, só os que compraram esse mês"). Vale a última versão.
- Às vezes um segundo chefe se mete na mensagem (cite o nome) pedindo outra coisa; a mensagem deixa claro quem manda e o que vale no fim.
- O banco tem tabelas parecidas que confundem (clientes e clientes_antigo, pedidos_v2, tmp_relatorio) com 1 ou 2 tabelas a mais que o normal (pequenas: 3 a 5 linhas cada); só uma é a certa e as pistas para saber estão nos dados ou na mensagem.
- Armadilhas nos dados: duplicados (a mesma pessoa/coisa em outra linha, com OUTRO id; nunca repita chave primária), IDs órfãos (só em coluna SEM REFERENCES, as chaves estrangeiras ficam ligadas) e datas em formatos misturados.`,
  5: `NÍVEL DE CAOS 5/5 (Impossível):
- Tudo do nível 4, no máximo.
- PEDIDO POR EXEMPLO: o(a) gerente NÃO explica a consulta. Manda só como o resultado tem que ficar: 2 ou 3 linhas REAIS do resultado certo, uma por linha, no formato "coluna: valor · coluna: valor" (nomes de coluna exatos, na ordem certa), e 1 frase dizendo para que serve. Ele descobre de onde vêm os dados, os filtros, as contas e a ordem olhando o banco.
- Mensagem CURTA e objetiva: até ~40 palavras fora da amostra. Nada de conversa paralela, história, desabafo ou assunto que não tem a ver com o pedido. Nada de se corrigir no meio (isso é do nível 4).
- No máximo 1 detalhe que a amostra não mostra, dito numa frase clara (ex.: "só pedidos pagos").
- Tabelas com nomes ruins de legado (tb_aux_2, cad_cli_final, x_vendas_bkp) misturadas com as boas.
- A amostra tem que bater com a "solucao" de verdade (mesmas colunas, mesmos valores, mesma ordem).
- Mesmo assim: TRAVA DE NÍVEL. Nada de comando que o cargo não usa.`,
}

const CODE_RULES: Record<HeatLevel, string> = {
  1: '',
  2: `NÍVEL DE CAOS 2/5 (Corrido):
- Tarefas MAIORES: cada tarefa pede 2 coisas ligadas na mesma função (regra + caso especial) e tem 3 a 5 critérios.
- O gerente escreve apressado, com abreviação e prazo apertado ("preciso disso antes do almoço").
- Dados de exemplo um pouco sujos (espaço sobrando, maiúscula misturada) que os testes cobram.`,
  3: `NÍVEL DE CAOS 3/5 (Pressão):
- Tudo do nível 2.
- O gerente usa nomes de negócio em vez dos nomes do código ("o desconto do pessoal da firma" para uma função calcular_convenio); em bug ele não diz a função.
- O arquivo tem nomes legados que confundem (calc2, faz_tudo, dados_novos_v2) e um comentário que mente.
- Casos de borda (lista vazia, None/null, texto vazio, negativo) aparecem só de passagem na mensagem, mas os testes cobram.
- IMPORTANTE: os "criterios" continuam completos e objetivos (eles servem para a revisão), mas o gerente NÃO repete tudo na mensagem.`,
  4: `NÍVEL DE CAOS 4/5 (Caos):
- Tudo do nível 3.
- O gerente se corrige no meio da mensagem ("arredonda pra cima... não, pera, pra baixo, o financeiro reclamou"); vale a última versão e os testes seguem ela.
- Um colega manda um recado no fim da mensagem com outra opinião; a mensagem deixa claro que vale o que o gerente decidiu.
- O arquivo é maior, com funções parecidas (calcular_total e calcular_total_novo) e só uma é a certa.
- Uma regra de negócio está só num comentário do código ("Pedro: o caixa não aceita valor negativo") e os testes cobram.`,
  5: `NÍVEL DE CAOS 5/5 (Impossível):
- Tudo do nível 4, no máximo.
- PEDIDO POR EXEMPLO: o gerente NÃO explica a regra. Diz o nome da função e mostra 3 ou 4 exemplos de entrada → saída (pelo menos 1 caso especial), mais 1 frase de para que serve. Ele deduz a regra pelos exemplos. Os exemplos seguem exatamente a "solucao" e os testes.
- Mensagem CURTA e objetiva: até ~40 palavras fora dos exemplos. Nada de conversa paralela, história ou assunto que não tem a ver. Nada de se corrigir no meio (isso é do nível 4).
- Os testes escondidos seguem a MESMA regra dos exemplos (nada de regra que não dá para deduzir deles).
- Arquivo legado bagunçado: o dobro de funções, código morto comentado, dados bem sujos.
- Mais testes (5) cobrindo bordas.
- Mesmo assim: TRAVA DE NÍVEL. A função tem nome exato e parâmetros ditos em algum lugar da mensagem, e nada de recurso que o cargo não usa.`,
}

/** O caos deixa o banco maior: sem esse teto a resposta da IA vem cortada e nenhuma empresa passa na conferência. */
const SQL_SIZE = `TAMANHO (obrigatório): a "montagem" inteira com no máximo 45 linhas de dados somando todas as tabelas; tabelas de confusão/legado com 3 a 5 linhas. Prefira dado sujo em POUCAS linhas a muitas linhas.
SQLITE (obrigatório): tudo roda em SQLite. Nada de ILIKE, NOW(), TOP, CONCAT(), DATE_FORMAT, SERIAL ou AUTO_INCREMENT; texto com aspas simples; datas como texto 'AAAA-MM-DD' (mesmo as "bagunçadas" precisam ser texto válido). Confira de cabeça que cada "solucao" roda no banco do jeito que ele está naquele pedido (depois das "mudanca" anteriores).`

export function sqlHeatRules(h: number | undefined): string {
  const lv = heatOf(h).lv
  return lv === 1 ? '' : `${SQL_RULES[lv]}\n${GUARD}\n${SQL_SIZE}`
}
export function codeHeatRules(h: number | undefined): string {
  const lv = heatOf(h).lv
  return lv === 1 ? '' : `${CODE_RULES[lv]}\n${GUARD}`
}

/** Humor do gerente na resposta à entrega. */
export function heatMood(h: number | undefined): string {
  const lv = heatOf(h).lv
  if (lv <= 2) return ''
  if (lv === 3) return 'Você está sob pressão: responda curto, cobrando prazo.'
  if (lv === 4) return 'Você está estressado(a) e com pressa: curto, meio seco, cobrando, sem xingar.'
  return 'Você está no limite do prazo: bem curto, direto e cobrando, sem xingar e sem enrolar.'
}

/** Tempo legível: 45 s, 12 min, 1 h 05. */
export function fmtDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s} s`
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  return `${h} h ${String(m % 60).padStart(2, '0')}`
}
