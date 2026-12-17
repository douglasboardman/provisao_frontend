import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CheckboxItem, ItemIndicator } from '@radix-ui/react-dropdown-menu'
import { Check, ChevronDown } from 'lucide-react'
import { secretariaApi, type Participante, type ReuniaoSecretaria } from '../../api/secretaria'
import { SeletorPessoa } from '../../components/shared/SeletorPessoa'
import { Button } from '../../components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '../../components/ui/dropdown-menu'
import { ICONES } from '../../lib/icones'
import { useAuthStore } from '../../stores/auth'

const papeis = new Map([
  ['PARTICIPANTE', 'Participante'],
  ['PRESIDENTE', 'Presidente'],
  ['SECRETARIO', 'Secretário'],
])
const daMesa = (papel: string) => papel === 'PRESIDENTE' || papel === 'SECRETARIO'
export const nomePapelReuniao = (papel: string) => papeis.get(papel) ?? papel[0] + papel.slice(1).toLowerCase().replace(/_/g, ' ')

function PapeisParticipante({ nome, selecionados, opcoes, formal, alterar }: {
  nome: string; selecionados: string[]; opcoes: string[]; formal: boolean; alterar: (v: string[]) => void
}) {
  const texto = selecionados.map(nomePapelReuniao).join(', ')
  const disponiveis = [...new Set([...papeis.keys(), ...opcoes, ...selecionados])]
    .filter(p => !formal || !daMesa(p) || selecionados.includes(p))
  if (disponiveis.length === 1) return <span>{texto}</span>
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button compactar={false} type="button" variant="outline" className="h-auto min-h-9 w-full min-w-0 justify-between whitespace-normal bg-background px-3 text-left"
        aria-label={'Papéis de ' + nome + ' · ' + texto}>
        <span className="min-w-0 break-words">{texto}</span><ChevronDown aria-hidden="true"/>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start" className="max-h-64 min-w-[var(--radix-dropdown-menu-trigger-width)] overflow-y-auto">
      {disponiveis.map(papel => {
        const ativo = selecionados.includes(papel)
        return <CheckboxItem key={papel} checked={ativo} onSelect={e => e.preventDefault()}
          disabled={(formal && daMesa(papel)) || (ativo && selecionados.length === 1) || (!ativo && selecionados.length >= 20)}
          className="flex cursor-pointer items-center gap-2 rounded px-2 py-2 text-sm outline-none focus:bg-muted data-[disabled]:cursor-default data-[disabled]:opacity-60"
          onCheckedChange={marcado => alterar(marcado ? [...selecionados, papel] : selecionados.filter(p => p !== papel))}>
          <span className="size-4 rounded border border-input"><ItemIndicator><Check className="size-3.5" aria-hidden="true"/></ItemIndicator></span>
          {nomePapelReuniao(papel)}
        </CheckboxItem>
      })}
    </DropdownMenuContent>
  </DropdownMenu>
}

const limite = 1000
const colunas = '@3xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_5rem_10rem_2.5rem]'
export function ParticipantesReuniao({ reuniao, data, pessoas, participantes, alterar, papeisModelo, agendada }: {
  reuniao: ReuniaoSecretaria; data: string; pessoas: { id: string; nome_completo: string }[]
  participantes: Participante[]; alterar: (v: Participante[]) => void; papeisModelo: string[]; agendada: boolean
}) {
  const [pessoa, selecionar] = useState('')
  const usuario = useAuthStore(s => s.user)
  const integrantes = useQuery({
    queryKey: ['secretaria', usuario?.sub, usuario?.igreja_id, reuniao.id, 'integrantes', data],
    queryFn: () => secretariaApi.integrantesReuniao(reuniao.id, data),
    enabled: !!data, retry: false, gcTime: 0,
  })
  const nomes = new Map(reuniao.participantes.map(p => [p.pessoa_id, p.retrato.nome]))
  const incluidos = new Set(participantes.map(p => p.pessoa_id))
  const opcoes = pessoas.flatMap(p => {
    nomes.set(p.id, p.nome_completo)
    return incluidos.has(p.id) ? [] : [{ id: p.id, nome: p.nome_completo }]
  })
  const faltam = new Set(integrantes.data?.filter(id => !incluidos.has(id)))
  const novos = opcoes.filter(p => faltam.has(p.id))
  const excede = novos.length + participantes.length > limite
  const formal = !!reuniao.instalacao_formal
  const presentes = participantes.filter(p => p.presente).length
  function incluir(ids: string[]) {
    const adicionais = ids.map(pessoa_id => ({ pessoa_id, presente: !agendada, papeis: ['PARTICIPANTE'], pode_propor: false }))
    alterar([...participantes, ...adicionais])
    selecionar('')
  }
  function atualizar(p: Participante, patch: Partial<Participante>) {
    alterar(participantes.map(atual => atual === p ? { ...p, ...patch } : atual))
  }
  return <section className="@container min-w-0 space-y-3" aria-label="Presença e mesa">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h4 className="font-semibold">Presença e mesa</h4>
      <span role="status" className="rounded-full bg-muted px-3 py-1 text-sm font-medium">
        {presentes} {presentes === 1 ? 'presente' : 'presentes'} de {participantes.length} {participantes.length === 1 ? 'participante' : 'participantes'}
      </span>
    </div>
    {formal && <p className="text-sm text-muted-foreground">Defina o presidente e o secretário em Presença e mesa da assembleia.</p>}
    {agendada && <p className="text-sm text-muted-foreground">Para confirmar presenças, altere a situação da reunião para Em andamento ou Encerrada.</p>}
    <div className="grid items-end gap-2 @lg:grid-cols-[1fr_auto] @3xl:grid-cols-[1fr_auto_auto]">
      <div className="grid min-w-0 gap-1 text-sm"><span>Adicionar participante</span>
        <SeletorPessoa rotulo="Adicionar participante" value={pessoa} onChange={selecionar} opcoes={opcoes}/>
      </div>
      <Button type="button" variant="outline" disabled={!pessoa || participantes.length >= limite}
        onClick={() => incluir([pessoa])}><ICONES.criar aria-hidden="true"/>Adicionar pessoa</Button>
      <Button type="button" variant="outline" className="h-auto min-h-10 whitespace-normal @lg:col-span-2 @3xl:col-span-1"
        disabled={!novos.length || excede || integrantes.isError || novos.length !== faltam.size}
        onClick={() => incluir(novos.map(p => p.id))}>
        <ICONES.orgaos aria-hidden="true"/>{agendada ? 'Incluir integrantes do órgão' : 'Incluir integrantes como presentes'}
        {!!novos.length && ' (' + novos.length + ')'}
      </Button>
    </div>
    {integrantes.isError ? <p className="text-sm" role="alert">{integrantes.error.message}{' '}
      <button type="button" className="underline" onClick={() => void integrantes.refetch()}>Tentar novamente</button></p>
      : <p className="text-sm text-muted-foreground">{!data ? 'Informe a data da reunião.' :
        integrantes.isPending ? 'Consultando a composição na data da reunião…' :
        excede ? 'A inclusão ultrapassa o limite de 1.000 participantes. Adicione as pessoas individualmente.' :
        novos.length !== faltam.size ? 'Há integrantes indisponíveis na lista de pessoas. Confira o cadastro antes de incluir o grupo.' :
        !integrantes.data.length ? 'Nenhum integrante encontrado na data da reunião.' :
        !novos.length ? 'Todos os integrantes do órgão já estão na lista.' :
        'A inclusão usa a composição na data da reunião e preserva os registros da lista.'}</p>}
    {!!participantes.length && <div className="divide-y rounded-xl border">
      <div aria-hidden="true" className={'hidden items-center gap-3 rounded-t-xl bg-muted/60 px-3 py-2 text-sm font-medium @3xl:grid ' + colunas}>
        <span>Participante</span><span>Papéis na reunião</span><span className="text-center">Presente</span>
        <span className="text-center">Pode apresentar propostas</span>
      </div>
      {participantes.map(p => {
        const nome = nomes.get(p.pessoa_id) ?? 'Pessoa'
        const titular = formal && p.papeis.some(daMesa)
        return <div key={p.pessoa_id} role="group" aria-label={nome}
          className={'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-2 text-sm ' + colunas}>
          <span className="break-words font-medium">{nome}</span>
          <div className="col-span-2 min-w-0 @3xl:col-span-1">
            <span className="mb-1 block text-xs text-muted-foreground @3xl:hidden">Papéis na reunião</span>
            <PapeisParticipante nome={nome} selecionados={p.papeis} opcoes={papeisModelo} formal={formal}
              alterar={papeis => atualizar(p, { papeis })}/>
          </div>
          {(['presente', 'pode_propor'] as const).map(k => <label key={k} className="col-span-2 flex min-h-8 items-center gap-2 @3xl:col-span-1 @3xl:justify-center">
            <input type="checkbox" className="size-4 accent-purple" checked={!!p[k]} disabled={k === 'presente' && (titular || (agendada && !p.presente))}
              onChange={e => atualizar(p, { [k]: e.target.checked })}/>
            <span className="@3xl:sr-only">{k === 'presente' ? 'Presente' : 'Pode apresentar propostas'}</span>
          </label>)}
          <Button type="button" variant="ghost" size="icon" className="col-start-2 row-start-1 text-muted-foreground hover:text-destructive @3xl:col-auto @3xl:row-auto"
            aria-label={'Remover participante ' + nome} title="Remover participante" disabled={titular}
            onClick={() => alterar(participantes.filter(atual => atual !== p))}><ICONES.excluir aria-hidden="true"/></Button>
        </div>
      })}
    </div>}
  </section>
}
