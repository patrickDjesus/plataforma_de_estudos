declare module '@micropython/micropython-webassembly-pyscript/micropython.mjs' {
  export function loadMicroPython(opts: { url?: string; stdout?: (s: string) => void; stderr?: (s: string) => void; heapsize?: number; pystack?: number; linebuffer?: boolean }): Promise<{
    runPython(code: string): unknown
    globals: { get(k: string): unknown; set(k: string, v: unknown): void }
  }>
}
