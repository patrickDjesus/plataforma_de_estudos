/** Temas do editor de código (comprados na loja). Aplicados por variáveis CSS no editor. */
export interface EditorTheme {
  id: string
  name: string
  bg: string
  gutter: string
  gutterText: string
  text: string
  caret: string
  keyword: string
  string: string
  number: string
  comment: string
  operator: string
  property: string
  type: string
  punct: string
}

export const EDITOR_THEMES: EditorTheme[] = [
  { id: 'padrao', name: 'Padrão', bg: '#16181d', gutter: '#1d2027', gutterText: '#596071', text: '#e6e9f2', caret: '#7ef0b5', keyword: '#ff7ab2', string: '#a8e07a', number: '#ffa45b', comment: '#6f7a90', operator: '#7fd7f5', property: '#9cc7ff', type: '#ffd866', punct: '#aab2c5' },
  { id: 'tema-neon', name: 'Neon', bg: '#150f2b', gutter: '#1c1538', gutterText: '#6a5c9e', text: '#f1ecff', caret: '#ff4fd8', keyword: '#ff4fd8', string: '#3df5ff', number: '#ffe14f', comment: '#7a6bb0', operator: '#b18cff', property: '#7af0ff', type: '#ffb14f', punct: '#a99bd6' },
  { id: 'tema-floresta', name: 'Floresta', bg: '#122019', gutter: '#172a20', gutterText: '#4f7461', text: '#e3f2e8', caret: '#b6f36c', keyword: '#f6b26b', string: '#b6f36c', number: '#ffd27a', comment: '#6b8a78', operator: '#8fd3c1', property: '#9fd8b4', type: '#f3e29a', punct: '#9db8a8' },
  { id: 'tema-retro', name: 'Retrô', bg: '#0a0f0a', gutter: '#0f170f', gutterText: '#2f6b35', text: '#7dff8a', caret: '#7dff8a', keyword: '#c4ffb0', string: '#5be36b', number: '#a6ff7a', comment: '#3a8a43', operator: '#7dff8a', property: '#9dff9d', type: '#d8ffc8', punct: '#4fc45c' },
]

export const themeById = (id?: string) => EDITOR_THEMES.find((t) => t.id === id) ?? EDITOR_THEMES[0]

/** Põe as cores do tema nas variáveis que o editor lê. */
export function applyEditorTheme(id?: string) {
  const t = themeById(id)
  const r = document.documentElement.style
  for (const k of ['bg', 'gutter', 'gutterText', 'text', 'caret', 'keyword', 'string', 'number', 'comment', 'operator', 'property', 'type', 'punct'] as const) r.setProperty(`--cm-${k}`, t[k])
}
