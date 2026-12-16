/**
 * Arte animada de bichos e enfeites tirada do jogo Glitch (Tiny Speck, domínio público CC0).
 * Os quadros foram extraídos dos .swf originais e viraram WebP animado.
 */
import gato from '../assets/glitch/gato.webp'
import porquinho from '../assets/glitch/porquinho.webp'
import luminaria from '../assets/glitch/luminaria.webp'
import abobora from '../assets/glitch/abobora.webp'
import lava from '../assets/glitch/lava.webp'
import arvore from '../assets/glitch/arvore.webp'
import sapo from '../assets/glitch/sapo.webp'
import raposa from '../assets/glitch/raposa.webp'
import galinha from '../assets/glitch/galinha.webp'
import morcego from '../assets/glitch/morcego.webp'
import coelho from '../assets/glitch/coelho.webp'

export const GLITCH: Record<string, string> = { gato, porquinho, luminaria, abobora, lava, arvore, sapo, raposa, galinha, morcego, coelho }

/** Item do Glitch dentro de um viewBox 120×120 (cartão da loja ou Place da cena), apoiado embaixo. */
export function GlitchImage({ id }: { id: string }) {
  return <image href={GLITCH[id]} x="4" y="4" width="112" height="112" preserveAspectRatio="xMidYMax meet" />
}
