import { useEffect, useRef, useState } from 'react'
import { ChevronDown, GraduationCap } from 'lucide-react'
import { conceptSeen, markConcept, type Concept, type ConceptArea } from '../lib/newConcept'

/** "Novo: COMANDO": abre sozinho na 1ª vez que o comando aparece; depois fica fechado. */
export function ConceptCard({ concept, area, dark = false, className = '' }: { concept: Concept; area: ConceptArea; dark?: boolean; className?: string }) {
  const [open, setOpen] = useState(() => !conceptSeen(area, concept.name))
  const done = useRef('')
  useEffect(() => {
    const key = `${area}:${concept.name}`
    if (done.current === key) return
    done.current = key
    setOpen(!conceptSeen(area, concept.name))
    markConcept(area, concept.name)
  }, [area, concept.name])
  return (
    <div className={`overflow-hidden rounded-xl border ${dark ? 'border-[#7cc4ff]/30 bg-[#7cc4ff]/10' : 'border-[#bfe3ff] bg-[#f0f8ff]'} ${className}`}>
      <button onClick={() => setOpen((v) => !v)} className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-bold ${dark ? 'text-[#a9dcff]' : 'text-[#0b5cad]'}`}>
        <GraduationCap size={15} className="shrink-0" />
        <span className="flex-1">
          Novo: <code className="font-mono">{concept.name}</code>
        </span>
        <ChevronDown size={15} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className={`capi-pop space-y-2 px-3 pb-3 text-sm ${dark ? 'text-[#dbe6f5]' : 'text-slate-700'}`}>
          <p>{concept.text}</p>
          {concept.example && <pre className="overflow-x-auto rounded-lg bg-[#16181d] px-3 py-2 font-mono text-[11.5px] whitespace-pre-wrap text-[#cfe6ff]">{concept.example}</pre>}
        </div>
      )}
    </div>
  )
}
