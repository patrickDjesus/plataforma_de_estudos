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
  { id: 'tema-meianoite', name: 'Meia-noite', bg: '#0f1530', gutter: '#141b3b', gutterText: '#4d5a8c', text: '#dfe6ff', caret: '#8fb3ff', keyword: '#8fb3ff', string: '#9ef0c9', number: '#ffc38a', comment: '#5d6a9a', operator: '#c3a6ff', property: '#a9c8ff', type: '#ffe08a', punct: '#8d98c2' },
  { id: 'tema-oceano', name: 'Oceano', bg: '#0b2230', gutter: '#0e2a3a', gutterText: '#3f7189', text: '#dff6ff', caret: '#3ee0d0', keyword: '#4fc3ff', string: '#7ff0c0', number: '#ffcf7a', comment: '#4f8098', operator: '#3ee0d0', property: '#9fe3ff', type: '#ffe7a3', punct: '#86afc2' },
  { id: 'tema-expresso', name: 'Expresso', bg: '#1f1612', gutter: '#271c17', gutterText: '#7a5e4d', text: '#f3e6da', caret: '#ffb36b', keyword: '#ff9e64', string: '#d6c27a', number: '#ff7a6b', comment: '#8a6e5c', operator: '#e8b48a', property: '#f0cfa8', type: '#ffd38a', punct: '#b39784' },
  { id: 'tema-doce', name: 'Doce', bg: '#2a1830', gutter: '#33203a', gutterText: '#8a6496', text: '#ffeefa', caret: '#ff9ee0', keyword: '#ff9ee0', string: '#b5f5d8', number: '#ffd98a', comment: '#a07fac', operator: '#c8b0ff', property: '#ffc2e8', type: '#a9e4ff', punct: '#c7a8d1' },
  { id: 'tema-pordosol', name: 'Pôr do sol', bg: '#241334', gutter: '#2c1840', gutterText: '#7f5a9e', text: '#fff0e6', caret: '#ffb347', keyword: '#ff6f91', string: '#ffc75f', number: '#f9f871', comment: '#8e6aa8', operator: '#ff9671', property: '#ffb3c6', type: '#ffd28a', punct: '#c49bd6' },
  { id: 'tema-aurora', name: 'Aurora', bg: '#07161d', gutter: '#0a1e27', gutterText: '#3b7280', text: '#e6fff8', caret: '#6dffb3', keyword: '#b38cff', string: '#6dffb3', number: '#5ce1ff', comment: '#4c7f86', operator: '#ff8ad8', property: '#8affd6', type: '#c9a6ff', punct: '#88b6b6' },
  { id: 'tema-ouro', name: 'Ouro', bg: '#14110a', gutter: '#1b170d', gutterText: '#7a6532', text: '#fff6dc', caret: '#ffd34d', keyword: '#ffcf4d', string: '#f5e6a8', number: '#ffb02e', comment: '#8a7748', operator: '#ffe08a', property: '#ffe9b0', type: '#ffc94d', punct: '#bfa86a' },
  { id: 'tema-madrugada', name: 'Madrugada', bg: '#0d0b1f', gutter: '#141029', gutterText: '#5a4f8a', text: '#ece8ff', caret: '#ffcf6b', keyword: '#ff8fb1', string: '#ffd88a', number: '#8ff0ff', comment: '#6a5f99', operator: '#c7a3ff', property: '#b8c4ff', type: '#ffb37a', punct: '#9a90c4' },
]

export const themeById = (id?: string) => EDITOR_THEMES.find((t) => t.id === id) ?? EDITOR_THEMES[0]

/** Põe as cores do tema nas variáveis que o editor lê. */
export function applyEditorTheme(id?: string) {
  const t = themeById(id)
  const r = document.documentElement.style
  for (const k of ['bg', 'gutter', 'gutterText', 'text', 'caret', 'keyword', 'string', 'number', 'comment', 'operator', 'property', 'type', 'punct'] as const) r.setProperty(`--cm-${k}`, t[k])
}
