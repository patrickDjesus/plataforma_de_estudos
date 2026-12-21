import { useEffect, useRef, useState, type ReactNode } from 'react'
import { codeConcept, logCodeError } from '../db/codeErrors'
import { ConceptCard } from './ConceptCard'
import { CONCEPT_ROLES, conceptRule, parseConcept, seenConcepts } from '../lib/newConcept'
import { ide } from './ideButton'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import { BookOpen, Coffee, MessageCircleQuestion, Timer as TimerIcon, ArrowDownUp, Bug, Cpu, ShieldAlert, Table2, Box, Braces, Building2 as Building, Brackets, CheckCircle2, Dices, Eye, GitBranch, Languages, Lightbulb, Loader2, Lock, Play, Repeat, Send, Sparkles, Trash2, Type, Wand2, XCircle } from 'lucide-react'
import { db, uid } from '../db/db'
import type { CodeChallenge } from '../db/types'
import { AIError, getAI } from '../lib/ai'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { showMascot } from '../lib/mascotBus'
import { askConfirm } from './confirm'
import { Capybara, type CapiPose } from './Capybara'
import type { CodeReview } from '../db/types'
import { Card } from './ui'
import { Fx } from './Fx'
import { Office } from './CodeOffice'
import { MockInterview, Pipeline } from './CodeExtras'
import { CodePlayground } from './CodePlayground'
import { PY_NOTE, runPython, warmPython } from '../lib/pyRun'
import { weakTopics } from '../lib/weakness'
import { ROLES, SITUATIONS, TREINO_LEVEL, deliveryScore, type Role } from '../lib/career'
import { CareerCard, useCareer } from './CareerCard'
import { CodeEditor, IdeWindow } from './CodeEditor'
import { buy, useWallet } from './Wallet'
import { Coin } from './ShopArt'
import { ITEM, brl, cafeUsedToday } from '../lib/wallet'
export { CodeEditor, IdeWindow }

export type Lang = CodeChallenge['lang']
export const LANG_NAME: Record<Lang, string> = { python: 'Python', javascript: 'JavaScript' }
const TOPICS = ['Qualquer', 'Condições e laços', 'Listas', 'Textos', 'Dicionários', 'Erros (try/except)', 'Classes e objetos', 'Recursão', 'Ordenar e buscar', 'Algoritmos', 'Dados (tabelas)', 'Debug: ache o erro']
/** O que cada tema cobra (vai para a IA). */
const TOPIC_RULES: Record<string, string> = {
  'Condições e laços': 'if/elif/else, for e while, acumuladores e contadores.',
  Listas: 'percorrer, filtrar, somar, achar maior/menor, listas dentro de listas.',
  Textos: 'fatiar, contar letras, inverter, maiúsculas, separar por espaço, validar formatos.',
  Dicionários: 'contar ocorrências, agrupar, mapear chave→valor, listas de dicionários.',
  'Erros (try/except)': 'tratar entrada inválida com try/except (converter texto em número, chave que não existe, divisão por zero) e devolver um valor padrão ou uma mensagem.',
  'Classes e objetos': 'uma classe pequena com __init__ e 1 a 3 métodos; a função pedida cria o objeto, chama os métodos e devolve um resultado simples (número, texto, lista) para o teste.',
  Recursão: 'a solução natural é recursiva (soma de dígitos, potência, achatar lista, palíndromo). Diga no enunciado que é para usar recursão.',
  'Ordenar e buscar': 'ordenar por critério (sorted com key), busca binária, achar o k-ésimo, remover duplicados mantendo a ordem.',
  Algoritmos: 'problema clássico de entrevista de estágio: dois ponteiros, janela deslizante, pilha (parênteses balanceados), fila, contagem com dicionário, prefix sum. Enunciado no estilo LeetCode fácil/médio, com restrições de tamanho.',
  'Dados (tabelas)': 'manipular uma "tabela" como lista de dicionários, no estilo pandas sem pandas: filtrar linhas, agrupar e somar, média por grupo, juntar duas tabelas por uma chave, limpar valores vazios. Dados realistas (vendas, alunos, viagens).',
  'Debug: ache o erro': 'o "codigoInicial" é a função COMPLETA, mas com 1 ou 2 bugs de verdade (erro de uma posição, condição trocada, acumulador no lugar errado, caso de borda esquecido). O enunciado conta o que a função deveria fazer e mostra a chamada que dá errado com o resultado errado, sem dizer onde está o bug. O aluno corrige.',
}

const LANG_KEY = 'mendonca-code-lang'
const MODE_KEY = 'mendonca-code-mode'
const CHAT_KEY = 'mendonca-code-chat'
const load = <T,>(k: string, def: T): T => {
  try {
    const v = localStorage.getItem(k)
    return v ? (JSON.parse(v) as T) : def
  } catch {
    return def
  }
}
const save = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* sem armazenamento */
  }
}

/** Editor vazio: o aluno escreve a função inteira, do nome ao return. */
export const blankStart = (lang: Lang, what = 'sua função') => `${lang === 'python' ? '#' : '//'} Escreva ${what} aqui.\n`

/** Nome da função que os testes vão chamar. */
export function FnChip({ fn }: { fn?: string }) {
  if (!fn) return null
  return (
    <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#5b7cff]/15 px-2.5 py-1 font-mono text-[12px] text-[#a9b8ff]">
      <span className="font-sans font-bold text-[#8a93a8]">função</span> {fn}
    </div>
  )
}

/* ---------------- Prompts ---------------- */

export type Situations = { incompleto: boolean; muda: boolean; biblioteca: boolean }

export const challengePrompt = (lang: Lang, level: string, topic: string, avoid: string[], sit: Situations = { incompleto: false, muda: false, biblioteca: false }) => `Você cria desafios de PROGRAMAÇÃO para um estudante de Engenharia de Dados que quer ficar bom de verdade (e passar em entrevista de estágio). Cada desafio é um PEDIDO DE TRABALHO feito por alguém da empresa.
Linguagem: ${LANG_NAME[lang]}. Nível: ${level}. Tema: ${topic === 'Qualquer' ? 'qualquer tema que combine com o nível' : `${topic}: ${TOPIC_RULES[topic] ?? ''}`}.
${avoid.length ? `Não repita estes desafios: ${avoid.slice(0, 15).join('; ')}.` : ''}
Regras:
- Contexto do dia a dia ou de empresa (loja, app de delivery, campeonato, banco, streaming...). Nada de matemática pesada.
- Sem bibliotecas.${lang === 'python' ? ' ' + PY_NOTE : ''} O aluno escreve UMA função que recebe parâmetros e RETORNA o resultado (não imprime).
- Nome da função em ${lang === 'python' ? 'snake_case' : 'camelCase'}, em português sem acento.
- "Fácil" = 3 a 10 linhas: if/else e um laço. "Médio" = 8 a 20 linhas: listas, textos ou dicionários, com 2 ou 3 casos especiais. "Difícil" = 15 a 35 linhas: várias regras, casos de borda que pegam (vazio, empate, repetidos, negativos), e talvez uma função auxiliar. "Pleno" = 20 a 45 linhas: regra de negócio de verdade com várias etapas, dados sujos, e a solução ingênua fica lenta (precisa de dicionário/conjunto). "Entrevista" = problema de entrevista técnica: precisa pensar no algoritmo antes de escrever, e a solução ingênua (laço dentro de laço) é aceitável mas a dica aponta a melhor. "Sênior" = 30 a 60 linhas: várias etapas, estado que muda, dados sujos e volume grande; a solução ingênua é lenta e os testes ocultos pegam isso. "Tech Lead" = igual ao Sênior, com regras de negócio que conflitam e precisam de uma decisão explicada num comentário.
- "testes": 2 ou 3 casos simples que o aluno VÊ (os mesmos dos exemplos). "testesOcultos": 5 a 8 casos que ele NÃO vê, como o QA da empresa faria: casos de borda (vazio, um item só, empate, repetidos, negativos, texto com espaço ou maiúscula), todos coerentes com o que foi pedido.
- "solicitante": quem fez o pedido (nome e sobrenome, e o cargo, ex.: analista de vendas, líder do time de dados).
${sit.incompleto ? `- PEDIDO INCOMPLETO: o enunciado NÃO conta uma regra importante (o que fazer com valor negativo ou vazio, como desempatar, se ignora maiúsculas, se arredonda). Ponha essa regra em "regraOculta" (1 frase). Pelo menos 2 dos testesOcultos dependem dela; os testes visíveis não. Deixe uma brecha natural no enunciado, para quem estiver atento perceber que falta perguntar. A solucao segue a regra.\n` : ''}${sit.muda ? `- PEDIDO QUE MUDA: depois da primeira entrega, quem pediu muda o pedido. "mudanca": {"mensagem":"mensagem de chat curta e natural, tipo 'Ficou ótimo! Ah, esqueci de falar: ...', com UMA regra nova ou mudança no formato do retorno; o nome e os parâmetros da função continuam iguais","testes":[2 casos visíveis já com a regra nova],"testesOcultos":[4 a 6 casos já com a regra nova],"solucao":"a solução completa nova"}.\n` : ''}${sit.biblioteca ? `- BIBLIOTECA DA EMPRESA: a empresa já tem 2 ou 3 funções prontas que a solução DEVE usar (ex.: buscar_preco(sku), taxa_do_estado(uf), normalizar_nome(txt)). "biblioteca": {"codigo":"as funções completas em ${LANG_NAME[lang]}, com os dados internos que precisarem (dicionário de preços etc.)","funcoes":[{"assinatura":"buscar_preco(sku)","descricao":"o que faz, o que devolve e o que acontece no caso especial (ex.: devolve None se o SKU não existe)"}]}. O enunciado diz para usar a biblioteca da empresa. A solucao só chama essas funções, não redefine. Os testes dependem dos dados da biblioteca.\n` : ''}Responda SOMENTE com JSON:
{"titulo":"curto","enunciado":"2 a 4 frases como um pedido de trabalho: diga o NOME EXATO da função, o que cada parâmetro é (nome e tipo) e o que ela deve retornar. O aluno escreve tudo do zero, inclusive a linha da definição","funcao":"nome_da_funcao","exemplos":[{"entrada":"chamada da função","saida":"resultado"}],"dicas":["pista leve: por onde começar","pista média: a ideia ou o comando que resolve","pista forte: o passo a passo em palavras, sem código pronto"],"codigoInicial":"vazio (só no tema Debug vem a função com o bug)","solucao":"código completo e simples da resposta","testes":[{"args":[valores],"esperado":valor}],"testesOcultos":[{"args":[valores],"esperado":valor}],"solicitante":{"nome":"","cargo":""}${sit.incompleto ? ',"regraOculta":""' : ''}${sit.muda ? ',"mudanca":{"mensagem":"","testes":[],"testesOcultos":[],"solucao":""}' : ''}${sit.biblioteca ? ',"biblioteca":{"codigo":"","funcoes":[{"assinatura":"","descricao":""}]}' : ''}}
Os testes usam só valores JSON (números, textos, listas, true/false). Confira cada teste de cabeça rodando a solucao antes de responder.`

const reviewPrompt = (c: CodeChallenge, code: string, ran: string) => `Você é a Mendi, uma tutora de programação paciente e animada, ajudando um iniciante.
Desafio (${LANG_NAME[c.lang]}): ${c.title}
${c.statement}
Exemplos: ${c.examples.map((e) => `${e.input} → ${e.output}`).join(' | ')}

Código do aluno:
\`\`\`
${code}
\`\`\`
${ran ? `Resultado real dos testes ao rodar o código:\n${ran}\n` : ''}
Faça uma revisão de código como um colega mais experiente faria antes da entrega: o que pode quebrar (casos de borda, sem listar os testes), nomes, legibilidade e simplicidade. Se tiver erro, mostre ONDE e dê uma pista, mas NÃO entregue o código da resposta. Elogie o que estiver bom. Português simples, frases curtas.
Responda SOMENTE com JSON: {"correto":true,"resumo":"1 frase","pontos":["até 3 observações curtas"],"proximoPasso":"uma dica ou melhoria curta"}`

const chatPrompt = (lang: Lang, history: Msg[], q: string) => `Você é a Mendi, uma coruja tutora de programação. O aluno está começando a programar agora (prefere ${LANG_NAME[lang]}).
Explique como para um iniciante: português simples, frases curtas, um exemplo pequeno de código em bloco \`\`\` quando ajudar. Sem enrolação. Se ele pedir para você fazer o exercício dele, guie com pistas em vez de entregar tudo.

${history
  .slice(-10)
  .map((m) => `${m.role === 'user' ? 'Aluno' : 'Mendi'}: ${m.text}`)
  .join('\n\n')}

Aluno: ${q}

Mendi:`

/* ---------------- Rodar JavaScript ---------------- */

export type RunResult = { logs: string[]; results: { label: string; ok: boolean; got: string; expected: string }[]; error?: string; hint?: string }

const WORKER = `
const fmt = (v) => typeof v === 'string' ? v : (() => { try { return JSON.stringify(v) } catch { return String(v) } })()
const show = (v) => { try { return JSON.stringify(v) } catch { return String(v) } }
self.onmessage = (e) => {
  const { code, fn, tests } = e.data
  const logs = []
  const log = (...a) => { if (logs.length < 200) logs.push(a.map(fmt).join(' ')) }
  const results = []
  let error
  try {
    const f = new Function('console', code + '\\n;return ' + (fn ? 'typeof ' + fn + " === 'function' ? " + fn + ' : undefined' : 'undefined'))({ log, error: log, warn: log, info: log })
    if (fn && !f) error = 'Não achei a função ' + fn + '. Confira o nome.'
    if (f && tests) for (const t of tests) {
      const label = fn + '(' + t.args.map(show).join(', ') + ')'
      try { const got = f(...t.args); results.push({ label, ok: show(got) === show(t.expected), got: show(got), expected: show(t.expected) }) }
      catch (err) { results.push({ label, ok: false, got: 'Erro: ' + err.message, expected: show(t.expected) }) }
    }
  } catch (err) { error = (err && err.name ? err.name + ': ' : '') + (err && err.message) }
  self.postMessage({ logs, results, error })
}`

export function runJS(code: string, fn?: string, tests?: CodeChallenge['tests']): Promise<RunResult> {
  const safeFn = fn && /^[A-Za-z_$][\w$]*$/.test(fn) ? fn : undefined
  return new Promise((resolve) => {
    let w: Worker
    try {
      w = new Worker(URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })))
    } catch {
      resolve({ logs: [], results: [], error: 'Não consegui rodar o código aqui. Envie para a Mendi corrigir.' })
      return
    }
    const timer = window.setTimeout(() => {
      w.terminate()
      resolve({ logs: [], results: [], error: 'Demorou demais. Será que tem um laço que nunca termina?' })
    }, 3000)
    w.onmessage = (e) => {
      window.clearTimeout(timer)
      w.terminate()
      resolve(e.data as RunResult)
    }
    w.onerror = (e) => {
      window.clearTimeout(timer)
      w.terminate()
      resolve({ logs: [], results: [], error: e.message || 'Erro ao rodar.' })
    }
    w.postMessage({ code, fn: safeFn, tests: tests ?? [] })
  })
}

/** Roda o código na linguagem certa: JavaScript e Python de verdade, os dois no navegador. */
export function runCode(lang: Lang, code: string, fn?: string, tests?: CodeChallenge['tests']): Promise<RunResult> {
  return lang === 'python' ? runPython(code, fn, tests) : runJS(code, fn, tests)
}


/** Seus pontos fracos (temas em que mais tropeça): um clique escolhe o tema. */
export function WeakChips({ list, onPick, color }: { list: { topic?: string; solved: boolean; attempts: number }[]; onPick: (topic: string) => void; color: string }) {
  const weak = weakTopics(list)
  if (!weak.length) return null
  return (
    <div className="mb-5 rounded-2xl border border-rose-100 bg-rose-50/60 p-3">
      <div className="mb-2 text-xs font-bold text-rose-700">Seus pontos fracos: treine o que mais te pega</div>
      <div className="flex flex-wrap gap-2">
        {weak.map((w) => (
          <button key={w.topic} onClick={() => onPick(w.topic)} className="rounded-xl bg-white px-3 py-1.5 text-sm font-bold shadow-sm transition hover:-translate-y-0.5" style={{ color }}>
            {w.topic} <span className="text-[11px] font-semibold text-muted">· {w.misses} tropeço{w.misses === 1 ? '' : 's'}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/* ---------------- Tempo ---------------- */

/** Escolha de tempo do desafio (estilo prova de entrevista). */
export function TimeLimitPicker({ value, onChange, color, soft }: { value: number; onChange: (m: number) => void; color: string; soft: string }) {
  return (
    <div className="mb-5 flex flex-wrap gap-2">
      {[0, 5, 10, 15, 20].map((m) => {
        const on = value === m
        return (
          <button key={m} onClick={() => onChange(m)} className="rounded-xl border-2 px-3 py-1.5 text-sm font-bold transition" style={{ borderColor: on ? color : '#e6e8ee', background: on ? soft : '#fff', color: on ? color : '#475569' }}>
            {m ? `${m} min` : 'Sem tempo'}
          </button>
        )
      })}
    </div>
  )
}

/** Relógio regressivo no topo do editor. Passou do tempo: fica vermelho e conta quanto passou. */
export function Countdown({ startedAt, minutes, stopped }: { startedAt: number; minutes: number; stopped?: boolean }) {
  const [now, setNow] = useState(() => Date.now())
  const [frozen, setFrozen] = useState<number | null>(null)
  useEffect(() => {
    if (stopped) {
      setFrozen((f) => f ?? Date.now())
      return
    }
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [stopped])
  const end = startedAt + minutes * 60000
  const at = frozen ?? now
  const left = Math.round((end - at) / 1000)
  const over = left < 0
  const abs = Math.abs(left)
  const label = `${over ? '+' : ''}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, '0')}`
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-xs font-bold ${stopped ? 'bg-[#2fcf9b]/20 text-[#7ef0b5]' : over ? 'bg-rose-500/20 text-rose-300' : left < 60 ? 'bg-amber-400/20 text-amber-300' : 'bg-white/10 text-white'}`} title={over ? 'Passou do tempo' : 'Tempo restante'}>
      <TimerIcon size={13} /> {stopped ? `feito em ${Math.floor((at - startedAt) / 60000)}:${String(Math.round(((at - startedAt) / 1000) % 60)).padStart(2, '0')}` : label}
    </span>
  )
}

/* ---------------- Editor ---------------- */

export function RichText({ text }: { text: string }) {
  const parts = text.split(/```[\w+-]*\n?([\s\S]*?)(?:```|$)/g)
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {parts.map((p, i) =>
        i % 2 ? (
          <pre key={i} className="thin-scroll overflow-x-auto rounded-xl bg-[#16181d] px-3.5 py-3 font-mono text-[12.5px] leading-[1.55] text-[#e6e9f2]">
            {p.replace(/\n$/, '')}
          </pre>
        ) : (
          p.trim() && (
            <p key={i} className="whitespace-pre-wrap">
              {p
                .trim()
                .split(/(`[^`]+`|\*\*[^*]+\*\*)/g)
                .map((s, k) =>
                  s.startsWith('`') && s.endsWith('`') ? (
                    <code key={k} className="rounded-md bg-[#eef0f6] px-1.5 py-0.5 font-mono text-[12.5px] text-[#c9273b]">
                      {s.slice(1, -1)}
                    </code>
                  ) : s.startsWith('**') && s.endsWith('**') ? (
                    <strong key={k}>{s.slice(2, -2)}</strong>
                  ) : (
                    s
                  ),
                )}
            </p>
          )
        ),
      )}
    </div>
  )
}

/* ---------------- Peças ---------------- */

/* ---------------- Principal ---------------- */

export function CodeLab() {
  const [params] = useSearchParams()
  const [tab, setTab] = useState<'desafio' | 'livre' | 'pipeline' | 'entrevista' | 'mendi'>(() => (params.get('porta') === 'livre' ? 'livre' : 'desafio'))
  const [mendi, setMendi] = useState<'meu' | 'duvidas'>('meu')
  const [lang, setLangState] = useState<Lang>(() => load<Lang>(LANG_KEY, 'python'))
  const setLang = (l: Lang) => {
    setLangState(l)
    save(LANG_KEY, l)
  }
  const [mode, setModeState] = useState<'treino' | 'empresa'>(() => (params.get('tema') ? 'treino' : load(MODE_KEY, 'treino')))
  const setMode = (m: typeof mode) => {
    setModeState(m)
    save(MODE_KEY, m)
  }
  // "Revisão guiada" do Treino abre a mentora com o código do desafio
  useEffect(() => {
    const go = () => {
      setTab('mendi')
      setMendi('meu')
    }
    window.addEventListener('mendonca:mentor', go)
    return () => window.removeEventListener('mendonca:mentor', go)
  }, [])
  // Python pronto antes do primeiro Rodar
  useEffect(() => {
    if (lang === 'python') warmPython()
  }, [lang])
  const doors: { id: typeof tab; title: string; text: string; art: ReactNode; ring: string }[] = [
    { id: 'desafio', title: 'Desafios', text: 'Problemas de lógica ou um projeto de empresa com tarefas do gerente.', art: <DoorChallenge />, ring: '#0f8a63' },
    { id: 'livre', title: 'Terminal livre', text: 'Programe à vontade com a Mendi do lado: dúvidas e mini-exercícios.', art: <DoorFree />, ring: '#6d4ae0' },
    { id: 'pipeline', title: 'Pipeline', text: 'Extrai com SQL, transforma em Python. Engenharia de dados.', art: <DoorPipeline />, ring: '#0e8fa3' },
    { id: 'entrevista', title: 'Entrevista', text: '3 desafios, 45 minutos. Misturada, só banco ou só código.', art: <DoorInterview />, ring: '#ee7a1c' },
    { id: 'mendi', title: 'Falar com a Mendi', text: 'Revisar o seu código ou tirar uma dúvida.', art: <DoorMine />, ring: '#3e63f2' },
  ]
  return (
    <div className="space-y-5">
      <CareerCard
        track="codigo"
        color="#0f8a63"
        themes={TOPICS}
        onGo={(w) => {
          setTab('desafio')
          setMode(w)
        }}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {doors.map((d, i) => {
          const on = tab === d.id
          return (
            <button
              key={d.id}
              onClick={() => setTab(d.id)}
              aria-pressed={on}
              className={`cl-door flex items-center gap-3.5 rounded-[22px] border-2 bg-white px-4 py-3.5 text-left ${i < 3 ? 'lg:col-span-2' : i === 4 ? 'sm:col-span-2 lg:col-span-3' : 'lg:col-span-3'}`}
              style={{ borderColor: on ? d.ring : '#e6e8ee', boxShadow: on ? `0 14px 26px -18px ${d.ring}` : undefined }}
            >
              <span className="shrink-0 [&>svg]:h-[52px] [&>svg]:w-[52px]">{d.art}</span>
              <span className="min-w-0">
                <span className="block font-display text-[17px] font-extrabold">{d.title}</span>
                <span className="mt-0.5 block text-[12.5px] leading-snug text-slate-600">{d.text}</span>
              </span>
            </button>
          )
        })}
      </div>

      <div className="flex flex-col rounded-[22px] border border-line bg-white p-4 sm:p-5" style={{ minHeight: 'max(520px, calc(100vh - 520px))' }}>
        <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
          {tab === 'mendi' && (
            <div className="mr-auto flex rounded-2xl bg-[#f1f3f8] p-1" role="tablist">
              {(
                [
                  ['meu', 'Revisar meu código'],
                  ['duvidas', 'Tirar dúvida'],
                ] as const
              ).map(([id, label]) => (
                <button key={id} role="tab" aria-selected={mendi === id} onClick={() => setMendi(id)} className={`rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${mendi === id ? 'bg-white text-[#3e63f2] shadow-[0_4px_10px_-6px_rgba(16,24,40,.4)]' : 'text-muted hover:text-ink'}`}>
                  {label}
                </button>
              ))}
            </div>
          )}
          {tab === 'desafio' && (
            <div className="mr-auto flex rounded-2xl bg-[#f1f3f8] p-1" role="tablist">
              {(
                [
                  ['treino', 'Treino', '#0f8a63'],
                  ['empresa', 'Empresarial', '#3e63f2'],
                ] as const
              ).map(([id, label, color]) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={mode === id}
                  onClick={() => setMode(id)}
                  className={`flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${mode === id ? 'bg-white shadow-[0_4px_10px_-6px_rgba(16,24,40,.4)]' : 'text-muted hover:text-ink'}`}
                  style={mode === id ? { color } : undefined}
                >
                  {id === 'treino' ? <Dices size={15} /> : <Building size={15} />}
                  {label}
                </button>
              ))}
            </div>
          )}
          {tab === 'pipeline' || tab === 'entrevista' ? (
            <span className="flex items-center gap-2 text-xs font-bold text-muted">
              <PythonLogo /> Python + SQL
            </span>
          ) : (
            <span className="mr-1 text-xs font-bold text-muted">Linguagem</span>
          )}
          {tab !== 'pipeline' && tab !== 'entrevista' && (['python', 'javascript'] as Lang[]).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              aria-pressed={lang === l}
              className="flex items-center gap-2 rounded-xl border-2 px-3 py-1.5 text-sm font-bold transition"
              style={lang === l ? { borderColor: l === 'python' ? '#306998' : '#c9b400', background: l === 'python' ? '#eef5fb' : '#fffbe0', color: l === 'python' ? '#306998' : '#6b5e00' } : { borderColor: '#e6e8ee', color: '#6b7280' }}
            >
              {l === 'python' ? <PythonLogo /> : <JsLogo />}
              {LANG_NAME[l]}
            </button>
          ))}
        </div>
        <div key={tab + mode} className="home-panel flex min-w-0 flex-1 flex-col">
          {tab === 'desafio' ? (
            mode === 'empresa' ? (
              <Office lang={lang} />
            ) : (
              <Challenges lang={lang} />
            )
          ) : tab === 'livre' ? (
            <CodePlayground key={lang} lang={lang} />
          ) : tab === 'pipeline' ? (
            <Pipeline />
          ) : tab === 'entrevista' ? (
            <MockInterview />
          ) : mendi === 'meu' ? (
            <Mentor lang={lang} />
          ) : (
            <Doubts lang={lang} />
          )}
        </div>
      </div>
    </div>
  )
}

/** Porta com ícone num quadradinho com degradê (mesmo estilo dos ícones de matéria). */

/* Logos das linguagens */
export function PythonLogo({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M11.9 2c-5.1 0-4.8 2.2-4.8 2.2v2.3h4.9v.7H5.2S2 6.8 2 12s2.8 5 2.8 5h1.7v-2.4s-.1-2.8 2.8-2.8h4.8s2.7 0 2.7-2.6V4.6S17.2 2 11.9 2zM9.2 3.5a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8z" fill="#3776ab" />
      <path d="M12.1 22c5.1 0 4.8-2.2 4.8-2.2v-2.3H12v-.7h6.8S22 17.2 22 12s-2.8-5-2.8-5h-1.7v2.4s.1 2.8-2.8 2.8H9.9s-2.7 0-2.7 2.6v4.6S6.8 22 12.1 22zm2.7-1.5a.9.9 0 1 1 0-1.8.9.9 0 0 1 0 1.8z" fill="#ffd43b" />
    </svg>
  )
}
export function JsLogo({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <rect width="24" height="24" rx="3" fill="#f7df1e" />
      <text x="21" y="20.5" textAnchor="end" fontFamily="Inter, Arial, sans-serif" fontSize="10.5" fontWeight="800" fill="#16181d">
        JS
      </text>
    </svg>
  )
}

/* Ilustrações das portas (animam ao passar o mouse) */
function DoorFree() {
  return (
    <svg viewBox="0 0 80 80" width="72" height="72" aria-hidden="true" className="cl-art">
      <defs>
        <linearGradient id="cl-f-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b69cff" /><stop offset="1" stopColor="#6d4ae0" /></linearGradient>
        <linearGradient id="cl-f-bb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#e6defe" /></linearGradient>
      </defs>
      <rect x="4" y="8" width="72" height="68" rx="20" fill="#4f2fb8" />
      <rect x="4" y="4" width="72" height="68" rx="20" fill="url(#cl-f-bg)" />
      <ellipse cx="26" cy="16" rx="16" ry="6" fill="#fff" opacity=".22" />
      <g className="cl-float">
        <rect x="13" y="22" width="40" height="32" rx="7" fill="#3a2391" opacity=".35" transform="translate(2 3)" />
        <rect x="13" y="22" width="40" height="32" rx="7" fill="#1d2027" />
        <rect x="13" y="22" width="40" height="8" rx="4" fill="#2b2f3a" />
        <circle cx="19" cy="26" r="1.6" fill="#ff5f57" /><circle cx="24" cy="26" r="1.6" fill="#febc2e" /><circle cx="29" cy="26" r="1.6" fill="#28c840" />
        <path d="M19 36l5 4-5 4" fill="none" stroke="#7ef0b5" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <rect className="cl-twk" x="27" y="42" width="11" height="2.6" rx="1.3" fill="#7ef0b5" />
      </g>
      <g className="cl-zap">
        <path d="M46 40h20a6 6 0 0 1 6 6v9a6 6 0 0 1-6 6h-9l-6 5v-5h-5a6 6 0 0 1-6-6v-9a6 6 0 0 1 6-6z" fill="url(#cl-f-bb)" stroke="#fff" strokeWidth="2" />
        <circle cx="50" cy="50.5" r="2" fill="#6d4ae0" /><circle cx="56" cy="50.5" r="2" fill="#6d4ae0" /><circle cx="62" cy="50.5" r="2" fill="#6d4ae0" />
      </g>
    </svg>
  )
}
function DoorChallenge() {
  return (
    <svg viewBox="0 0 80 80" width="72" height="72" aria-hidden="true" className="cl-art">
      <defs>
        <linearGradient id="cl-d-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3fdca0" /><stop offset="1" stopColor="#0f8a63" /></linearGradient>
        <linearGradient id="cl-d-pz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#d9f7ec" /></linearGradient>
      </defs>
      <rect x="4" y="8" width="72" height="68" rx="20" fill="#0b6b4c" />
      <rect x="4" y="4" width="72" height="68" rx="20" fill="url(#cl-d-bg)" />
      <ellipse cx="26" cy="16" rx="16" ry="6" fill="#fff" opacity=".22" />
      <g className="cl-float">
        <path d="M22 26h10a5 5 0 1 1 10 0h10v10a5 5 0 1 1 0 10v10H42a5 5 0 1 0-10 0H22V46a5 5 0 1 0 0-10z" fill="#0b6b4c" opacity=".35" transform="translate(2 3)" />
        <path d="M22 26h10a5 5 0 1 1 10 0h10v10a5 5 0 1 1 0 10v10H42a5 5 0 1 0-10 0H22V46a5 5 0 1 0 0-10z" fill="url(#cl-d-pz)" />
        <path d="M30 37l-4 4 4 4M44 37l4 4-4 4M39 34l-4 14" fill="none" stroke="#0f8a63" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <path className="cl-zap" d="M62 6 L54 22 L60 22 L56 34 L68 18 L62 18 L66 6Z" fill="#ffd34d" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      <path className="cl-twk" d="M14 58 l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6z" fill="#fff" />
    </svg>
  )
}
function DoorPipeline() {
  return (
    <svg viewBox="0 0 80 80" width="72" height="72" aria-hidden="true" className="cl-art">
      <defs>
        <linearGradient id="cl-p-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4fe0d8" /><stop offset="1" stopColor="#0e8fa3" /></linearGradient>
      </defs>
      <rect x="4" y="8" width="72" height="68" rx="20" fill="#0a6b7a" />
      <rect x="4" y="4" width="72" height="68" rx="20" fill="url(#cl-p-bg)" />
      <ellipse cx="26" cy="16" rx="16" ry="6" fill="#fff" opacity=".22" />
      {/* banco de onde sai */}
      <g transform="translate(1 2)" opacity=".3" fill="#06454f">
        <path d="M12 24v20c0 3 5 5 10 5s10-2 10-5V24z" />
      </g>
      <path d="M12 24v20c0 3 5 5 10 5s10-2 10-5V24z" fill="#e8fbfa" />
      <ellipse cx="22" cy="24" rx="10" ry="4.5" fill="#fff" />
      <path d="M12 31c0 2.6 4.5 4.5 10 4.5s10-1.9 10-4.5M12 38c0 2.6 4.5 4.5 10 4.5s10-1.9 10-4.5" fill="none" stroke="#0e8fa3" strokeWidth="1.8" opacity=".55" />
      {/* cano com os dados passando */}
      <path d="M32 40h6a4 4 0 0 1 4 4v4a4 4 0 0 0 4 4h4" fill="none" stroke="#06454f" strokeWidth="6" strokeLinecap="round" opacity=".25" />
      <path d="M32 39h6a4 4 0 0 1 4 4v4a4 4 0 0 0 4 4h4" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".55" />
      <circle className="cl-flow" cx="33" cy="39" r="2" fill="#ffd34d" />
      <circle className="cl-flow" style={{ animationDelay: '.55s' }} cx="33" cy="39" r="2" fill="#ffd34d" />
      {/* tabela de destino */}
      <g className="cl-float">
        <rect x="48" y="38" width="22" height="26" rx="5" fill="#06454f" opacity=".3" transform="translate(2 2)" />
        <rect x="48" y="38" width="22" height="26" rx="5" fill="#fff" />
        <rect x="48" y="38" width="22" height="7" rx="5" fill="#ffd34d" />
        <rect x="48" y="42" width="22" height="3" fill="#ffd34d" />
        <path d="M52 50h14M52 55h14M52 60h9" stroke="#0e8fa3" strokeWidth="2.2" strokeLinecap="round" />
      </g>
      <path className="cl-twk" d="M64 12 l1.5 3.2 3.2 1.5 -3.2 1.5 -1.5 3.2 -1.5 -3.2 -3.2 -1.5 3.2 -1.5z" fill="#fff" />
    </svg>
  )
}
function DoorInterview() {
  return (
    <svg viewBox="0 0 80 80" width="72" height="72" aria-hidden="true" className="cl-art">
      <defs>
        <linearGradient id="cl-i-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffbd59" /><stop offset="1" stopColor="#ee7a1c" /></linearGradient>
      </defs>
      <rect x="4" y="8" width="72" height="68" rx="20" fill="#b0500d" />
      <rect x="4" y="4" width="72" height="68" rx="20" fill="url(#cl-i-bg)" />
      <ellipse cx="26" cy="16" rx="16" ry="6" fill="#fff" opacity=".24" />
      {/* prancheta da entrevista */}
      <g className="cl-float">
        <rect x="16" y="19" width="34" height="44" rx="6" fill="#7a3507" opacity=".3" transform="translate(2 3)" />
        <rect x="16" y="19" width="34" height="44" rx="6" fill="#fff" />
        <rect x="25" y="15" width="16" height="8" rx="3" fill="#16181d" />
        <path d="M22 32l2.5 2.5 4.5-5M22 42l2.5 2.5 4.5-5" fill="none" stroke="#2fcf9b" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M33 32h11M33 42h9" stroke="#c9ced9" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="25" cy="52.5" r="3" fill="none" stroke="#c9ced9" strokeWidth="2.2" />
        <path d="M33 52.5h7" stroke="#c9ced9" strokeWidth="2.6" strokeLinecap="round" />
      </g>
      {/* cronômetro */}
      <circle cx="58" cy="54" r="14" fill="#7a3507" opacity=".3" transform="translate(1.5 2)" />
      <rect x="55.5" y="35" width="5" height="5" rx="1.5" fill="#16181d" />
      <circle cx="58" cy="54" r="14" fill="#16181d" />
      <circle cx="58" cy="54" r="10.5" fill="#fff" />
      <path d="M58 46.5v2M65.5 54h-2M58 61.5v-2M50.5 54h2" stroke="#16181d" strokeWidth="1.6" strokeLinecap="round" />
      <path className="cl-tick" style={{ transformOrigin: '58px 54px' }} d="M58 54V47" stroke="#ee7a1c" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="58" cy="54" r="1.8" fill="#16181d" />
      <path className="cl-zap" d="M64 9 l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6z" fill="#fff" />
    </svg>
  )
}
function DoorMine() {
  return (
    <svg viewBox="0 0 80 80" width="72" height="72" aria-hidden="true" className="cl-art">
      <defs>
        <linearGradient id="cl-m-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7d97ff" /><stop offset="1" stopColor="#3e63f2" /></linearGradient>
      </defs>
      <rect x="4" y="8" width="72" height="68" rx="20" fill="#2a3fb8" />
      <rect x="4" y="4" width="72" height="68" rx="20" fill="url(#cl-m-bg)" />
      <ellipse cx="26" cy="16" rx="16" ry="6" fill="#fff" opacity=".22" />
      <rect x="17" y="24" width="46" height="38" rx="7" fill="#1b1e2a" opacity=".35" />
      <rect x="15" y="21" width="46" height="38" rx="7" fill="#16181d" />
      <rect x="15" y="21" width="46" height="9" rx="7" fill="#262a36" />
      <rect x="15" y="26" width="46" height="4" fill="#262a36" />
      <circle cx="21" cy="25.5" r="1.6" fill="#ff5f57" />
      <circle cx="26" cy="25.5" r="1.6" fill="#febc2e" />
      <circle cx="31" cy="25.5" r="1.6" fill="#28c840" />
      <path className="cl-type" d="M20 36h12" stroke="#7cc4ff" strokeWidth="3" strokeLinecap="round" pathLength={100} />
      <path className="cl-type" style={{ animationDelay: '.3s' }} d="M24 42h16" stroke="#7cc4ff" strokeWidth="3" strokeLinecap="round" pathLength={100} />
      <path className="cl-type" style={{ animationDelay: '.6s' }} d="M24 48h9" stroke="#ffd34d" strokeWidth="3" strokeLinecap="round" pathLength={100} />
      <path className="cl-type" style={{ animationDelay: '.9s' }} d="M20 54h14" stroke="#7cc4ff" strokeWidth="3" strokeLinecap="round" pathLength={100} />
      <g className="cl-pen">
        <path d="M51 68 L69 42 L75 46 L57 72 L50 74Z" fill="#0b1026" opacity=".25" />
        <path d="M50 66 L68 40 L74 44 L56 70 L49 72Z" fill="#ffc83d" />
        <path d="M68 40 L70 37 Q72 35 74.5 36.6 Q76.6 38.4 75 41 L74 44Z" fill="#ff8fa3" />
        <path d="M49 72 L50 66 L56 70Z" fill="#f3d2a2" />
        <path d="M48.6 72.6 L49.4 69.8 L52 71.4Z" fill="#23263a" />
      </g>
    </svg>
  )
}

/** Janela escura de editor, com bolinhas no topo e ações à direita. */
const slug = (t: string, lang: Lang) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, lang === 'python' ? '_' : '-')
    .replace(/^[-_]|[-_]$/g, '')
    .slice(0, 28) + (lang === 'python' ? '.py' : '.js')

const TOPIC_ICON: Record<string, { icon: ReactNode; from: string; to: string }> = {
  Qualquer: { icon: <Dices size={18} />, from: '#8a93a8', to: '#5b6478' },
  'Variáveis e contas': { icon: <Box size={18} />, from: '#5b7cff', to: '#3e63f2' },
  'Condições (if)': { icon: <GitBranch size={18} />, from: '#ff9a3d', to: '#e2551b' },
  'Laços (for/while)': { icon: <Repeat size={18} />, from: '#a77bff', to: '#6233d6' },
  Listas: { icon: <Brackets size={18} />, from: '#2fb5d6', to: '#1479a8' },
  Textos: { icon: <Type size={18} />, from: '#ff6b7a', to: '#c9273b' },
  'Condições e laços': { icon: <GitBranch size={18} />, from: '#ff9a3d', to: '#e2551b' },
  Dicionários: { icon: <Braces size={18} />, from: '#2fcf9b', to: '#0f8a63' },
  'Erros (try/except)': { icon: <ShieldAlert size={18} />, from: '#ff6b7a', to: '#b91c1c' },
  'Classes e objetos': { icon: <Box size={18} />, from: '#5b7cff', to: '#3e63f2' },
  Recursão: { icon: <Repeat size={18} />, from: '#a77bff', to: '#6233d6' },
  'Ordenar e buscar': { icon: <ArrowDownUp size={18} />, from: '#38bdf8', to: '#0b5cad' },
  Algoritmos: { icon: <Cpu size={18} />, from: '#3b3f4a', to: '#121826' },
  'Dados (tabelas)': { icon: <Table2 size={18} />, from: '#3fd6d0', to: '#0e8fa3' },
  'Debug: ache o erro': { icon: <Bug size={18} />, from: '#f43f5e', to: '#9f1239' },
}

/* ---------------- Desafios ---------------- */

type Raw = { args?: unknown[]; esperado?: unknown }
const toTests = (xs?: Raw[]) => (xs ?? []).filter((t) => Array.isArray(t?.args)).map((t) => ({ args: t.args!, expected: t.esperado }))
/** Código do aluno + biblioteca da empresa (vem depois, para os números de linha do erro continuarem certos). */
const withLib = (c: CodeChallenge, code: string) => (c.library?.code ? `${code}\n\n${c.library.code}\n` : code)
const roll = (p: number) => Math.random() < p
const ESTIMATES = [5, 10, 15, 20, 30, 45]

const askPrompt = (c: CodeChallenge, role: string, q: string) => `Você é ${c.requester?.name ?? 'quem fez o pedido'}, ${c.requester?.role ?? 'da empresa'}. Você pediu esta tarefa a um(a) ${role} de programação:
"${c.statement}"${c.changed && c.change ? `\nDepois você mudou o pedido: "${c.change.message}"` : ''}
Regra que você tem na cabeça e não escreveu: ${c.hiddenRule || 'nenhuma, o pedido está completo'}.
Casos que você vai conferir (não liste): ${[...(c.changed && c.change ? [...c.change.tests, ...c.change.hidden] : [...(c.tests ?? []), ...(c.hidden ?? [])])].map((t) => `${c.fn}(${t.args.map((a) => JSON.stringify(a)).join(', ')}) → ${JSON.stringify(t.expected)}`).join('; ')}
${(c.qa ?? []).length ? `Já conversaram:\n${c.qa!.map((x) => `- ${x.q} → ${x.a}`).join('\n')}\n` : ''}A pessoa perguntou: "${q}"
Responda como colega de trabalho num chat, em 1 a 3 frases, português informal. Responda só o que foi perguntado. Se a pergunta tocar na regra que você não escreveu, conte a regra com clareza. Não escreva código e não dê a solução.`

/** Monta um pedido do Treino (a solução da IA tem que passar nos próprios testes). */
async function buildTreino(lang: Lang, role: Role, topic: string, titles: string[]): Promise<CodeChallenge | null> {
  const ai = await getAI()
  if (!ai) throw new AIError('unavailable', 'O Claude não está disponível aqui. Abra o Mendonça pelo claude.ai.')
  const chance = SITUATIONS[role]
  const debug = topic === 'Debug: ache o erro'
  const sit = { incompleto: !debug && roll(chance.incompleto), muda: roll(chance.muda), biblioteca: !debug && roll(chance.biblioteca) }
  // A solução da IA tem que passar nos próprios testes (rodando de verdade); senão, pede outro
  let c: CodeChallenge | null = null
  for (let attempt = 0; attempt < 3 && !c; attempt++) {
    const o = await ai.json<{
      titulo?: string
      enunciado?: string
      funcao?: string
      exemplos?: { entrada?: string; saida?: string }[]
      dica?: string
      dicas?: string[]
      conceito?: unknown
      codigoInicial?: string
      solucao?: string
      testes?: Raw[]
      testesOcultos?: Raw[]
      solicitante?: { nome?: string; cargo?: string }
      regraOculta?: string
      mudanca?: { mensagem?: string; testes?: Raw[]; testesOcultos?: Raw[]; solucao?: string }
      biblioteca?: { codigo?: string; funcoes?: { assinatura?: string; descricao?: string }[] }
    }>(challengePrompt(lang, TREINO_LEVEL[role], topic, titles, sit) + (CONCEPT_ROLES.includes(role) ? conceptRule('code', seenConcepts('code')) : ''), { tier: 'complex', fresh: true })
    if (!o?.titulo || !o.enunciado || !o.funcao || !o.solucao) continue
    const cand: CodeChallenge = {
      id: uid(),
      createdAt: Date.now(),
      lang,
      level: role,
      topic,
      title: String(o.titulo),
      statement: String(o.enunciado),
      examples: (o.exemplos ?? []).filter((e) => e?.entrada).map((e) => ({ input: String(e.entrada), output: String(e.saida ?? '') })),
      hint: o.dicas?.[0] ? String(o.dicas[0]) : o.dica ? String(o.dica) : undefined,
      hints: Array.isArray(o.dicas) ? o.dicas.map(String).filter(Boolean).slice(0, 3) : undefined,
      newConcept: CONCEPT_ROLES.includes(role) ? parseConcept(o.conceito) : undefined,
      solution: String(o.solucao),
      fn: String(o.funcao),
      tests: toTests(o.testes),
      hidden: toTests(o.testesOcultos),
      code: debug ? String(o.codigoInicial ?? '') : blankStart(lang),
      solved: false,
      attempts: 0,
      requester: o.solicitante?.nome ? { name: String(o.solicitante.nome), role: String(o.solicitante.cargo ?? '') } : undefined,
      hiddenRule: sit.incompleto && o.regraOculta ? String(o.regraOculta) : undefined,
      library:
        sit.biblioteca && o.biblioteca?.codigo
          ? { code: String(o.biblioteca.codigo), docs: (o.biblioteca.funcoes ?? []).filter((f) => f?.assinatura).map((f) => ({ sig: String(f.assinatura), doc: String(f.descricao ?? '') })) }
          : undefined,
    }
    if (!cand.tests!.length) continue
    const r = await runCode(lang, withLib(cand, cand.solution!), cand.fn, [...cand.tests!, ...cand.hidden!])
    if (r.error || !r.results.every((x) => x.ok)) continue
    const m = o.mudanca
    if (sit.muda && m?.mensagem && m.solucao) {
      const change = { message: String(m.mensagem), tests: toTests(m.testes), hidden: toTests(m.testesOcultos), solution: String(m.solucao) }
      const rc = change.tests.length ? await runCode(lang, withLib(cand, change.solution), cand.fn, [...change.tests, ...change.hidden]) : null
      if (rc && !rc.error && rc.results.every((x) => x.ok)) cand.change = change
    }
    c = cand
  }
  return c
}

/** Próximo pedido já pedido em segundo plano (abre na hora ao clicar). */
const prefetched = new Map<string, Promise<CodeChallenge | null>>()
const prefetchKey = (lang: Lang, role: Role, topic: string) => `${lang}|${role}|${topic}`
export function prefetchTreino(lang: Lang, role: Role, topic: string, titles: string[]) {
  const k = prefetchKey(lang, role, topic)
  if (prefetched.has(k)) return
  const p = buildTreino(lang, role, topic, titles).catch(() => null)
  prefetched.set(k, p)
  void p.then((c) => !c && prefetched.delete(k))
}
async function takeTreino(lang: Lang, role: Role, topic: string, titles: string[]) {
  const k = prefetchKey(lang, role, topic)
  const p = prefetched.get(k)
  prefetched.delete(k)
  const ready = p ? await p : null
  if (ready) return { ...ready, id: uid(), createdAt: Date.now() }
  return buildTreino(lang, role, topic, titles)
}

function Challenges({ lang }: { lang: Lang }) {
  const history = useLiveQuery(() => db.code.orderBy('createdAt').reverse().toArray(), [], [])
  const career = useCareer('codigo')
  const role = career?.role ?? 'Estagiário'
  const [params] = useSearchParams()
  const [topic, setTopic] = useState(() => {
    const t = params.get('tema')
    return t && TOPICS.includes(t) ? t : TOPICS[0]
  })
  const [cur, setCur] = useState<CodeChallenge | null>(null)
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState<'' | 'novo' | 'rodar' | 'entregar' | 'enviar' | 'perguntar'>('')
  const [error, setError] = useState('')
  const [run, setRun] = useState<RunResult | null>(null)
  const [qaReport, setQaReport] = useState<{ ok: boolean; passed: number; total: number; fail?: { label: string; got: string; expected: string }; error?: string; changed?: boolean } | null>(null)
  const [review, setReview] = useState<{ correto: boolean; resumo: string; pontos: string[]; proximoPasso: string } | null>(null)
  const [hintLevel, setHintLevel] = useState(0)
  const [showSolution, setShowSolution] = useState(false)
  const [askOpen, setAskOpen] = useState(false)
  const [q, setQ] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const solved = history.filter((h) => h.solved).length
  const wallet = useWallet()
  /** Tarefa começada e não entregue: como no trabalho, só pega outra entregando ou trocando (paga). */
  const busy = history.find((h) => h.lang === lang && h.level === role && !h.solved && !!h.startedAt && !h.sawSolution && !h.dropped)

  const open = (c: CodeChallenge) => {
    setCur(c)
    setCode(c.code)
    setRun(null)
    setQaReport(null)
    setReview(null)
    setHintLevel(0)
    setShowSolution(false)
    setAskOpen(false)
    setError('')
  }

  const create = async () => {
    setLoading('novo')
    setError('')
    try {
      const c = await takeTreino(lang, role, topic, history.filter((h) => h.lang === lang).map((h) => h.title))
      if (!c) throw new Error()
      await db.code.add(c)
      open(c)
      playSfx('pop')
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'Não consegui criar um desafio agora. Tente de novo.')
    } finally {
      setLoading('')
    }
  }

  const persist = (patch: Partial<CodeChallenge>) => {
    if (!cur) return
    const next = { ...cur, ...patch }
    setCur(next)
    db.code.update(cur.id, patch)
  }

  const celebrate = (text: string) => {
    playSfx('ok')
    const [x, y] = centerOf(box.current)
    confetti(x, y, 70, ['#2fcf9b', '#ffd34d', '#ffffff', '#3e63f2'])
    showMascot({ pose: 'comemorando', title: 'Entregue!', text, autoHideMs: 5000 })
  }

  const visible = (c: CodeChallenge) => (c.changed && c.change ? c.change.tests : c.tests)
  const hiddenOf = (c: CodeChallenge) => (c.changed && c.change ? c.change.hidden : (c.hidden ?? []))

  const doRun = async () => {
    if (!cur) return
    setLoading('rodar')
    const r = await runCode(cur.lang, withLib(cur, code), cur.fn, visible(cur))
    setRun(r)
    setLoading('')
    persist({ code })
  }

  /** Entregar: roda os testes que você vê e os do QA. Passou tudo: entregue (ou o pedido muda). */
  const deliver = async () => {
    if (!cur || !code.trim()) return
    setLoading('entregar')
    setReview(null)
    const vis = visible(cur) ?? []
    const all = [...vis, ...hiddenOf(cur)]
    const r = await runCode(cur.lang, withLib(cur, code), cur.fn, all)
    setRun({ ...r, results: r.results.slice(0, vis.length) })
    setLoading('')
    const passed = r.results.filter((x) => x.ok).length
    if (r.error || passed < all.length) {
      const fail = r.results.find((x) => !x.ok)
      setQaReport({ ok: false, passed: r.error ? 0 : passed, total: all.length, fail, error: r.error })
      persist({ code, attempts: cur.attempts + 1, failedDeliveries: (cur.failedDeliveries ?? 0) + 1 })
      playSfx('bad')
      void logCodeError({
        track: 'codigo',
        challengeId: cur.id,
        title: cur.title,
        statement: cur.statement,
        code,
        solution: cur.changed && cur.change ? cur.change.solution : cur.solution ?? '',
        why: [r.hint, r.error ? `Deu erro: ${r.error}` : fail ? `Quebrou com ${fail.label} → ${fail.got} (esperado ${fail.expected})` : ''].filter(Boolean).join('\n'),
        concept: codeConcept(r.hint, fail?.got, cur.topic ?? 'Código'),
      }).catch(() => undefined)
      return
    }
    if (cur.change && !cur.changed) {
      setQaReport({ ok: true, passed, total: all.length, changed: true })
      persist({ code, attempts: cur.attempts + 1, changed: true })
      playSfx('pop')
      return
    }
    setQaReport({ ok: true, passed, total: all.length })
    const roleOk = (ROLES as readonly string[]).includes(cur.level)
    const overtime = !!cur.estimateMin && !!cur.startedAt && Date.now() - cur.startedAt > (cur.estimateMin * 2 + (cur.coffee ? 10 : 0)) * 60_000
    const mark = !cur.solved && roleOk && !cur.sawSolution ? { career: { role: cur.level, score: deliveryScore(cur.failedDeliveries ?? 0, cur.usedHints ?? (cur.usedHint ? 1 : 0), overtime), at: Date.now(), topic: cur.topic } } : {}
    const wasSolved = cur.solved
    persist({ code, attempts: cur.attempts + 1, solved: true, ...(wasSolved ? {} : { solvedAt: Date.now() }), ...mark })
    if (!wasSolved) celebrate(mark.career ? `Nota ${String(mark.career.score).replace('.', ',')} na entrega.` : 'Passou em todos os testes do QA.')
    // Já pede o próximo do mesmo tema em segundo plano
    if (!wasSolved && cur.topic && TOPICS.includes(cur.topic)) prefetchTreino(cur.lang, role, cur.topic, history.filter((h) => h.lang === cur.lang).map((h) => h.title))
  }

  const ask = async () => {
    if (!cur || !q.trim()) return
    setLoading('perguntar')
    setError('')
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'O Claude não está disponível aqui. Abra o Mendonça pelo claude.ai.')
      const a = (await ai.text(askPrompt(cur, cur.level, q.trim()), { fresh: true })).trim()
      persist({ qa: [...(cur.qa ?? []), { q: q.trim(), a }] })
      setQ('')
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'Não consegui perguntar agora. Tente de novo.')
    } finally {
      setLoading('')
    }
  }

  const send = async () => {
    if (!cur || !code.trim()) return
    setLoading('enviar')
    setError('')
    try {
      const r = await runCode(cur.lang, withLib(cur, code), cur.fn, visible(cur))
      setRun(r)
      const ran = r.error ? `Erro: ${r.error}` : r.results.map((x) => `${x.label} → ${x.got} (esperado ${x.expected}) ${x.ok ? 'OK' : 'ERRADO'}`).join('\n')
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'O Claude não está disponível aqui. Abra o Mendonça pelo claude.ai.')
      const o = await ai.json<{ correto?: boolean; resumo?: string; pontos?: string[]; proximoPasso?: string }>(reviewPrompt(cur, code, ran), { fresh: true })
      setReview({ correto: !!o?.correto, resumo: String(o?.resumo ?? ''), pontos: Array.isArray(o?.pontos) ? o.pontos.map(String).slice(0, 3) : [], proximoPasso: String(o?.proximoPasso ?? '') })
      persist({ code, feedback: String(o?.resumo ?? '') })
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'Não consegui corrigir agora. Seu código continua aqui; tente de novo.')
    } finally {
      setLoading('')
    }
  }

  // Sem desafio aberto: escolher o tema e ver o histórico
  if (!cur)
    return (
      <div className="grid flex-1 items-start gap-5 xl:grid-cols-[1fr_300px]">
        <div>
          <div className="mb-4 flex items-center gap-3">
            <Capybara pose="focado" size={64} />
            <div>
              <h2 className="text-xl font-bold">Nova tarefa</h2>
              <span className="mt-0.5 inline-block rounded-full bg-[#e9f9f2] px-2.5 py-0.5 text-xs font-bold text-[#0f8a63]">{role}</span>
            </div>
          </div>

          <WeakChips list={history.filter((h) => h.lang === lang)} onPick={setTopic} color="#0f8a63" />

          <div className="mb-2 text-xs font-bold tracking-wider text-muted uppercase">Tema</div>
          <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TOPICS.map((t) => {
              const on = topic === t
              const ic = TOPIC_ICON[t]
              return (
                <button key={t} onClick={() => setTopic(t)} className={`flex items-center gap-2.5 rounded-2xl border-2 p-2.5 text-left text-sm font-semibold transition ${on ? 'border-[#0f8a63] bg-[#e9f9f2]' : 'border-line bg-white hover:border-[#9fe6cb]'}`}>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white shadow-[0_6px_12px_-6px_rgba(16,24,40,.5)]" style={{ background: `linear-gradient(145deg, ${ic.from}, ${ic.to})` }}>
                    {ic.icon}
                  </span>
                  <span className="leading-tight">{t}</span>
                </button>
              )
            })}
          </div>

          {error && <p className="mb-3 text-sm font-semibold text-rose-600">{error}</p>}
          {busy ? (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-[#ffe2a8] bg-[#fffaf0] p-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#ffcf4d] text-[#5a3c00]">
                <TimerIcon size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#7a5200]">Em andamento</div>
                <div className="truncate font-bold">{busy.title}</div>
              </div>
              <button onClick={() => open(busy)} className="act-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-sm font-bold text-white" style={{ background: 'linear-gradient(145deg,#4ade80,#0f8a63)', boxShadow: '0 10px 18px -10px #0f8a63' }}>
                Continuar
              </button>
              <button
                disabled={(wallet?.saldo ?? 0) < ITEM.troca.price}
                title={(wallet?.saldo ?? 0) < ITEM.troca.price ? `Faltam ${brl(ITEM.troca.price - (wallet?.saldo ?? 0))}` : undefined}
                onClick={async () => {
                  if (!(await askConfirm(`Trocar "${busy.title}" por uma nova? Custa ${brl(ITEM.troca.price)}.`, false, { title: 'Trocar tarefa', yes: 'Trocar', no: 'Agora não' }))) return
                  if (await buy('troca', { ref: busy.id })) await db.code.update(busy.id, { dropped: true })
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-sm font-bold text-[#7a5200] ring-1 ring-[#f6dfa0] disabled:opacity-50"
              >
                <Coin size={18} /> Trocar · {brl(ITEM.troca.price)}
              </button>
            </div>
          ) : (
          <button
            onClick={create}
            disabled={!!loading || !career}
            className="act-btn inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 font-display text-base font-bold text-white disabled:opacity-70"
            style={{ background: 'linear-gradient(145deg, #2fcf9b, #0f8a63)', boxShadow: '0 12px 22px -12px #0f8a63' }}
          >
            {loading === 'novo' ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
            {loading === 'novo' ? 'Recebendo o pedido…' : 'Receber tarefa'}
          </button>
          )}
        </div>

        {/* histórico como "arquivos" */}
        <div className="overflow-hidden rounded-[20px] bg-[#16181d] text-[#e6e9f2]">
          <div className="flex items-center justify-between border-b border-white/5 bg-[#1d2027] px-4 py-3">
            <span className="text-xs font-bold tracking-wider text-[#8a93a8] uppercase">Suas tarefas</span>
            {history.length > 0 && (
              <span className="rounded-full bg-[#2fcf9b]/15 px-2 py-0.5 text-[11px] font-bold text-[#7ef0b5]">
                {solved}/{history.length}
              </span>
            )}
          </div>
          {history.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-[#8a93a8]">Nenhuma ainda.</p>
          ) : (
            <div className="thin-scroll max-h-[440px] overflow-y-auto py-1.5">
              {history.map((h) => (
                <div key={h.id} className="group flex items-center gap-2.5 px-3 py-1.5 hover:bg-white/5">
                  {h.solved ? <CheckCircle2 size={15} className="shrink-0 text-[#2fcf9b]" /> : <span className="h-[15px] w-[15px] shrink-0 rounded-full border-2 border-[#596071]" />}
                  <button onClick={() => open(h)} className="min-w-0 flex-1 text-left">
                    <div className="truncate font-mono text-[12.5px]">{slug(h.title, h.lang)}</div>
                    <div className="text-[10.5px] text-[#8a93a8]">
                      {h.level}
                      {h.career && ` · nota ${String(h.career.score).replace('.', ',')}`}
                    </div>
                  </button>
                  {h.id !== busy?.id && <button onClick={async () => (await askConfirm('Apagar esta tarefa?')) && db.code.delete(h.id)} className="rounded p-1 text-[#596071] opacity-0 transition group-hover:opacity-100 hover:text-rose-400" title="Apagar">
                    <Trash2 size={13} />
                  </button>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    )

  const started = cur.solved || !!cur.startedAt
  const hintList = cur.hints?.length ? cur.hints : cur.hint ? [cur.hint] : []
  const taken = cur.solvedAt && cur.startedAt ? Math.max(1, Math.round((cur.solvedAt - cur.startedAt) / 60000)) : null
  const hiddenCount = hiddenOf(cur).length

  return (
    <div ref={box} className="space-y-4">
      <button onClick={() => setCur(null)} className="text-xs font-bold text-muted hover:text-ink">
        ← Tarefas
      </button>
      <IdeWindow
        peekHint={`${cur.topic} ${cur.title}`}
        file={slug(cur.title, cur.lang)}
        goal={
          <>
            <div className="mb-1 font-bold text-white">{cur.title}</div>
            <p className="whitespace-pre-wrap">{cur.statement}</p>
            {cur.changed && cur.change && <p className="mt-2 whitespace-pre-wrap text-[#ffd34d]">Mudança: {cur.change.message}</p>}
          </>
        }
        actions={
          started && (
            <>
              {cur.estimateMin && cur.startedAt ? <Countdown startedAt={cur.startedAt} minutes={cur.estimateMin + (cur.coffee ? 10 : 0)} stopped={cur.solved} /> : null}
              {cur.estimateMin && cur.startedAt && !cur.solved && !cur.coffee && wallet && (
                <button
                  disabled={wallet.saldo < ITEM.cafe.price || cafeUsedToday(wallet)}
                  title={cafeUsedToday(wallet) ? 'Um café por dia' : wallet.saldo < ITEM.cafe.price ? `Faltam ${brl(ITEM.cafe.price - wallet.saldo)}` : '+10 min no prazo'}
                  onClick={async () => {
                    if (await buy('cafe', { ref: cur.id })) persist({ coffee: true })
                  }}
                  {...ide('warn')}
                >
                  <Coffee size={13} /> +10 min · {brl(ITEM.cafe.price)}
                </button>
              )}
              {hintList.length > 0 && hintLevel < hintList.length && (
                <button
                  onClick={() => {
                    const n = hintLevel + 1
                    setHintLevel(n)
                    const used = cur.usedHints ?? (cur.usedHint ? 1 : 0)
                    if (!cur.solved && n > used) persist({ usedHint: true, usedHints: n })
                  }}
                  {...ide('hint')}
                  title="Cada clique mostra uma dica mais forte"
                >
                  <Lightbulb size={13} /> Dica {hintList.length > 1 ? `${hintLevel + 1}/${hintList.length}` : ''}
                  {!cur.solved && hintLevel + 1 > (cur.usedHints ?? (cur.usedHint ? 1 : 0)) && <span className="opacity-70">−1,5</span>}
                </button>
              )}
              {cur.solution && (
                <button
                  onClick={async () => {
                    if (showSolution) return setShowSolution(false)
                    const counts = !cur.solved && !cur.sawSolution && (ROLES as readonly string[]).includes(cur.level)
                    const msg = counts ? 'Ver a solução? Entra como nota 0 na sua média de promoção.' : 'Ver a solução?'
                    if (await askConfirm(msg, false, { title: 'Ver solução', yes: 'Ver mesmo assim', no: 'Vou tentar' })) {
                      setShowSolution(true)
                      if (!cur.solved && !cur.sawSolution) persist({ sawSolution: true, ...(counts ? { career: { role: cur.level, score: 0, at: Date.now(), topic: cur.topic, fail: true } } : {}) })
                    }
                  }}
                  {...ide('ghost')}
                >
                  <Eye size={13} /> Solução
                </button>
              )}
              <button onClick={send} disabled={!!loading || !code.trim()} {...ide('ghost')} title="A Mendi lê seu código e comenta">
                {loading === 'enviar' ? <Loader2 size={13} className="animate-spin" /> : <Wand2 size={13} />} Revisão
              </button>
              <button onClick={doRun} disabled={!!loading} {...ide('run')}>
                {loading === 'rodar' ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} fill="currentColor" />} Rodar
              </button>
              <button onClick={deliver} disabled={!!loading || !code.trim()} {...ide('ok')}>
                {loading === 'entregar' ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} {loading === 'entregar' ? 'QA testando…' : 'Entregar'}
              </button>
            </>
          )
        }
      >
        <div className="grid lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
          {/* pedido, como um README */}
          <div className="thin-scroll max-h-[520px] overflow-y-auto border-b border-white/5 p-5 text-[#c9cede] lg:border-r lg:border-b-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold text-[#8a93a8]">{cur.level}</span>
              {cur.solved && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#2fcf9b]/15 px-2 py-0.5 text-[11px] font-bold text-[#7ef0b5]">
                  <CheckCircle2 size={11} /> entregue{cur.career && ` · nota ${String(cur.career.score).replace('.', ',')}`}
                </span>
              )}
              {cur.solved && !!cur.code?.trim() && (
                <Link to={`/ingles?treino=codigo&code=${cur.id}`} className="inline-flex items-center gap-1 rounded-md bg-[#7c4dff]/20 px-2 py-0.5 text-[11px] font-bold text-[#c9b8ff] transition hover:bg-[#7c4dff]/35 hover:text-white">
                  <Languages size={11} /> Explicar em inglês
                </Link>
              )}
              {cur.requester && <span className="text-[11px] text-[#8a93a8]">pedido de {cur.requester.name}{cur.requester.role && `, ${cur.requester.role}`}</span>}
            </div>
            <h2 className="font-display text-xl font-bold text-white">{cur.title}</h2>
            <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap">{cur.statement}</p>
            {cur.topic !== 'Debug: ache o erro' && <FnChip fn={cur.fn} />}
            {cur.examples.length > 0 && (
              <div className="mt-4 space-y-1.5">
                {cur.examples.map((e, i) => (
                  <div key={i} className="rounded-lg bg-black/30 px-3 py-2 font-mono text-[12.5px]">
                    <span className="text-[#596071]">&gt;</span> {e.input} <span className="text-[#596071]">→</span> <span className="text-[#7ef0b5]">{e.output}</span>
                  </div>
                ))}
              </div>
            )}
            {cur.changed && cur.change && (
              <div className="mt-4 rounded-xl border border-[#ffd34d]/30 bg-[#ffd34d]/10 px-3.5 py-2.5 text-sm text-[#ffe08a]">
                <div className="mb-0.5 text-[10.5px] font-bold tracking-wider uppercase opacity-80">{cur.requester?.name ?? 'Quem pediu'} mudou o pedido</div>
                {cur.change.message}
                {cur.change.tests.slice(0, 2).map((t, i) => (
                  <div key={i} className="mt-1.5 font-mono text-[12px] text-[#e6e9f2]">
                    {cur.fn}({t.args.map((a) => JSON.stringify(a)).join(', ')}) <span className="text-[#596071]">→</span> <span className="text-[#7ef0b5]">{JSON.stringify(t.expected)}</span>
                  </div>
                ))}
              </div>
            )}
            {cur.library && (
              <div className="mt-4 rounded-xl border border-[#5b7cff]/25 bg-[#5b7cff]/10 px-3.5 py-3">
                <div className="mb-2 flex items-center gap-1.5 text-[10.5px] font-bold tracking-wider text-[#a9b8ff] uppercase">
                  <BookOpen size={12} /> Biblioteca da empresa (já existe, só chamar)
                </div>
                <div className="space-y-2">
                  {cur.library.docs.map((d) => (
                    <div key={d.sig}>
                      <div className="font-mono text-[12.5px] text-[#e6e9f2]">{d.sig}</div>
                      <div className="text-[12.5px] leading-snug text-[#aab2c5]">{d.doc}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {cur.requester && (
              <div className="mt-4">
                {(cur.qa ?? []).map((x, i) => (
                  <div key={i} className="mb-2 text-[13px]">
                    <div className="text-[#8a93a8]">Você: {x.q}</div>
                    <div className="text-[#e6e9f2]">
                      <b>{cur.requester!.name.split(' ')[0]}:</b> {x.a}
                    </div>
                  </div>
                ))}
                {askOpen ? (
                  <div className="flex gap-2">
                    <input
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && void ask()}
                      placeholder={`Pergunte a ${cur.requester.name.split(' ')[0]}…`}
                      className="min-w-0 flex-1 rounded-lg bg-black/30 px-3 py-2 text-sm text-white outline-none placeholder:text-[#596071]"
                      autoFocus
                    />
                    <button onClick={ask} disabled={!!loading || !q.trim()} {...ide('ghost')}>
                      {loading === 'perguntar' ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                    </button>
                  </div>
                ) : (
                  <button onClick={() => setAskOpen(true)} className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#a9b8ff] hover:text-white">
                    <MessageCircleQuestion size={14} /> Perguntar a {cur.requester.name.split(' ')[0]}
                  </button>
                )}
              </div>
            )}
            {cur.newConcept && <ConceptCard concept={cur.newConcept} area="code" dark className="mt-4" />}
            {hintList.slice(0, hintLevel).map((h, i) => (
              <div key={i} className="capi-pop mt-4 rounded-xl border border-[#ffd34d]/30 bg-[#ffd34d]/10 px-3.5 py-2.5 text-sm text-[#ffe08a]">
                <Fx name="bulb" /> {hintList.length > 1 && <b>Dica {i + 1}: </b>}
                {h}
              </div>
            ))}
            {showSolution && cur.solution && <pre className="capi-pop thin-scroll mt-4 overflow-x-auto rounded-xl bg-black/30 px-3.5 py-3 font-mono text-[12.5px] leading-[1.55] text-[#e6e9f2]">{cur.changed && cur.change ? cur.change.solution : cur.solution}</pre>}
          </div>
          {started ? (
            <CodeEditor value={code} onChange={setCode} lang={cur.lang} bare onRun={() => void doRun()} onSubmit={() => !loading && code.trim() && void deliver()} />
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 p-8 text-center">
              <TimerIcon size={28} className="text-[#8a93a8]" />
              <div className="font-display text-lg font-bold text-white">Leia o pedido. Quanto tempo você leva?</div>
              <p className="max-w-xs text-sm text-[#8a93a8]">O relógio começa agora e no fim você vê se acertou a estimativa.</p>
              <div className="mt-1 flex flex-wrap justify-center gap-2">
                {ESTIMATES.map((m) => (
                  <button key={m} onClick={() => persist({ estimateMin: m, startedAt: Date.now() })} className="act-btn rounded-xl border border-white/15 bg-white/[.08] px-3.5 py-2 font-display text-sm font-bold text-white transition hover:border-[#2fcf9b] hover:bg-[#2fcf9b]/25">
                    {m} min
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        {run && (
          <div className="border-t border-white/5 px-5 py-3 font-mono text-[12.5px]">
            <div className="mb-1.5 text-[10.5px] font-bold tracking-wider text-[#596071] uppercase">Terminal · testes que você vê</div>
            {run.error && <p className="text-rose-300">{run.error}</p>}
            {run.results.map((r, i) => (
              <div key={i} className="flex items-start gap-2 text-[#c9cede]">
                {r.ok ? <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#2fcf9b]" /> : <XCircle size={14} className="mt-0.5 shrink-0 text-rose-400" />}
                <span className="min-w-0 break-all">
                  {r.label} → <b className={r.ok ? 'text-[#7ef0b5]' : 'text-rose-300'}>{r.got}</b>
                  {!r.ok && <span className="text-[#596071]"> (esperado {r.expected})</span>}
                </span>
              </div>
            ))}
            {run.hint && <p className="mt-1.5 rounded-lg bg-[#ffd34d]/10 px-2.5 py-1.5 font-sans text-[12.5px] font-semibold text-[#ffe08a]">{run.hint}</p>}
            {run.logs.length > 0 && <pre className="thin-scroll mt-2 max-h-32 overflow-auto text-[#8a93a8]">{run.logs.join('\n')}</pre>}
          </div>
        )}
      </IdeWindow>
      {error && <p className="text-sm font-semibold text-rose-600">{error}</p>}
      {started && !cur.solved && !qaReport && hiddenCount > 0 && <p className="text-xs text-muted">Na entrega, o QA roda mais {hiddenCount} testes que você não vê.</p>}
      {started && !cur.solved && !qaReport && cur.level === 'Estagiário' && cur.hiddenRule && cur.requester && !cur.qa?.length && (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#b7791f]">
          <MessageCircleQuestion size={14} /> Algo ficou sem dizer no pedido? Pergunte a {cur.requester.name.split(' ')[0]} antes de entregar.
        </p>
      )}

      {qaReport && (
        <div className={`capi-pop flex items-start gap-4 rounded-[20px] border-2 bg-white p-5 ${qaReport.ok ? (qaReport.changed ? 'border-[#ffe08a]' : 'border-[#9fe6cb]') : 'border-rose-200'}`}>
          <Capybara pose={qaReport.ok ? (qaReport.changed ? 'focado' : 'comemorando') : 'pensando'} size={78} />
          <div className="min-w-0 flex-1">
            {!qaReport.ok ? (
              <>
                <div className="font-display text-lg font-bold text-rose-600">O QA devolveu</div>
                <p className="mt-0.5 text-sm text-slate-700">
                  {qaReport.error ? `Deu erro: ${qaReport.error}` : `Passou em ${qaReport.passed} de ${qaReport.total} testes.`}
                </p>
                {qaReport.fail && (
                  <div className="mt-2 rounded-xl bg-[#16181d] px-3.5 py-2.5 font-mono text-[12.5px] text-[#c9cede]">
                    Quebrou com {qaReport.fail.label} → <b className="text-rose-300">{qaReport.fail.got}</b> <span className="text-[#8a93a8]">(esperado {qaReport.fail.expected})</span>
                  </div>
                )}
                <p className="mt-2 text-xs text-muted">Cada entrega devolvida tira 2 da nota.{cur.requester && !cur.qa?.length ? ' Faltou alguma regra? Pergunte a quem pediu.' : ''}</p>
              </>
            ) : qaReport.changed && cur.change ? (
              <>
                <div className="font-display text-lg font-bold text-[#b7791f]">QA aprovou. Mas o pedido mudou</div>
                <p className="mt-1 text-sm text-slate-700">
                  <b>{cur.requester?.name ?? 'Quem pediu'}:</b> {cur.change.message}
                </p>
                <p className="mt-2 text-xs text-muted">Ajuste o seu código e entregue de novo.</p>
              </>
            ) : (
              <>
                <div className="font-display text-lg font-bold text-[#0f8a63]">Entregue! Passou nos {qaReport.total} testes do QA</div>
                <p className="mt-0.5 text-sm text-slate-700">
                  {cur.career ? `Nota ${String(cur.career.score).replace('.', ',')} para a promoção.` : cur.sawSolution ? 'Nota 0 na promoção (você viu a solução).' : ''}
                  {cur.estimateMin && taken ? ` Você estimou ${cur.estimateMin} min e levou ${taken} min.` : ''}
                </p>
                <button onClick={() => setCur(null)} className="act-btn mt-3 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-sm font-bold text-white" style={{ background: 'linear-gradient(145deg,#4ade80,#0f8a63)', boxShadow: '0 10px 18px -10px #0f8a63' }}>
                  Próxima tarefa
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {review && (
        <div className="capi-pop flex items-start gap-4 rounded-[20px] border-2 border-[#d9e0ff] bg-white p-5">
          <Capybara pose="pensando" size={78} />
          <div className="min-w-0 flex-1">
            <div className="font-display text-lg font-bold text-[#3e63f2]">Revisão da Mendi</div>
            <p className="mt-0.5 text-sm text-slate-700">{review.resumo}</p>
            {review.pontos.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {review.pontos.map((p, i) => (
                  <li key={i} className="flex gap-2 text-sm text-slate-700">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#3e63f2]" />
                    <RichText text={p} />
                  </li>
                ))}
              </ul>
            )}
            {review.proximoPasso && <p className="mt-3 text-sm font-semibold text-slate-800">{review.proximoPasso}</p>}
            <button
              onClick={() => {
                save(`${MENTOR_KEY}-${cur.lang}`, { code, goal: `${cur.title}: ${cur.statement}`, result: null, auto: true })
                window.dispatchEvent(new CustomEvent('mendonca:mentor'))
              }}
              className="act-btn mt-3 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-sm font-bold text-white"
              style={{ background: 'linear-gradient(145deg,#8aa2ff,#3e63f2)', boxShadow: '0 10px 18px -10px #3e63f2' }}
            >
              <Wand2 size={15} /> Revisão guiada, linha por linha
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------------- Dúvidas ---------------- */

type Msg = { role: 'user' | 'capi'; text: string }
const STARTERS = ['O que é uma variável?', 'Qual a diferença entre if e else?', 'Como funciona um for?', 'O que é uma função?']

function Doubts({ lang }: { lang: Lang }) {
  const [msgs, setMsgs] = useState<Msg[]>(() => load<Msg[]>(CHAT_KEY, []))
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [live, setLive] = useState('')
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    save(CHAT_KEY, msgs.slice(-40))
  }, [msgs])
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [msgs, live])

  const ask = async (text: string) => {
    const t = text.trim()
    if (!t || busy) return
    const history = msgs
    setMsgs([...history, { role: 'user', text: t }])
    setQ('')
    setBusy(true)
    setLive('')
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'O Claude não está disponível aqui. Abra o Mendonça pelo claude.ai.')
      const out = await ai.text(chatPrompt(lang, history, t), { fresh: true, onText: setLive })
      setMsgs((m) => [...m, { role: 'capi', text: out.trim() }])
    } catch (e) {
      setMsgs((m) => [...m, { role: 'capi', text: e instanceof AIError ? e.message : 'Ops, não consegui responder agora. Tenta de novo?' }])
    } finally {
      setBusy(false)
      setLive('')
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col" style={{ maxHeight: 'max(560px, calc(100vh - 380px))' }}>
      <div className="thin-scroll flex-1 space-y-4 overflow-y-auto px-1 pb-4">
        {msgs.length === 0 && !busy && (
          <div className="flex flex-col items-center py-8 text-center">
            <Capybara pose="estudando" size={104} />
            <p className="mt-2 font-display text-lg font-bold">O que você quer entender?</p>
            <p className="text-sm text-muted">Pode colar seu código também.</p>
            <div className="mt-5 grid w-full max-w-xl gap-2.5 sm:grid-cols-2">
              {STARTERS.map((s, i) => {
                const ic = Object.values(TOPIC_ICON)[i + 1]
                return (
                  <button key={s} onClick={() => ask(s)} className="flex items-center gap-3 rounded-2xl border-2 border-line bg-white p-3 text-left text-sm font-semibold transition hover:-translate-y-0.5 hover:border-[#9fe6cb]">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white" style={{ background: `linear-gradient(145deg, ${ic.from}, ${ic.to})` }}>
                      {ic.icon}
                    </span>
                    {s}
                  </button>
                )
              })}
            </div>
          </div>
        )}
        {msgs.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[80%] rounded-2xl rounded-br-md bg-[#0f8a63] px-4 py-2.5 text-sm whitespace-pre-wrap text-white">{m.text}</div>
            </div>
          ) : (
            <div key={i} className="flex items-start gap-2">
              <Capybara pose="estudando" size={38} alive={false} />
              <div className="max-w-[85%] min-w-0 rounded-2xl rounded-tl-md bg-[#f6f7f9] px-4 py-3">
                <RichText text={m.text} />
              </div>
            </div>
          ),
        )}
        {busy && (
          <div className="flex items-start gap-2">
            <Capybara pose="pensando" size={38} alive={false} />
            <div className="max-w-[85%] min-w-0 rounded-2xl rounded-tl-md bg-[#f6f7f9] px-4 py-3">{live ? <RichText text={live} /> : <Loader2 size={16} className="animate-spin text-muted" />}</div>
          </div>
        )}
        <div ref={end} />
      </div>
      <div className="flex items-end gap-2 rounded-2xl border border-line bg-[#f7f8fb] p-2">
        {msgs.length > 0 && (
          <button onClick={() => setMsgs([])} className="rounded-xl p-2.5 text-muted hover:bg-[#f6f7f9] hover:text-ink" title="Limpar conversa">
            <Trash2 size={17} />
          </button>
        )}
        <textarea
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              ask(q)
            }
          }}
          rows={Math.min(6, Math.max(1, q.split('\n').length))}
          placeholder="Escreva sua dúvida…"
          className="thin-scroll max-h-40 flex-1 resize-none rounded-xl bg-transparent px-2 py-2.5 text-sm outline-none"
        />
        <button onClick={() => ask(q)} disabled={busy || !q.trim()} className="act-btn grid h-11 w-11 place-items-center rounded-xl text-white disabled:opacity-50" style={{ background: 'linear-gradient(145deg, #2fcf9b, #0f8a63)' }} aria-label="Enviar">
          <Send size={17} />
        </button>
      </div>
    </div>
  )
}

/* ---------------- Meu código: a Mendi como mentora ---------------- */

type Step = { line: number; kind: 'pergunta' | 'sugestao' | 'erro' | 'elogio'; text: string; hint: string; piece: string; marker: number }
type Mentoring = { summary: string; capiCode: string; steps: Step[]; done?: boolean; grade?: number; verdict?: string; tips?: string[] }
const MENTOR_KEY = 'mendonca-code-mentor'

const numbered = (code: string) =>
  code
    .split('\n')
    .map((l, i) => `${String(i + 1).padStart(2, ' ')}| ${l}`)
    .join('\n')

const mentorPrompt = (lang: Lang, code: string, goal: string, doubt: string) => `Você é a Mendi, mentora de programação de alguém que está começando. Seu jeito: um professor sentado do lado, que faz o aluno PENSAR. Nunca entregue a resposta pronta de mão beijada.
Linguagem: ${LANG_NAME[lang]}.
O que o código deve fazer: ${goal.trim() || '(o aluno não disse; deduza pelo código)'}
${doubt.trim() ? `Dúvida do aluno: ${doubt.trim()}` : ''}

Código do aluno (com número das linhas):
${numbered(code)}

Monte:
1) "codigoCapi": a MELHOR versão desse código (simples, limpa, do jeito que um iniciante entende), mas com os trechos-chave que o aluno precisa descobrir trocados por marcadores [[1]], [[2]]... (de 1 a 4 marcadores). O resto do código aparece normal.
2) "passos": de 2 a 5 orientações, em ordem, cada uma apontando para uma linha do código DO ALUNO. Escreva como perguntas ou sugestões que guiam, por exemplo: "Na linha 3, por que usar while aqui? Um for não deixaria mais simples?", "Essa variável na linha 5 muda em algum momento?", "E se a lista vier vazia?". Inclua um elogio se algo estiver bom.
Cada passo pode estar ligado a um marcador do codigoCapi (o trecho que vai nele).
3) Avalie se o código JÁ CUMPRE o objetivo (funciona, sem erro que quebre o resultado). Se cumprir, dê uma nota de 0 a 10 (seja justo: 10 é impecável) e no máximo 2 melhorias opcionais curtas; nesse caso "passos" pode vir vazio e o codigoCapi pode vir SEM marcadores.
Responda SOMENTE com JSON:
{"cumpre":false,"nota":7,"veredito":"1 frase curta, tipo: Faz o que foi pedido, só dava pra simplificar o laço.","melhorias":["até 2, opcionais"],"resumo":"1 ou 2 frases: o que o código faz e como está","codigoCapi":"...","passos":[{"linha":3,"tipo":"pergunta|sugestao|erro|elogio","texto":"a pergunta/sugestão curta","pista":"uma dica a mais, se ele travar (sem dar o código)","marcador":1,"trecho":"o código exato que vai no marcador 1 (vazio se não tiver marcador)"}]}`

const followPrompt = (lang: Lang, code: string, goal: string, m: Mentoring | null, history: Msg[], q: string) => `Você é a Mendi, mentora de programação de um iniciante (${LANG_NAME[lang]}). Guie com perguntas e dicas curtas; não entregue o código completo. Se ele acertar, comemore e aponte o próximo passo.
Objetivo: ${goal.trim() || '(não informado)'}
Código atual do aluno:
${numbered(code)}
${m ? `Sua análise anterior: ${m.summary}\nOrientações: ${m.steps.map((s) => `linha ${s.line}: ${s.text}`).join(' | ')}` : ''}

${history
  .slice(-8)
  .map((x) => `${x.role === 'user' ? 'Aluno' : 'Mendi'}: ${x.text}`)
  .join('\n\n')}

Aluno: ${q}

Mendi:`


/** Código da Mendi com os trechos escondidos ([[n]]) virando cadeados até você revelar. */
function CapiCode({ code, steps, open, className = 'max-h-[300px] rounded-2xl' }: { code: string; steps: Step[]; open: Set<number>; className?: string }) {
  const parts = code.split(/\[\[(\d+)\]\]/g)
  return (
    <pre className={`thin-scroll overflow-auto bg-[#16181d] px-4 py-3 font-mono text-[13px] leading-[1.65] text-[#e6e9f2] ${className}`}>
      {parts.map((p, i) => {
        if (i % 2 === 0) return <span key={i}>{p}</span>
        const n = Number(p)
        const piece = steps.find((s) => s.marker === n)?.piece
        return open.has(n) && piece ? (
          <span key={i} className="capi-pop rounded bg-[#7ef0b5]/15 px-0.5 text-[#7ef0b5]">
            {piece}
          </span>
        ) : (
          <span key={i} className="mx-0.5 inline-flex items-center gap-1 rounded-md bg-[#ffd34d]/20 px-1.5 align-middle text-[11px] font-bold text-[#ffd34d]">
            <Lock size={10} /> {n}
          </span>
        )
      })}
    </pre>
  )
}

function Mentor({ lang }: { lang: Lang }) {
  const saved = load<{ code: string; goal: string; result: Mentoring | null; auto?: boolean }>(`${MENTOR_KEY}-${lang}`, { code: '', goal: '', result: null })
  const [code, setCode] = useState(saved.code)
  const [goal, setGoal] = useState(saved.goal)
  const [result, setResult] = useState<Mentoring | null>(saved.result)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cur, setCur] = useState(0)
  const [opened, setOpened] = useState<Set<number>>(new Set())
  const [hints, setHints] = useState<Set<number>>(new Set())
  const [chat, setChat] = useState<Msg[]>([])
  const [q, setQ] = useState('')
  const [live, setLive] = useState('')
  const [chatBusy, setChatBusy] = useState(false)
  const [run, setRun] = useState<RunResult | null>(null)

  useEffect(() => {
    save(`${MENTOR_KEY}-${lang}`, { code, goal, result })
  }, [code, goal, result, lang])

  const analyze = async () => {
    if (!code.trim()) return
    setBusy(true)
    setError('')
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'O Claude não está disponível aqui. Abra o Mendonça pelo claude.ai.')
      const o = await ai.json<{ cumpre?: boolean; nota?: number; veredito?: string; melhorias?: string[]; resumo?: string; codigoCapi?: string; passos?: { linha?: number; tipo?: string; texto?: string; pista?: string; trecho?: string; marcador?: number }[] }>(mentorPrompt(lang, code, goal, ''), { fresh: true })
      const steps: Step[] = (o?.passos ?? [])
        .filter((p) => p?.texto)
        .slice(0, 5)
        .map((p) => ({
          line: Math.max(0, Math.round(Number(p.linha) || 0)),
          kind: (['pergunta', 'sugestao', 'erro', 'elogio'].includes(String(p.tipo)) ? p.tipo : 'pergunta') as Step['kind'],
          text: String(p.texto),
          hint: String(p.pista ?? ''),
          piece: String(p.trecho ?? ''),
          marker: Math.round(Number(p.marcador) || 0),
        }))
      const grade = Math.max(0, Math.min(10, Math.round(Number(o?.nota) || 0)))
      const done = !!o?.cumpre && grade >= 6
      const res: Mentoring = {
        summary: String(o?.resumo ?? ''),
        capiCode: String(o?.codigoCapi ?? ''),
        steps,
        done,
        grade,
        verdict: String(o?.veredito ?? ''),
        tips: Array.isArray(o?.melhorias) ? o.melhorias.map(String).filter(Boolean).slice(0, 2) : [],
      }
      setResult(res)
      if (done) {
        // Guarda na biblioteca (o mesmo código atualiza o registro em vez de duplicar)
        const same = await db.snippets.filter((x) => x.lang === lang && x.code.trim() === code.trim()).first()
        const rec = { lang, goal: goal.trim(), code, grade, verdict: res.verdict ?? '', tips: res.tips ?? [], capiCode: res.capiCode.replace(/\[\[(\d+)\]\]/g, (_, n) => steps.find((st) => st.marker === Number(n))?.piece ?? '') }
        if (same) await db.snippets.update(same.id, rec)
        else await db.snippets.add({ id: uid(), createdAt: Date.now(), ...rec })
        playSfx('ok')
        const [x, y] = centerOf(document.getElementById('mentor-grade'))
        window.setTimeout(() => confetti(x || innerWidth / 2, y || innerHeight / 2, 70, ['#2fcf9b', '#ffd34d', '#ffffff', '#3e63f2']), 80)
      }
      setOpened(new Set())
      setHints(new Set())
      setChat([])
      setCur(0)
      playSfx('pop')
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'Não consegui analisar agora. Seu código continua aqui; tente de novo.')
    } finally {
      setBusy(false)
    }
  }  // Veio do Treino ("Revisão guiada"): já pede a revisão
  const autoRan = useRef(false)
  useEffect(() => {
    if (saved.auto && !autoRan.current && code.trim()) {
      autoRan.current = true
      void analyze()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps


  const ask = async (text: string) => {
    const t = text.trim()
    if (!t || chatBusy) return
    const history = chat
    setChat([...history, { role: 'user', text: t }])
    setQ('')
    setChatBusy(true)
    setLive('')
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'O Claude não está disponível aqui. Abra o Mendonça pelo claude.ai.')
      const out = await ai.text(followPrompt(lang, code, goal, result, history, t), { fresh: true, onText: setLive })
      setChat((m) => [...m, { role: 'capi', text: out.trim() }])
    } catch (e) {
      setChat((m) => [...m, { role: 'capi', text: e instanceof AIError ? e.message : 'Ops, não consegui responder agora.' }])
    } finally {
      setChatBusy(false)
      setLive('')
    }
  }

  const toggle = (set: Set<number>, n: number) => {
    const s = new Set(set)
    if (s.has(n)) s.delete(n)
    else s.add(n)
    return s
  }

  const steps = result?.steps ?? []
  const step = steps[cur]
  const markers = new Map<number, number>()
  if (!result?.done) steps.forEach((st, i) => st.line > 0 && !markers.has(st.line) && markers.set(st.line, i))
  const file = lang === 'python' ? 'main.py' : 'main.js'
  const pose: CapiPose = step?.kind === 'elogio' ? 'comemorando' : step?.kind === 'erro' ? 'pensando' : 'estudando'

  const reveal = async (st: Step, i: number) => {
    if (!opened.has(st.marker) && !hints.has(i) && st.hint && !(await askConfirm('Tenta com a dica antes?', false, { title: 'Abrir o trecho', yes: 'Abrir mesmo assim', no: 'Ver a dica' }))) {
      setHints((h) => new Set(h).add(i))
      return
    }
    setOpened((o) => toggle(o, st.marker))
  }

  return (
    <div className="space-y-4">
      {/* Editor no estilo de uma IDE: seu código e a versão da Mendi lado a lado */}
      <IdeWindow
        file={file}
        className="rounded-[22px]"
        goal={goal.trim() ? <p>{goal}</p> : undefined}
        actions={
          (
            <button onClick={async () => setRun(await runCode(lang, code))} disabled={!code.trim()} className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-40">
              <Play size={13} fill="currentColor" /> Rodar
            </button>
          )
        }
      >
        <div className="grid lg:grid-cols-2">
          <CodeEditor value={code} onChange={setCode} lang={lang} highlight={result?.done ? undefined : step?.line || undefined} tall bare markers={markers} onMarker={setCur} />
          <div className="flex min-h-[200px] flex-col border-t border-white/5 lg:border-t-0 lg:border-l">
            <div className="flex items-center gap-2 border-b border-white/5 px-4 py-2 font-mono text-xs text-[#8a93a8]">
              <span className="h-2 w-2 rounded-full bg-[#2fcf9b]" /> versão da Mendi
            </div>
            {result?.capiCode ? (
              <CapiCode code={result.capiCode} steps={steps} open={result.done ? new Set(steps.map((st) => st.marker)) : opened} className="h-[420px] flex-1" />
            ) : (
              <div className="grid flex-1 place-items-center px-6 text-center text-sm text-[#8a93a8]">
                <div>
                  <Capybara pose="pensando" size={86} />
                  <p className="mt-2">Escreva seu código ao lado e peça ajuda.</p>
                  <p className="mt-1 text-xs text-[#596071]">As partes importantes da minha versão ficam trancadas até você descobrir.</p>
                </div>
              </div>
            )}
          </div>
        </div>
        {run && (
          <pre className="thin-scroll max-h-36 overflow-auto border-t border-white/5 px-4 py-2.5 font-mono text-[12.5px] text-[#c9cede]">
            {run.error ? <span className="text-rose-300">{run.error}</span> : run.logs.length ? run.logs.join('\n') : '(nada impresso; use console.log)'}
          </pre>
        )}
        <div className="flex flex-wrap items-center gap-2 border-t border-white/5 bg-[#1d2027] p-3">
          <input
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && analyze()}
            placeholder="O que o código deve fazer? (ex.: calcular o fatorial)"
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#16181d] px-3.5 py-2.5 text-sm text-white placeholder:text-[#596071] outline-none focus:border-[#2fcf9b]"
          />
          <button onClick={analyze} disabled={busy || !code.trim()} className="act-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50" style={{ background: 'linear-gradient(145deg, #2fcf9b, #0f8a63)' }}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />} {busy ? 'Lendo…' : result ? 'Revisar de novo' : 'Pedir ajuda'}
          </button>
        </div>
      </IdeWindow>
      {error && <p className="text-sm font-semibold text-rose-600">{error}</p>}

      {/* Aprovado: nota e fim */}
      {result?.done && (
        <div id="mentor-grade" className="capi-pop flex flex-wrap items-center gap-5 rounded-[22px] border-2 border-[#9fe6cb] bg-white p-5">
          <GradeRing grade={result.grade ?? 0} />
          <div className="min-w-[220px] flex-1">
            <div className="font-display text-xl font-extrabold text-[#0f8a63]">Missão cumprida!</div>
            <p className="mt-1 text-[15px] text-slate-700">{result.verdict}</p>
            {(result.tips?.length ?? 0) > 0 && (
              <div className="mt-3">
                <div className="mb-1.5 text-[11px] font-bold tracking-wider text-muted uppercase">Dava pra melhorar</div>
                <ul className="space-y-1.5">
                  {result.tips!.map((t, i) => (
                    <li key={i} className="flex gap-2 text-sm text-slate-700">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0f8a63]" />
                      <RichText text={t} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="mt-3 text-xs font-semibold text-muted">Guardado na Biblioteca.</p>
          </div>
          <Capybara pose="comemorando" size={92} />
        </div>
      )}

      {/* Comentários da Mendi, um de cada vez */}
      {result && !result.done && (
        <Card className="p-5">
          {result.summary && <p className="mb-4 border-b border-line pb-4 text-sm text-slate-600">{result.summary}</p>}
          {step ? (
            <div key={cur} className="capi-pop flex items-start gap-4">
              <Capybara pose={pose} size={78} />
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex items-center gap-2">
                  {step.line > 0 && <span className="rounded-md bg-[#16181d] px-2 py-0.5 font-mono text-[11px] font-bold text-[#ffd34d]">linha {step.line}</span>}
                  <span className="ml-auto flex items-center gap-1">
                    {steps.map((_, i) => (
                      <button key={i} onClick={() => setCur(i)} className={`h-2 rounded-full transition-all ${i === cur ? 'w-5 bg-[#0f8a63]' : 'w-2 bg-[#d6d9e2] hover:bg-[#9aa3b2]'}`} aria-label={`Comentário ${i + 1}`} />
                    ))}
                  </span>
                </div>
                <div className="text-[15px] leading-relaxed text-slate-800">
                  <RichText text={step.text} />
                </div>
                {hints.has(cur) && step.hint && (
                  <div className="capi-pop mt-3 rounded-xl bg-[#fff6dc] px-3.5 py-2.5 text-sm text-[#7a5a00]">
                    <RichText text={step.hint} />
                  </div>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {step.hint && !hints.has(cur) && (
                    <button onClick={() => setHints((h) => new Set(h).add(cur))} className="inline-flex items-center gap-1.5 rounded-xl bg-[#fff6dc] px-3 py-2 text-xs font-bold text-[#7a5a00] hover:brightness-95">
                      <Lightbulb size={14} /> Dica
                    </button>
                  )}
                  {step.marker > 0 && step.piece && (
                    <button onClick={() => reveal(step, cur)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#16181d] px-3 py-2 text-xs font-bold text-[#ffd34d] hover:brightness-125">
                      <Lock size={13} /> {opened.has(step.marker) ? 'Trancar de novo' : `Abrir trecho ${step.marker}`}
                    </button>
                  )}
                  <span className="ml-auto flex gap-2">
                    <button onClick={() => setCur((c) => Math.max(0, c - 1))} disabled={cur === 0} className="act-btn rounded-xl px-3 py-2 font-display text-xs font-bold text-white disabled:opacity-40" style={{ background: 'linear-gradient(145deg,#94a3b8,#475569)', boxShadow: '0 10px 18px -10px #475569' }}>
                      Anterior
                    </button>
                    <button onClick={() => setCur((c) => Math.min(steps.length - 1, c + 1))} disabled={cur >= steps.length - 1} className="act-btn rounded-xl px-3 py-2 font-display text-xs font-bold text-white disabled:opacity-40" style={{ background: 'linear-gradient(145deg,#4ade80,#0f8a63)', boxShadow: '0 10px 18px -10px #0f8a63' }}>
                      Próximo
                    </button>
                  </span>
                </div>
              </div>
            </div>
          ) : null}

          {/* conversa */}
          {(chat.length > 0 || chatBusy) && (
            <div className="thin-scroll mt-5 max-h-[320px] space-y-3 overflow-y-auto border-t border-line pt-4">
              {chat.map((m, i) =>
                m.role === 'user' ? (
                  <div key={i} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#0f8a63] px-3.5 py-2 text-sm whitespace-pre-wrap text-white">{m.text}</div>
                  </div>
                ) : (
                  <div key={i} className="flex items-start gap-2">
                    <Capybara pose="estudando" size={34} alive={false} />
                    <div className="max-w-[88%] rounded-2xl rounded-tl-md bg-[#f6f7f9] px-3.5 py-2.5">
                      <RichText text={m.text} />
                    </div>
                  </div>
                ),
              )}
              {chatBusy && <div className="ml-10 max-w-[88%] rounded-2xl rounded-tl-md bg-[#f6f7f9] px-3.5 py-2.5">{live ? <RichText text={live} /> : <Loader2 size={16} className="animate-spin text-muted" />}</div>}
            </div>
          )}
          <div className="mt-4 flex items-end gap-2">
            <textarea
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  ask(step ? `(sobre a linha ${step.line}) ${q}` : q)
                }
              }}
              rows={Math.min(5, Math.max(1, q.split('\n').length))}
              placeholder="Responder ou perguntar…"
              className="thin-scroll max-h-32 flex-1 resize-none rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a63]"
            />
            <button onClick={() => ask(step ? `(sobre a linha ${step.line}) ${q}` : q)} disabled={chatBusy || !q.trim()} className="act-btn grid h-11 w-11 place-items-center rounded-xl text-white disabled:opacity-50" style={{ background: 'linear-gradient(145deg, #2fcf9b, #0f8a63)' }} aria-label="Enviar">
              <Send size={17} />
            </button>
          </div>
        </Card>
      )}
    </div>
  )
}

/** Nota de 0 a 10 num anel colorido. */
export function GradeRing({ grade, size = 96 }: { grade: number; size?: number }) {
  const r = 40
  const c = 2 * Math.PI * r
  const color = grade >= 9 ? '#0f8a63' : grade >= 7 ? '#2fb5d6' : '#e08a00'
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`Nota ${grade}`} className="shrink-0">
      <circle cx="50" cy="50" r={r} fill="none" stroke="#eef0f4" strokeWidth="10" />
      <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - grade / 10)} transform="rotate(-90 50 50)" style={{ transition: 'stroke-dashoffset .8s ease' }} />
      <text x="50" y="58" textAnchor="middle" fontFamily="Sora, sans-serif" fontSize="30" fontWeight="800" fill="#121826">
        {grade}
      </text>
    </svg>
  )
}

/* ---------------- Biblioteca: códigos aprovados ---------------- */
export function Library() {
  const list = useLiveQuery(() => db.snippets.orderBy('createdAt').reverse().toArray(), [], [])
  const [open, setOpen] = useState<CodeReview | null>(null)
  const [tab, setTab] = useState<'seu' | 'mendi'>('seu')
  const title = (r: CodeReview) => r.goal || r.code.split('\n').find((l) => l.trim())?.trim().slice(0, 60) || 'Código'

  if (!list.length)
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
        <Capybara pose="estudando" size={104} />
        <p className="mt-2 font-display text-lg font-bold">Sua biblioteca está vazia</p>
        <p className="max-w-sm text-sm text-muted">Quando a Mendi aprovar um código seu em Falar com a Mendi → Revisar meu código, ele fica guardado aqui com a nota.</p>
      </div>
    )

  if (open)
    return (
      <div className="space-y-4">
        <button onClick={() => setOpen(null)} className="text-xs font-bold text-muted hover:text-ink">
          ← Biblioteca
        </button>
        <div className="flex flex-wrap items-center gap-5">
          <GradeRing grade={open.grade} size={84} />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-bold">{title(open)}</h2>
            <p className="mt-1 text-sm text-slate-700">{open.verdict}</p>
            <p className="mt-1 text-xs text-muted">
              {LANG_NAME[open.lang]} · {new Date(open.createdAt).toLocaleDateString('pt-BR')}
            </p>
          </div>
        </div>
        {open.tips.length > 0 && (
          <div className="rounded-2xl bg-[#f6f7f9] p-4">
            <div className="mb-1.5 text-[11px] font-bold tracking-wider text-muted uppercase">Dava pra melhorar</div>
            <ul className="space-y-1.5">
              {open.tips.map((t, i) => (
                <li key={i} className="flex gap-2 text-sm text-slate-700">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0f8a63]" />
                  <RichText text={t} />
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="overflow-hidden rounded-[20px] bg-[#16181d]">
          <div className="flex gap-1 border-b border-white/5 bg-[#1d2027] px-3 py-2">
            {(['seu', 'mendi'] as const).map((k) =>
              k === 'mendi' && !open.capiCode ? null : (
                <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-1 font-mono text-xs ${tab === k ? 'bg-[#16181d] text-white' : 'text-[#8a93a8] hover:text-white'}`}>
                  {k === 'seu' ? `seu ${open.lang === 'python' ? 'main.py' : 'main.js'}` : 'versão da Mendi'}
                </button>
              ),
            )}
          </div>
          <pre className="thin-scroll max-h-[420px] overflow-auto px-4 py-3 font-mono text-[13px] leading-[1.65] text-[#e6e9f2]">{tab === 'mendi' && open.capiCode ? open.capiCode : open.code}</pre>
        </div>
        <button onClick={async () => (await askConfirm('Tirar este código da biblioteca?')) && (await db.snippets.delete(open.id), setOpen(null))} className="text-xs font-bold text-rose-600 hover:underline">
          Apagar da biblioteca
        </button>
      </div>
    )

  const avg = list.reduce((a, r) => a + r.grade, 0) / list.length
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="font-display text-xl font-bold">Biblioteca</h2>
        <span className="rounded-full bg-[#e9f9f2] px-2.5 py-1 text-xs font-bold text-[#0f8a63]">
          {list.length} código{list.length > 1 ? 's' : ''} · média {avg.toFixed(1).replace('.', ',')}
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((r) => (
          <button
            key={r.id}
            onClick={() => {
              setOpen(r)
              setTab('seu')
            }}
            className="group flex flex-col gap-3 rounded-[20px] border-2 border-line bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-[#9fe6cb]"
          >
            <div className="flex items-start gap-3">
              <GradeRing grade={r.grade} size={52} />
              <div className="min-w-0 flex-1">
                <div className="line-clamp-2 text-sm font-bold">{title(r)}</div>
                <div className="mt-0.5 text-[11px] text-muted">
                  {LANG_NAME[r.lang]} · {new Date(r.createdAt).toLocaleDateString('pt-BR')}
                </div>
              </div>
            </div>
            <pre className="line-clamp-3 overflow-hidden rounded-xl bg-[#16181d] px-3 py-2 font-mono text-[11.5px] leading-[1.5] text-[#c9cede]">{r.code}</pre>
          </button>
        ))}
      </div>
    </div>
  )
}
