import gato from '../assets/glitch/gato.webp'
import porquinho from '../assets/glitch/porquinho.webp'
import luminaria from '../assets/glitch/luminaria.webp'
import abobora from '../assets/glitch/abobora.webp'

/*
 * Teste: itens da loja com a arte animada do jogo Glitch (Tiny Speck, domínio público CC0,
 * glitchthegame.com). Animações tiradas dos arquivos originais quadro a quadro.
 */
export const GLITCH: Record<string, string> = { gato, hamster: porquinho, luminaria, abobora }

/** Dentro de um <svg viewBox="0 0 120 120">: a animação apoiada no chão do quadro. */
export function GlitchImage({ id }: { id: string }) {
  return <image href={GLITCH[id]} x="4" y="4" width="112" height="112" preserveAspectRatio="xMidYMax meet" />
}
