import { useEffect, useRef, useState } from 'react'
import { CircleHelp } from 'lucide-react'
import { Button } from '../ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog'

/** A ação só continua com confirmação explícita. Fechar ou desmontar equivale a cancelar. */
export function useConfirmacao() {
  const [mensagem, definir] = useState('')
  const pendente = useRef<((resposta: boolean) => void) | null>(null)
  const origem = useRef<Element | null>(null)
  useEffect(() => () => { pendente.current?.(false) }, [])

  function confirmar(texto: string) {
    return new Promise<boolean>(resolver => {
      if (pendente.current) return resolver(false)
      origem.current = document.activeElement
      pendente.current = resolver
      definir(texto)
    })
  }
  function concluir(resposta: boolean) {
    pendente.current?.(resposta)
    pendente.current = null
    definir('')
  }
  const dialogo = <Dialog open={!!mensagem} onOpenChange={aberto => { if (!aberto) concluir(false) }}>
    <DialogContent className="janela-confirmar" onCloseAutoFocus={evento => {
      if (origem.current instanceof HTMLElement && origem.current.isConnected) {
        evento.preventDefault()
        origem.current.focus({ preventScroll: true })
      }
    }}>
      <DialogHeader>
        <CircleHelp aria-hidden className="size-20 text-primary" strokeWidth={1.2}/>
        <DialogTitle>Confirmar alteração</DialogTitle>
        <DialogDescription>{mensagem}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => concluir(false)}>Cancelar</Button>
        <Button type="button" onClick={() => concluir(true)}>Confirmar</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
  return { confirmar, dialogo }
}
