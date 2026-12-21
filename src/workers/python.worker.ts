// Python de verdade no navegador: MicroPython (WebAssembly) rodando fora da página,
// para um laço infinito não travar o site (a página encerra o worker se demorar).
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript/micropython.mjs'
import wasmData from '@micropython/micropython-webassembly-pyscript/micropython.wasm?inline'

const WASM_URL = 'mendonca-micropython.wasm'
const bytes = (() => {
  const b64 = wasmData.slice(wasmData.indexOf(',') + 1)
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
})()
// O MicroPython baixa o .wasm pela URL: aqui ele vem de dentro do próprio código
const realFetch = self.fetch.bind(self)
self.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  const u = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (u.includes(WASM_URL)) return Promise.resolve(new Response(bytes, { headers: { 'Content-Type': 'application/wasm' } }))
  return realFetch(input, init)
}) as typeof fetch

/** JSON escrito como Python: null → None, true/false → True/False (fora das aspas). */
function pyLit(s: string): string {
  return s.replace(/"(?:[^"\\]|\\.)*"|\b(null|true|false)\b/g, (m, w) => (w ? ({ null: 'None', true: 'True', false: 'False' } as Record<string, string>)[w] : m))
}

/** Mesmo formato do esperado: [4, true] e [4,true] aparecem igual. */
const tidy = (s: string) => {
  try {
    return JSON.stringify(JSON.parse(s))
  } catch {
    return s
  }
}

type Msg = { code: string; fn?: string; tests?: { args: unknown[]; expected: unknown }[]; data?: unknown }

const RUNNER = `
import json
def __mx_norm(v):
    if isinstance(v, tuple):
        return [__mx_norm(x) for x in v]
    if isinstance(v, list):
        return [__mx_norm(x) for x in v]
    if isinstance(v, dict):
        return {str(k): __mx_norm(x) for k, x in v.items()}
    return v
def __mx_eq(a, b):
    if isinstance(a, bool) or isinstance(b, bool):
        return a is b or a == b and type(a) == type(b)
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return abs(a - b) <= 1e-6 * max(1, abs(a), abs(b))
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(__mx_eq(x, y) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return set(a.keys()) == set(b.keys()) and all(__mx_eq(a[k], b[k]) for k in a)
    return a == b
def __mx_show(v):
    try:
        return json.dumps(__mx_norm(v))
    except Exception:
        return repr(v)
def __mx_run(fn, tests):
    out = []
    for t in tests:
        try:
            got = fn(*t['args'])
            out.append({'ok': __mx_eq(__mx_norm(got), t['expected']), 'got': __mx_show(got)})
        except Exception as e:
            tb = ''
            try:
                import io, sys
                buf = io.StringIO()
                sys.print_exception(e, buf)
                tb = buf.getvalue()
            except Exception:
                tb = type(e).__name__ + ': ' + str(e)
            out.append({'ok': False, 'got': '', 'tb': tb or (type(e).__name__ + ': ' + str(e))})
    return json.dumps(out)
`

/** Traceback do MicroPython em português simples, com a linha do seu código. */
function explain(raw: string): string {
  const lines = raw.trim().split('\n')
  const last = lines[lines.length - 1] ?? raw
  const lineNo = [...raw.matchAll(/File "<stdin>", line (\d+)/g)].pop()?.[1]
  const [kind, ...rest] = last.split(': ')
  const msg = rest.join(': ')
  const pt: Record<string, string> = {
    NameError: 'nome que não existe (variável ou função com nome errado?)',
    SyntaxError: 'erro de escrita (dois-pontos, parênteses, aspas ou indentação)',
    IndentationError: 'indentação errada (os espaços no começo da linha)',
    TypeError: 'tipo errado (ex.: somar texto com número)',
    IndexError: 'posição que não existe na lista',
    KeyError: 'chave que não existe no dicionário',
    ZeroDivisionError: 'divisão por zero',
    ValueError: 'valor inválido',
    AttributeError: 'esse tipo não tem esse método ou atributo',
    ImportError: 'módulo que não existe aqui',
  }
  const nice = pt[kind] ? `${kind}: ${pt[kind]}` : last
  return `${lineNo ? `Linha ${lineNo}: ` : ''}${nice}${msg && pt[kind] ? ` (${msg})` : ''}`
}

// Já liga o MicroPython ao nascer: o worker de reserva fica pronto antes de você clicar em Rodar
let sink: (s: string) => void = () => {}
const ready = loadMicroPython({ url: WASM_URL, stdout: (s: string) => sink(s), stderr: (s: string) => sink(s), heapsize: 16 * 1024 * 1024 })
ready.catch(() => {})

;(self as unknown as { onmessage: (e: MessageEvent<Msg>) => void }).onmessage = async (e: MessageEvent<Msg>) => {
  const { code, fn, tests, data } = e.data
  const logs: string[] = []
  const results: { label: string; ok: boolean; got: string; expected: string }[] = []
  let error: string | undefined
  let hint: string | undefined
  let value: unknown
  sink = (s: string) => {
    if (logs.length < 300) logs.push(s)
  }
  try {
    const mp = await ready
    try {
      if (data !== undefined) mp.globals.set('__mx_data', JSON.stringify(data))
      mp.runPython(code)
      mp.runPython(RUNNER)
      if (fn) {
        const f = mp.globals.get(fn)
        if (f === undefined) error = `Não achei a função ${fn}. Confira o nome.`
        else if (tests?.length) {
          mp.globals.set('__mx_tests', JSON.stringify(tests))
          mp.runPython(`__mx_out = __mx_run(${fn}, json.loads(__mx_tests))`)
          const out = (JSON.parse(String(mp.globals.get('__mx_out') ?? '[]')) ?? []) as { ok: boolean; got: string; tb?: string }[]
          const show = (v: unknown) => pyLit(JSON.stringify(v) ?? String(v))
          tests.forEach((t, i) =>
            results.push({
              label: `${fn}(${t.args.map(show).join(', ')})`,
              ok: !!out[i]?.ok,
              got: out[i]?.tb ? `Erro: ${explain(out[i].tb!)}` : pyLit(tidy(out[i]?.got ?? '?')),
              expected: show(t.expected),
            }),
          )
          // Devolveu None: quase sempre é print no lugar de return (ou faltou o return)
          if (results.some((r) => !r.ok && r.got === 'None') && !tests.some((t) => t.expected === null))
            hint = logs.join('').trim() ? 'Você usou print? A função precisa de return para devolver o valor.' : 'A função não devolveu nada (None). Faltou o return?'
        }
      }
      // Pipeline: a função "transformar" recebe as linhas e devolve as novas
      if (data !== undefined && !fn) {
        mp.runPython(`__mx_val = json.dumps(transformar(json.loads(__mx_data)))`)
        value = JSON.parse(String(mp.globals.get('__mx_val')))
      }
    } catch (err) {
      error = explain(String((err as Error)?.message ?? err))
    }
  } catch {
    error = 'Não consegui iniciar o Python aqui.'
  }
  ;(self as unknown as { postMessage: (m: unknown) => void }).postMessage({ logs, results, error, value, hint })
}
