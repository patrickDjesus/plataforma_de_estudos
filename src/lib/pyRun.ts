import PyWorker from '../workers/python.worker.ts?worker&inline'

/** Um worker de reserva, já com o Python carregado (cada execução usa um novo, limpo). */
let spare: Worker | null = null
function takeWorker(): Worker {
  const w = spare ?? new PyWorker()
  spare = null
  window.setTimeout(warmPython, 400)
  return w
}
/** Deixa um Python pronto (chame ao abrir o Código). */
export function warmPython() {
  if (spare) return
  try {
    spare = new PyWorker()
  } catch {
    spare = null
  }
}

export type PyResult = { logs: string[]; results: { label: string; ok: boolean; got: string; expected: string }[]; error?: string; value?: unknown; hint?: string }

/**
 * Roda Python de verdade (MicroPython) num worker separado, com limite de tempo.
 * Com `fn` e `tests`, chama a função com cada teste e compara com o esperado.
 * Com `data`, chama `transformar(linhas)` e devolve o resultado (pipeline).
 */
export function runPython(code: string, fn?: string, tests?: { args: unknown[]; expected: unknown }[], data?: unknown, ms = 6000): Promise<PyResult> {
  const safeFn = fn && /^[A-Za-z_]\w*$/.test(fn) ? fn : undefined
  return new Promise((resolve) => {
    let w: Worker
    try {
      w = takeWorker()
    } catch {
      resolve({ logs: [], results: [], error: 'Não consegui iniciar o Python aqui.' })
      return
    }
    const timer = window.setTimeout(() => {
      w.terminate()
      resolve({ logs: [], results: [], error: 'Demorou demais. Será que tem um laço que nunca termina?' })
    }, ms)
    w.onmessage = (e) => {
      window.clearTimeout(timer)
      w.terminate()
      resolve(e.data as PyResult)
    }
    w.onerror = (e) => {
      window.clearTimeout(timer)
      w.terminate()
      resolve({ logs: [], results: [], error: e.message || 'Erro ao rodar o Python.' })
    }
    w.postMessage({ code, fn: safeFn, tests: tests ?? [], data })
  })
}

/** Aviso para a IA: o Python que roda aqui é o MicroPython (sem várias bibliotecas). */
export const PY_NOTE = "O código roda num Python leve (MicroPython): use só Python básico, sem import (no máximo math, json e random). Nada de datetime, collections, input() ou arquivos; datas como texto 'AAAA-MM-DD'."
