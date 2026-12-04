import { useEffect, useState, type ReactNode } from 'react'
import { secretariaApi } from '../../../api/secretaria'
import { minhaAssembleia } from '../../../api/minha-assembleia'
import { Button } from '../../../components/ui/button'

export function PresencaNoEditor({ id, assembleia = false, children }: { id: string; assembleia?: boolean; children: ReactNode }) {
  const [aberto, setAberto] = useState(false)
  const [erro, setErro] = useState('')
  const [tentativa, repetir] = useState(0)
  useEffect(() => {
    // Uma aba tem sua própria presença. Fechar uma delas preserva a proteção das demais.
    const aba = crypto.randomUUID()
    const api = assembleia ? minhaAssembleia : secretariaApi
    let desmontado = false
    let suspenso = false
    let enviando = false
    const liberar = () => { void api.fecharEditor(id, aba).catch(() => {}) }
    async function renovar() {
      if (desmontado || suspenso || enviando) return
      enviando = true
      try {
        await api.abrirEditor(id, aba)
        if (desmontado || suspenso) { liberar(); return }
        setAberto(true)
        setErro('')
      } catch (e) {
        if (!desmontado && !suspenso) setErro(e instanceof Error ? e.message : 'Falha ao registrar a sessão do editor.')
      } finally {
        enviando = false
      }
    }
    const sair = () => { suspenso = true; liberar() }
    const voltar = () => { suspenso = false; void renovar() }
    void renovar()
    const intervalo = window.setInterval(renovar, 30_000)
    window.addEventListener('focus', renovar)
    window.addEventListener('pageshow', voltar)
    window.addEventListener('pagehide', sair)
    return () => {
      desmontado = true
      window.clearInterval(intervalo)
      window.removeEventListener('focus', renovar)
      window.removeEventListener('pageshow', voltar)
      window.removeEventListener('pagehide', sair)
      liberar()
    }
  }, [id, assembleia, tentativa])
  return <>
    {erro && <div role="alert" className="surface flex items-center gap-3">{erro}
      <Button variant="outline" onClick={() => repetir(n => n + 1)}>Tentar novamente</Button></div>}
    {!aberto && !erro && <p role="status">Abrindo minuta…</p>}
    {aberto && <div className="contents" inert={!!erro}>{children}</div>}
  </>
}
