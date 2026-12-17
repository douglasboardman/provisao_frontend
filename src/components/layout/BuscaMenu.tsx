import { useState } from 'react'
import { Link } from 'react-router'
import * as Dialog from '@radix-ui/react-dialog'
import { ICONES } from '../../lib/icones'
import { useMenu } from './use-menu'

function normalizar(texto: string) {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

export function BuscaMenu() {
  const [termo, buscar] = useState('')
  const destinos = useMenu().filter(item => item.kind === 'item')
    .filter(item => normalizar(item.label).includes(normalizar(termo)))
  return <Dialog.Root onOpenChange={() => buscar('')}>
    <Dialog.Trigger className="atalho" aria-label="Buscar no menu">
      <ICONES.buscar className="size-4 opacity-60" /><span className="max-sm:hidden">Buscar</span>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
      <Dialog.Content aria-describedby={undefined} className="fixed inset-x-0 top-0 z-50 bg-card shadow-lg">
        <Dialog.Title className="sr-only">Buscar no menu</Dialog.Title>
        <div className="mx-auto max-w-3xl px-4">
          <div className="flex h-[68px] items-center gap-3">
            <ICONES.buscar aria-hidden className="size-5 text-muted-foreground" />
            <input type="search" aria-label="Buscar área" placeholder="Buscar área…" className="min-w-0 flex-1 py-2"
              value={termo} onChange={e => buscar(e.target.value)} />
            <Dialog.Close aria-label="Fechar busca" className="atalho"><ICONES.fechar size={18} /></Dialog.Close>
          </div>
          <nav aria-label="Resultados" className="max-h-[65dvh] overflow-y-auto border-t py-2">
            {!destinos.length && <p role="status" className="py-3 text-muted-foreground">Nenhuma área encontrada.</p>}
            {destinos.map(({ path, label, icon: Icon }) => <Dialog.Close asChild key={path}>
              <Link to={path} className="flex items-center gap-3 rounded px-3 py-2 text-sm font-medium hover:bg-muted focus-visible:-outline-offset-2">
                <Icon className="size-4 text-primary" />{label}
              </Link>
            </Dialog.Close>)}
          </nav>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
