/*
 * Catálogo da loja. Itens comuns ficam sempre à venda; os `limited` só aparecem na
 * Vitrine do dia (sorteada pela data, igual em todo aparelho) ou na Caixa surpresa.
 */

export type Rarity = 'comum' | 'raro' | 'epico' | 'lendario'
export const RARITY: Record<Rarity, { name: string; color: string; soft: string; text: string }> = {
  comum: { name: 'Comum', color: '#9aa3b5', soft: '#f1f3f7', text: '#5b6375' },
  raro: { name: 'Raro', color: '#3e8bff', soft: '#e8f1ff', text: '#1f5fc4' },
  epico: { name: 'Épico', color: '#a24dff', soft: '#f3e9ff', text: '#7a2bd6' },
  lendario: { name: 'Lendário', color: '#f5a312', soft: '#fff4dc', text: '#a26200' },
}
export const RARITY_ORDER: Rarity[] = ['comum', 'raro', 'epico', 'lendario']

export type ShopCat = 'mesa' | 'mendi' | 'casa' | 'tema' | 'vitoria' | 'site' | 'titulo' | 'conforto'
export type OutfitSlot = 'chapeu' | 'oculos' | 'pescoco' | 'roupa'
/** O que fica "em uso" (um por vez). */
export type EquipSlot = 'cursor' | 'digitar' | 'tecla' | 'fonte' | 'vitoria' | 'somVitoria' | 'danca' | 'cor' | 'fundo' | 'clique' | 'rastro' | 'titulo' | 'moldura'
/** Itens de época: só se compram na temporada (ficam para sempre depois). */
export type Season = 'natal' | 'junina' | 'halloween' | 'carnaval' | 'pascoa' | 'aulas'

export interface ShopItem {
  id: string
  cat: ShopCat
  name: string
  price: number
  rarity?: Rarity
  /** Só na vitrine do dia (ou na caixa). */
  limited?: boolean
  slot?: OutfitSlot
  equip?: EquipSlot
  /** Casa: 0 é a inicial. */
  level?: number
  /** Consumível: some quando usa. */
  use?: 'folga' | 'cafe' | 'troca'
  note?: string
  /** Bicho da mesa (fica no Pet shop). */
  pet?: boolean
  season?: Season
  /** Não se compra: vem de um conjunto completo. */
  secret?: boolean
}

const r = (rarity: Rarity, limited = false) => ({ rarity, limited })

const RAW: ShopItem[] = [
  // Mesa
  { id: 'planta', cat: 'mesa', name: 'Plantinha', price: 150, ...r('comum') },
  { id: 'poster', cat: 'mesa', name: 'Pôster', price: 220, ...r('comum') },
  { id: 'quadro', cat: 'mesa', name: 'Quadro de post-its', price: 260, ...r('comum') },
  { id: 'luminaria', cat: 'mesa', name: 'Luminária de vaga-lumes', price: 320, ...r('comum') },
  { id: 'teclado', cat: 'mesa', name: 'Teclado mecânico', price: 480, ...r('raro') },
  { id: 'cafeteira', cat: 'mesa', name: 'Cafeteira', price: 620, ...r('raro') },
  { id: 'monitor', cat: 'mesa', name: 'Segundo monitor', price: 950, ...r('raro') },
  { id: 'cadeira', cat: 'mesa', name: 'Cadeira gamer', price: 1400, ...r('epico') },
  { id: 'globo', cat: 'mesa', name: 'Globo', price: 600, ...r('comum', true) },
  { id: 'lava', cat: 'mesa', name: 'Lâmpada de lava', price: 950, ...r('raro', true) },
  { id: 'aquario', cat: 'mesa', name: 'Aquário', price: 1300, ...r('raro', true) },
  { id: 'trofeu', cat: 'mesa', name: 'Troféu', price: 2200, ...r('epico', true) },
  { id: 'gato', cat: 'mesa', pet: true, name: 'Gato dorminhoco', price: 2600, ...r('epico', true) },
  { id: 'vinil', cat: 'mesa', name: 'Toca-discos', price: 4800, ...r('lendario', true) },
  { id: 'caneca', cat: 'mesa', name: 'Caneca', price: 180, ...r('comum') },
  { id: 'planta-viva', cat: 'mesa', name: 'Planta da sequência', price: 900, note: 'Cresce com a sequência, murcha se ela quebrar', ...r('raro') },
  { id: 'mural', cat: 'mesa', name: 'Mural das promoções', price: 1200, note: 'Uma foto a cada promoção', ...r('raro') },
  { id: 'led', cat: 'mesa', name: 'Fita de LED', price: 0, note: 'Prêmio do conjunto Setup gamer', secret: true, ...r('lendario') },
  // Pet shop
  { id: 'beta', cat: 'mesa', pet: true, name: 'Peixe-beta', price: 500, ...r('comum') },
  { id: 'hamster', cat: 'mesa', pet: true, name: 'Hamster na rodinha', price: 700, ...r('comum') },
  { id: 'papagaio', cat: 'mesa', pet: true, name: 'Papagaio', price: 1100, ...r('raro') },
  { id: 'cachorro', cat: 'mesa', pet: true, name: 'Vira-lata caramelo', price: 1500, ...r('raro') },
  { id: 'porquinho', cat: 'mesa', pet: true, name: 'Porquinho', price: 800, ...r('comum') },
  { id: 'sapo', cat: 'mesa', pet: true, name: 'Sapinho', price: 900, ...r('comum') },
  { id: 'galinha', cat: 'mesa', pet: true, name: 'Galinha', price: 1200, ...r('raro') },
  { id: 'raposa', cat: 'mesa', pet: true, name: 'Raposa', price: 1900, ...r('raro') },
  { id: 'morcego', cat: 'mesa', pet: true, name: 'Morceguinho', price: 2400, ...r('epico') },
  // Época
  { id: 'pisca', cat: 'mesa', season: 'natal', name: 'Pisca-pisca', price: 400, ...r('comum') },
  { id: 'arvore', cat: 'mesa', season: 'natal', name: 'Árvore de Natal', price: 1800, ...r('epico') },
  { id: 'bandeirinhas', cat: 'mesa', season: 'junina', name: 'Bandeirinhas', price: 350, ...r('comum') },
  { id: 'abobora', cat: 'mesa', season: 'halloween', name: 'Abóbora', price: 700, ...r('raro') },
  { id: 'mascara', cat: 'mesa', season: 'carnaval', name: 'Máscara de carnaval', price: 650, ...r('raro') },
  { id: 'ovo-pascoa', cat: 'mesa', season: 'pascoa', name: 'Ovo de Páscoa', price: 420, ...r('comum') },
  { id: 'coelho', cat: 'mesa', season: 'pascoa', name: 'Coelho de chocolate', price: 520, ...r('comum') },
  { id: 'mochila', cat: 'mesa', season: 'aulas', name: 'Mochila', price: 380, ...r('comum') },

  // Mendi
  { id: 'bone', cat: 'mendi', slot: 'chapeu', name: 'Boné', price: 260, ...r('comum') },
  { id: 'gorro', cat: 'mendi', slot: 'chapeu', name: 'Gorro', price: 320, ...r('comum') },
  { id: 'coroa', cat: 'mendi', slot: 'chapeu', name: 'Coroa', price: 5000, ...r('lendario') },
  { id: 'oculos', cat: 'mendi', slot: 'oculos', name: 'Óculos redondo', price: 360, ...r('comum') },
  { id: 'escuros', cat: 'mendi', slot: 'oculos', name: 'Óculos escuros', price: 520, ...r('raro') },
  { id: 'cachecol', cat: 'mendi', slot: 'pescoco', name: 'Cachecol', price: 290, ...r('comum') },
  { id: 'gravata', cat: 'mendi', slot: 'pescoco', name: 'Gravata', price: 420, ...r('comum') },
  { id: 'moletom', cat: 'mendi', slot: 'roupa', name: 'Moletom da empresa', price: 740, ...r('raro') },
  { id: 'capa', cat: 'mendi', slot: 'roupa', name: 'Capa de herói', price: 4200, ...r('epico') },
  { id: 'borboleta', cat: 'mendi', slot: 'pescoco', name: 'Gravata-borboleta', price: 380, ...r('comum', true) },
  { id: 'coracao', cat: 'mendi', slot: 'oculos', name: 'Óculos de coração', price: 850, ...r('raro', true) },
  { id: 'fone', cat: 'mendi', slot: 'chapeu', name: 'Fone gamer', price: 950, ...r('raro', true) },
  { id: 'flores', cat: 'mendi', slot: 'chapeu', name: 'Tiara de flores', price: 1100, ...r('raro', true) },
  { id: 'monoculo', cat: 'mendi', slot: 'oculos', name: 'Monóculo', price: 1700, ...r('epico', true) },
  { id: 'colar', cat: 'mendi', slot: 'pescoco', name: 'Colar de ouro', price: 2000, ...r('epico', true) },
  { id: 'aureola', cat: 'mendi', slot: 'chapeu', name: 'Auréola', price: 2400, ...r('epico', true) },
  { id: 'mago', cat: 'mendi', slot: 'chapeu', name: 'Chapéu de mago', price: 6000, ...r('lendario', true) },
  { id: 'asas', cat: 'mendi', slot: 'roupa', name: 'Asas', price: 7500, ...r('lendario', true) },
  { id: 'gorro-natal', cat: 'mendi', slot: 'chapeu', season: 'natal', name: 'Gorro de Natal', price: 900, ...r('raro') },
  { id: 'palha', cat: 'mendi', slot: 'chapeu', season: 'junina', name: 'Chapéu de palha', price: 450, ...r('comum') },
  { id: 'cartola', cat: 'mendi', slot: 'chapeu', season: 'carnaval', name: 'Cartola de carnaval', price: 900, ...r('raro') },
  { id: 'orelhas', cat: 'mendi', slot: 'chapeu', season: 'pascoa', name: 'Orelhas de coelho', price: 500, ...r('comum') },
  { id: 'capelo', cat: 'mendi', slot: 'chapeu', season: 'aulas', name: 'Capelo', price: 1100, ...r('raro') },

  // Casa
  { id: 'casa-1', cat: 'casa', level: 1, name: 'Quitinete', price: 3000 },
  { id: 'casa-2', cat: 'casa', level: 2, name: 'Apartamento', price: 9000 },
  { id: 'casa-3', cat: 'casa', level: 3, name: 'Apê com varanda', price: 20000 },
  { id: 'casa-4', cat: 'casa', level: 4, name: 'Casa com quintal', price: 45000 },

  // Editor: temas (o tema em uso fica em settings.editorTheme)
  { id: 'tema-meianoite', cat: 'tema', name: 'Meia-noite', price: 450, ...r('comum') },
  { id: 'tema-oceano', cat: 'tema', name: 'Oceano', price: 500, ...r('comum') },
  { id: 'tema-expresso', cat: 'tema', name: 'Expresso', price: 520, ...r('comum') },
  { id: 'tema-neon', cat: 'tema', name: 'Neon', price: 600, ...r('raro') },
  { id: 'tema-floresta', cat: 'tema', name: 'Floresta', price: 600, ...r('raro') },
  { id: 'tema-doce', cat: 'tema', name: 'Doce', price: 700, ...r('raro') },
  { id: 'tema-retro', cat: 'tema', name: 'Retrô', price: 850, ...r('raro') },
  { id: 'tema-pordosol', cat: 'tema', name: 'Pôr do sol', price: 1200, ...r('epico') },
  { id: 'tema-aurora', cat: 'tema', name: 'Aurora', price: 1900, ...r('epico', true) },
  { id: 'tema-ouro', cat: 'tema', name: 'Ouro', price: 3600, ...r('lendario', true) },
  { id: 'tema-madrugada', cat: 'tema', name: 'Madrugada', price: 0, note: 'Prêmio do conjunto Noite de estudo', secret: true, ...r('lendario') },
  // Editor: fonte
  { id: 'fon-plex', cat: 'tema', equip: 'fonte', name: 'IBM Plex Mono', price: 300, ...r('comum') },
  { id: 'fon-jetbrains', cat: 'tema', equip: 'fonte', name: 'JetBrains Mono', price: 380, ...r('comum') },
  { id: 'fon-space', cat: 'tema', equip: 'fonte', name: 'Space Mono', price: 450, ...r('comum') },
  { id: 'fon-fira', cat: 'tema', equip: 'fonte', name: 'Fira Code', price: 700, note: 'Com ligaduras: => vira seta', ...r('raro') },
  { id: 'fon-vt', cat: 'tema', equip: 'fonte', name: 'Terminal antigo', price: 1400, ...r('epico', true) },
  // Editor: cursor
  { id: 'cur-bloco', cat: 'tema', equip: 'cursor', name: 'Cursor bloco', price: 250, ...r('comum') },
  { id: 'cur-neon', cat: 'tema', equip: 'cursor', name: 'Cursor neon', price: 480, ...r('raro') },
  { id: 'cur-arco', cat: 'tema', equip: 'cursor', name: 'Cursor arco-íris', price: 1100, ...r('epico') },
  { id: 'cur-fogo', cat: 'tema', equip: 'cursor', name: 'Cursor de fogo', price: 1500, ...r('epico', true) },
  // Editor: ao digitar
  { id: 'dig-tremer', cat: 'tema', equip: 'digitar', name: 'Tremidinha', price: 400, note: 'A tela treme de leve', ...r('comum') },
  { id: 'dig-faisca', cat: 'tema', equip: 'digitar', name: 'Faíscas', price: 750, note: 'Faísca a cada tecla', ...r('raro') },
  { id: 'dig-combo', cat: 'tema', equip: 'digitar', name: 'Combo', price: 1300, note: 'Contador de combo', ...r('epico') },
  { id: 'dig-estrela', cat: 'tema', equip: 'digitar', name: 'Poeira de estrela', price: 900, note: 'Estrelinhas no cursor', ...r('raro', true) },
  // Editor: som das teclas
  { id: 'tec-mecanico', cat: 'tema', equip: 'tecla', name: 'Teclado mecânico', price: 350, ...r('comum') },
  { id: 'tec-bolha', cat: 'tema', equip: 'tecla', name: 'Plástico bolha', price: 380, ...r('comum') },
  { id: 'tec-maquina', cat: 'tema', equip: 'tecla', name: 'Máquina de escrever', price: 520, ...r('raro') },
  { id: 'tec-8bit', cat: 'tema', equip: 'tecla', name: 'Teclas 8-bit', price: 800, ...r('raro', true) },

  // Vitórias: efeito (todo confete do site vira o efeito escolhido)
  { id: 'vit-coracoes', cat: 'vitoria', equip: 'vitoria', name: 'Corações', price: 420, ...r('comum') },
  { id: 'vit-estrelas', cat: 'vitoria', equip: 'vitoria', name: 'Estrelas', price: 450, ...r('comum') },
  { id: 'vit-pixel', cat: 'vitoria', equip: 'vitoria', name: 'Pixels', price: 520, ...r('comum') },
  { id: 'vit-moedas', cat: 'vitoria', equip: 'vitoria', name: 'Chuva de moedas', price: 700, ...r('raro') },
  { id: 'vit-baloes', cat: 'vitoria', equip: 'vitoria', name: 'Balões', price: 800, ...r('raro') },
  { id: 'vit-fogos', cat: 'vitoria', equip: 'vitoria', name: 'Fogos de artifício', price: 1100, ...r('epico') },
  { id: 'vit-codigo', cat: 'vitoria', equip: 'vitoria', name: 'Chuva de código', price: 1250, ...r('epico') },
  { id: 'vit-neve', cat: 'vitoria', equip: 'vitoria', name: 'Nevasca', price: 900, ...r('raro', true) },
  { id: 'vit-vagalumes', cat: 'vitoria', equip: 'vitoria', name: 'Vaga-lumes', price: 1600, ...r('epico', true) },
  { id: 'vit-arcoiris', cat: 'vitoria', equip: 'vitoria', name: 'Arco-íris', price: 4200, ...r('lendario', true) },
  // Vitórias: som
  { id: 'som-sinos', cat: 'vitoria', equip: 'somVitoria', name: 'Sininhos', price: 400, ...r('comum') },
  { id: 'som-arcade', cat: 'vitoria', equip: 'somVitoria', name: 'Fliperama', price: 480, ...r('comum') },
  { id: 'som-fanfarra', cat: 'vitoria', equip: 'somVitoria', name: 'Fanfarra', price: 650, ...r('raro') },
  { id: 'som-orquestra', cat: 'vitoria', equip: 'somVitoria', name: 'Orquestra', price: 2800, ...r('lendario', true) },
  { id: 'vit-patas', cat: 'vitoria', equip: 'vitoria', name: 'Chuva de patinhas', price: 0, note: 'Prêmio do conjunto Bicharada', secret: true, ...r('lendario') },
  // Vitórias: dança da Mendi
  { id: 'dan-pulinho', cat: 'vitoria', equip: 'danca', name: 'Pulinho', price: 500, ...r('comum') },
  { id: 'dan-giro', cat: 'vitoria', equip: 'danca', name: 'Giro', price: 900, ...r('raro') },
  { id: 'dan-dab', cat: 'vitoria', equip: 'danca', name: 'Dab', price: 1600, ...r('epico') },
  { id: 'dan-mortal', cat: 'vitoria', equip: 'danca', name: 'Mortal para trás', price: 3900, ...r('lendario', true) },

  // Site: cor
  { id: 'cor-roxo', cat: 'site', equip: 'cor', name: 'Roxo', price: 380, ...r('comum') },
  { id: 'cor-verde', cat: 'site', equip: 'cor', name: 'Verde', price: 380, ...r('comum') },
  { id: 'cor-rosa', cat: 'site', equip: 'cor', name: 'Rosa', price: 380, ...r('comum') },
  { id: 'cor-laranja', cat: 'site', equip: 'cor', name: 'Laranja', price: 380, ...r('comum') },
  { id: 'cor-turquesa', cat: 'site', equip: 'cor', name: 'Turquesa', price: 380, ...r('comum') },
  { id: 'cor-grafite', cat: 'site', equip: 'cor', name: 'Grafite', price: 650, ...r('raro') },
  { id: 'cor-rubi', cat: 'site', equip: 'cor', name: 'Rubi', price: 1500, ...r('epico', true) },
  { id: 'cor-ouro', cat: 'site', equip: 'cor', name: 'Ouro', price: 3800, ...r('lendario', true) },
  // Site: fundo
  { id: 'fundo-pontos', cat: 'site', equip: 'fundo', name: 'Pontinhos', price: 280, ...r('comum') },
  { id: 'fundo-caderno', cat: 'site', equip: 'fundo', name: 'Caderno', price: 320, ...r('comum') },
  { id: 'fundo-ondas', cat: 'site', equip: 'fundo', name: 'Ondas', price: 700, ...r('raro') },
  { id: 'fundo-bolhas', cat: 'site', equip: 'fundo', name: 'Bolhas', price: 850, ...r('raro') },
  { id: 'fundo-neve', cat: 'site', equip: 'fundo', name: 'Neve', price: 1000, ...r('raro', true) },
  { id: 'fundo-aurora', cat: 'site', equip: 'fundo', name: 'Aurora', price: 2300, ...r('epico', true) },
  { id: 'fundo-sakura', cat: 'site', equip: 'fundo', name: 'Cerejeira', price: 4600, ...r('lendario', true) },
  // Site: clique
  { id: 'cli-onda', cat: 'site', equip: 'clique', name: 'Onda no clique', price: 280, ...r('comum') },
  { id: 'cli-faisca', cat: 'site', equip: 'clique', name: 'Faísca no clique', price: 300, ...r('comum') },
  { id: 'cli-coracao', cat: 'site', equip: 'clique', name: 'Coração no clique', price: 480, ...r('raro') },
  { id: 'cli-moeda', cat: 'site', equip: 'clique', name: 'Moeda no clique', price: 1200, ...r('epico', true) },
  // Site: rastro do mouse
  { id: 'ras-bolhas', cat: 'site', equip: 'rastro', name: 'Rastro de bolhas', price: 600, note: 'Só no computador', ...r('raro') },
  { id: 'ras-estrelas', cat: 'site', equip: 'rastro', name: 'Rastro de estrelas', price: 750, note: 'Só no computador', ...r('raro') },
  { id: 'ras-cometa', cat: 'site', equip: 'rastro', name: 'Cometa', price: 2600, note: 'Só no computador', ...r('lendario', true) },

  // Títulos (aparecem no Início, embaixo do seu nome)
  { id: 'tit-cafe', cat: 'titulo', equip: 'titulo', name: 'Café com código', price: 150, ...r('comum') },
  { id: 'tit-indenta', cat: 'titulo', equip: 'titulo', name: 'Indentação perfeita', price: 200, ...r('comum') },
  { id: 'tit-bugs', cat: 'titulo', equip: 'titulo', name: 'Caçador de bugs', price: 260, ...r('comum') },
  { id: 'tit-select', cat: 'titulo', equip: 'titulo', name: 'Mestre do SELECT', price: 420, ...r('raro') },
  { id: 'tit-join', cat: 'titulo', equip: 'titulo', name: 'Rei do JOIN', price: 450, ...r('raro') },
  { id: 'tit-semdica', cat: 'titulo', equip: 'titulo', name: 'Sem dica, sem medo', price: 520, ...r('raro') },
  { id: 'tit-arquiteto', cat: 'titulo', equip: 'titulo', name: 'Arquiteto de funções', price: 900, ...r('epico') },
  { id: 'tit-lenda', cat: 'titulo', equip: 'titulo', name: 'Lenda do Estágio', price: 1100, ...r('epico') },
  { id: 'tit-coruja', cat: 'titulo', equip: 'titulo', name: 'Coruja noturna', price: 300, ...r('comum', true) },
  { id: 'tit-zerobugs', cat: 'titulo', equip: 'titulo', name: 'Zero bugs', price: 700, ...r('raro', true) },
  { id: 'tit-deploy', cat: 'titulo', equip: 'titulo', name: 'Lorde do Deploy', price: 1500, ...r('epico', true) },
  { id: 'tit-10x', cat: 'titulo', equip: 'titulo', name: 'Dev 10x', price: 3000, ...r('lendario', true) },
  { id: 'tit-commit', cat: 'titulo', equip: 'titulo', name: 'Escolhido do Commit', price: 3500, ...r('lendario', true) },
  { id: 'tit-barista', cat: 'titulo', equip: 'titulo', name: 'Barista do código', price: 0, note: 'Prêmio do conjunto Cantinho do café', secret: true, ...r('lendario') },
  // Moldura do rank (no Início)
  { id: 'mol-madeira', cat: 'titulo', equip: 'moldura', name: 'Moldura de madeira', price: 400, ...r('comum') },
  { id: 'mol-louros', cat: 'titulo', equip: 'moldura', name: 'Louros', price: 900, ...r('raro') },
  { id: 'mol-neon', cat: 'titulo', equip: 'moldura', name: 'Anel neon', price: 1000, ...r('raro') },
  { id: 'mol-chamas', cat: 'titulo', equip: 'moldura', name: 'Chamas', price: 2200, ...r('epico', true) },
  { id: 'mol-galaxia', cat: 'titulo', equip: 'moldura', name: 'Galáxia', price: 4400, ...r('lendario', true) },

  // Confortos
  { id: 'cafe', cat: 'conforto', use: 'cafe', name: 'Café', price: 40, note: '+10 min no prazo · 1 por dia' },
  { id: 'troca', cat: 'conforto', use: 'troca', name: 'Trocar tarefa', price: 80, note: 'Troca a tarefa em andamento' },
  { id: 'folga', cat: 'conforto', use: 'folga', name: 'Dia de folga', price: 800, note: 'Salva a sequência · 1 por semana' },
]
/** Quanto mais raro, muito mais caro (comum fica igual). */
export const PRICE_MULT: Record<Rarity, number> = { comum: 1, raro: 2.5, epico: 5, lendario: 12 }
export const priceFor = (base: number, rarity?: Rarity) => (rarity && base ? Math.round((base * PRICE_MULT[rarity]) / 50) * 50 : base)
export const SHOP: ShopItem[] = RAW.map((i) => ({ ...i, price: priceFor(i.price, i.rarity) }))
export const ITEM = Object.fromEntries(SHOP.map((i) => [i.id, i])) as Record<string, ShopItem>

/** Opções grátis de cada slot ("o de sempre"). */
export const EQUIP_DEFAULT: Record<EquipSlot, string> = {
  cursor: 'Cursor fino',
  digitar: 'Sem efeito',
  tecla: 'Sem som',
  fonte: 'Fonte do sistema',
  vitoria: 'Confete',
  somVitoria: 'Padrão',
  danca: 'Sem dança',
  cor: 'Azul',
  fundo: 'Liso',
  clique: 'Sem efeito',
  rastro: 'Sem rastro',
  titulo: 'Sem título',
  moldura: 'Sem moldura',
}

/** Itens que entram na coleção (tudo menos casa e consumíveis). */
export const COLLECTIBLE = SHOP.filter((i) => i.cat !== 'casa' && i.cat !== 'conforto')
export const LIMITED = SHOP.filter((i) => i.limited)
/** Itens que vão para a oferta do dia e para a caixa: nem exclusivo de época, nem prêmio. */
const REGULAR = COLLECTIBLE.filter((i) => !i.limited && !i.season && !i.secret)

/* ---------------- Época ---------------- */

export const SEASONS: Record<Season, { name: string; from: string; to: string }> = {
  natal: { name: 'Natal', from: '12-01', to: '01-06' },
  junina: { name: 'Festa Junina', from: '06-01', to: '07-15' },
  halloween: { name: 'Halloween', from: '10-15', to: '11-02' },
  carnaval: { name: 'Carnaval', from: '02-01', to: '03-08' },
  pascoa: { name: 'Páscoa', from: '03-15', to: '04-25' },
  aulas: { name: 'Volta às aulas', from: '07-25', to: '08-20' },
}
/** Temporada aberta no dia (AAAA-MM-DD), se houver. */
export function seasonOf(day: string): Season | null {
  const md = day.slice(5, 10)
  for (const [id, s] of Object.entries(SEASONS) as [Season, (typeof SEASONS)[Season]][]) {
    if (s.from <= s.to ? md >= s.from && md <= s.to : md >= s.from || md <= s.to) return id
  }
  return null
}

/* ---------------- Conjuntos ---------------- */

export interface ShopSet {
  id: string
  name: string
  items: string[]
  reward: string
}
/** Completar um conjunto libera o prêmio (some se vender uma peça). */
export const SETS: ShopSet[] = [
  { id: 'cafe', name: 'Cantinho do café', items: ['cafeteira', 'caneca', 'planta', 'luminaria'], reward: 'tit-barista' },
  { id: 'gamer', name: 'Setup gamer', items: ['teclado', 'monitor', 'cadeira', 'fone'], reward: 'led' },
  { id: 'bicharada', name: 'Bicharada', items: ['beta', 'hamster', 'papagaio', 'cachorro'], reward: 'vit-patas' },
  { id: 'madrugada', name: 'Noite de estudo', items: ['tema-meianoite', 'lava', 'luminaria', 'tit-coruja'], reward: 'tema-madrugada' },
]
export const setRewardOf = (id: string) => SETS.find((s) => s.reward === id)

/* ---------------- Brechó ---------------- */

export const RESALE = 0.5
/** Quanto o brechó paga: metade do que você pagou (ou do preço de hoje, se for menor). 0 = não compra. */
export function resalePrice(id: string, paid?: Map<string, number>): number {
  const it = ITEM[id]
  if (!it || it.secret || it.use || it.cat === 'casa' || !it.price) return 0
  const base = Math.min(it.price, paid?.get(id) ?? it.price)
  return Math.round((base * RESALE) / 10) * 10
}

/* ---------------- Sorteios (com semente: igual em todo aparelho) ---------------- */

export function seeded(seed: string): () => number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = h
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pickWeighted = <T,>(rand: () => number, list: [T, number][]): T => {
  const total = list.reduce((a, [, w]) => a + w, 0)
  let x = rand() * total
  for (const [v, w] of list) if ((x -= w) < 0) return v
  return list[list.length - 1][0]
}

const VITRINE_WEIGHTS: [Rarity, number][] = [
  ['comum', 30],
  ['raro', 36],
  ['epico', 24],
  ['lendario', 10],
]
export const VITRINE_SIZE = 4
export const DEAL_OFF = 0.3

export interface DailyShop {
  day: string
  picks: string[]
  deal: { id: string; price: number }
}

/** Vitrine do dia: 4 exclusivos com raridade sorteada + 1 item comum com 30% de desconto. Só depende da data. */
export function dailyShop(day: string): DailyShop {
  const rand = seeded('vitrine:' + day)
  const picks: string[] = []
  for (let i = 0; i < VITRINE_SIZE; i++) {
    const want = pickWeighted(rand, VITRINE_WEIGHTS)
    let pool = LIMITED.filter((it) => it.rarity === want && !picks.includes(it.id))
    if (!pool.length) pool = LIMITED.filter((it) => !picks.includes(it.id))
    picks.push(pool[Math.floor(rand() * pool.length)].id)
  }
  const d = REGULAR[Math.floor(rand() * REGULAR.length)]
  return { day, picks: picks.sort((a, b) => RARITY_ORDER.indexOf(ITEM[a].rarity!) - RARITY_ORDER.indexOf(ITEM[b].rarity!)), deal: { id: d.id, price: Math.round((d.price * (1 - DEAL_OFF)) / 10) * 10 } }
}

/** Preço de hoje (a oferta do dia sai mais barata). */
export function priceToday(id: string, day: string): number {
  const shop = dailyShop(day)
  return shop.deal.id === id ? shop.deal.price : (ITEM[id]?.price ?? Infinity)
}

/** Exclusivo só no dia em que está na vitrine; de época só na temporada; prêmio nunca. */
export function onSaleToday(id: string, day: string): boolean {
  const it = ITEM[id]
  if (!it || it.secret) return false
  if (it.season) return seasonOf(day) === it.season
  return !it.limited || dailyShop(day).picks.includes(id)
}

/* ---------------- Caixa surpresa ---------------- */

export const BOX_PRICE = 2000
export const BOX_WEIGHTS: [Rarity, number][] = [
  ['comum', 62],
  ['raro', 27],
  ['epico', 9],
  ['lendario', 2],
]

/** Chance de cada raridade na caixa agora (some a raridade que você já completou). */
export function boxOdds(owned: Set<string>): [Rarity, number][] {
  const left = COLLECTIBLE.filter((it) => !owned.has(it.id) && !it.season && !it.secret)
  const ws = BOX_WEIGHTS.filter(([rr]) => left.some((it) => it.rarity === rr))
  const tot = ws.reduce((a, [, w]) => a + w, 0)
  return ws.map(([rr, w]) => [rr, tot ? (w / tot) * 100 : 0])
}
export const fmtOdds = (p: number) => (p >= 10 ? Math.round(p) : Math.round(p * 10) / 10).toString().replace('.', ',') + '%'

/** Sorteia um item que você ainda não tem (pode vir exclusivo). null = coleção completa. */
/** Garantia: a cada PITY caixas sem épico ou lendário, a próxima é épica ou melhor. */
export const BOX_PITY = 10
/** Quantas caixas seguidas (das mais novas para trás) saíram sem épico ou lendário. */
export function boxDry(boxItems: string[]): number {
  let n = 0
  for (const id of [...boxItems].reverse()) {
    const r = ITEM[id]?.rarity
    if (r === 'epico' || r === 'lendario') break
    n++
  }
  return n
}
export function drawBox(owned: Set<string>, rand: () => number = Math.random, dry = 0): string | null {
  const left = COLLECTIBLE.filter((it) => !owned.has(it.id) && !it.season && !it.secret)
  if (!left.length) return null
  const pity = dry >= BOX_PITY - 1 && left.some((it) => it.rarity === 'epico' || it.rarity === 'lendario')
  const want = pickWeighted(
    rand,
    BOX_WEIGHTS.filter(([rr]) => left.some((it) => it.rarity === rr) && (!pity || rr === 'epico' || rr === 'lendario')),
  )
  const pool = left.filter((it) => it.rarity === want)
  return pool[Math.floor(rand() * pool.length)].id
}
