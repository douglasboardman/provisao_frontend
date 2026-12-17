import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Input } from '../../components/ui/input'
import { Textarea } from '../../components/ui/textarea'
import { Button } from '../../components/ui/button'
import type { ResultadoSecretaria } from '../../api/secretaria'
export const hoje = () => new Date().toLocaleDateString('en-CA')
export const codigos = (s: string) => [...new Set(s.split(',').map(x => x.trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '_')).filter(Boolean))]
export function Campo({ label, value, onChange, type = 'text', required = true }: { label: string; value: string | number; onChange: (v: string) => void; type?: string; required?: boolean }) {
  return <label className="grid gap-1 text-sm">{label}<Input type={type} required={required} value={value} onChange={e => onChange(e.target.value)} /></label>
}
export function Area({ label, value, onChange, required = true }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) { return <label className="grid gap-1 text-sm">{label}<Textarea rows={4} required={required} value={value} onChange={e => onChange(e.target.value)} /></label> }
export function Escolha({ label, value, onChange, children, required = true, disabled }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode; required?: boolean; disabled?: boolean }) {
  const id = useId()
  const campo = useRef<HTMLSelectElement>(null)
  const [texto, setTexto] = useState('')
  const [cortado, setCortado] = useState(false)

  useLayoutEffect(() => {
    setTexto(value ? campo.current?.selectedOptions[0]?.label ?? '' : '')
  }, [value, children])

  useLayoutEffect(() => {
    const seletor = campo.current
    if (!seletor || !texto) return
    let largura = 0
    const conferir = () => {
      const disponivel = seletor.offsetWidth
      if (!disponivel) return
      largura ||= larguraDaOpcao(seletor, texto)
      setCortado(largura > disponivel)
    }
    const atualizarFonte = () => { largura = 0; conferir() }
    conferir()
    const observador = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(conferir)
    observador?.observe(seletor)
    document.fonts?.addEventListener('loadingdone', atualizarFonte)
    return () => {
      observador?.disconnect()
      document.fonts?.removeEventListener('loadingdone', atualizarFonte)
    }
  }, [texto])

  return <div className="grid min-w-0 grid-cols-1 gap-1 text-sm">
    <label htmlFor={id}>{label}</label>
    <select ref={campo} id={id} disabled={disabled} className="h-[38px] w-full rounded-md border bg-card px-3 text-base" value={value} onChange={e => onChange(e.target.value)} required={required}>{children}</select>
    {texto && cortado && <p aria-hidden="true" className="text-muted-foreground [overflow-wrap:anywhere]">{texto}</p>}
  </div>
}

// O scrollWidth do select não revela o corte. Meça só a opção atual, incluindo a seta nativa.
function larguraDaOpcao(seletor: HTMLSelectElement, texto: string) {
  const amostra = document.createElement('select')
  amostra.className = seletor.className
  amostra.style.cssText = 'position:fixed;visibility:hidden;width:max-content;max-width:none'
  amostra.append(new Option(texto))
  seletor.after(amostra)
  const largura = amostra.offsetWidth
  amostra.remove()
  return largura
}

export function Check({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) { return <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />{label}</label> }
export function useComando<T extends object>(enviar: (v: T & { idempotencia: string }) => Promise<ResultadoSecretaria>, concluido?: (r: ResultadoSecretaria) => void, escopo = '') {
  const client = useQueryClient()
  const pendente = useRef({ corpo: '', chave: '' })
  return useMutation({ mutationFn: (v: T) => {
    const corpo = JSON.stringify([escopo, v])
    if (corpo !== pendente.current.corpo) pendente.current = { corpo, chave: crypto.randomUUID() }
    return enviar({ ...v, idempotencia: pendente.current.chave })
  }, onSuccess: r => { pendente.current = { corpo: '', chave: '' }; void client.invalidateQueries({ queryKey: ['secretaria'] }); void client.invalidateQueries({ queryKey: ['eventos-membresia'] }); concluido?.(r) } })
}
export function ErroAoSalvar({ erro }: { erro: Error }) {
  return <p role="alert" className="text-destructive">{erro instanceof TypeError ? 'Falha de conexão. Suas alterações estão no formulário. Tente salvar novamente.' : erro.message}</p>
}

export function useAvisoSalvo(ateInicial = 0) {
  const [avisoAte, definirAvisoAte] = useState(() => ateInicial > Date.now() ? ateInicial : 0)
  useEffect(() => {
    if (!avisoAte) return
    const timer = window.setTimeout(() => definirAvisoAte(0), Math.max(0, avisoAte - Date.now()))
    return () => window.clearTimeout(timer)
  }, [avisoAte])
  function confirmar() {
    const ate = Date.now() + 3000
    definirAvisoAte(ate)
    return ate
  }
  return { visivel: avisoAte > 0, confirmar }
}

export function AcoesDeGravacao({ salvo, children }: { salvo: boolean; children: ReactNode }) {
  return <div className="flex max-w-full items-center gap-2 sm:gap-3 max-[440px]:gap-1 max-[440px]:[&_button]:px-2 max-[440px]:[&_button]:text-xs max-[360px]:[&_button]:px-0.5">
    <span role="status" className="text-sm font-medium text-emerald-800 max-[440px]:text-xs">
      {salvo && 'Registro salvo.'}
    </span>
    {children}
  </div>
}

export function Salvar({ pending, error, success, label = 'Salvar', disabled = false }: { pending: boolean; error: Error | null; success: boolean; label?: string; disabled?: boolean }) {
  return <div className="space-y-2">{error && <ErroAoSalvar erro={error}/>}{success && <p role="status">Registro salvo.</p>}<Button type="submit" disabled={pending || disabled}>{pending ? 'Salvando…' : label}</Button></div>
}

export function CampoPapeis({ value, onChange, label }: { value: string[]; onChange: (v: string[]) => void; label: string }) {
  const [raw, setRaw] = useState(value.join(', '))
  return <Campo label={label} value={raw} onChange={s => { setRaw(s); onChange(codigos(s)) }} />
}
