import { SeletorDashboard } from './ModeloDashboard'
import { modelosDashboard } from '../../api/dashboard'
import { ICONES } from '../../lib/icones'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { autorizacaoApi, type ConcessaoPerfil, type PerfilAtuacao, type PerfilAtuacaoEditavel } from '../../api/autorizacao'
import { ApiRequestError } from '../../api/client'
import { CabecalhoPainel, ModificadorContexto } from '../../components/shared/Workspace'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../components/ui/dialog'
import { useAuthStore } from '../../stores/auth'
import { FormularioPerfilAtuacao } from './FormularioPerfilAtuacao'

function mensagem(erro: unknown, padrao: string) {
  return erro instanceof ApiRequestError ? erro.messages.join(' ') : padrao
}

function dataHora(data: string) {
  return new Date(data).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

export function PerfisAtuacaoPage() {
  const [id, selecionar] = useState('')
  const [criando, criar] = useState(false)
  const [edicao, editar] = useState<PerfilAtuacaoEditavel | null>(null)
  const [atualizado, definirAtualizado] = useState('')
  const ator = useAuthStore(s => s.user)
  const q = useQuery({ queryKey: ['autorizacao', ator?.igreja_id, ator?.sub, 'perfis-atuacao'], queryFn: autorizacaoApi.perfisAtuacao, retry: false })
  if (q.isPending) return <p role="status">Consultando perfis…</p>
  if (q.isError) return <p role="alert">{mensagem(q.error, 'Não foi possível carregar os perfis.')}</p>
  const perfil = q.data.modelos.find(m => m.id === id) ?? q.data.modelos[0]

  return <div className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="flex items-center gap-2 text-xl font-heading font-bold"><ICONES.perfisAcesso aria-hidden="true" className="size-6 shrink-0 text-purple" />Perfis de acesso</h1>
      {q.data.pode_criar && !edicao && <Button variant={criando ? 'outline' : 'default'} aria-expanded={criando} onClick={() => {
        definirAtualizado('')
        criar(!criando)
      }}>
        {!criando && <ICONES.criar aria-hidden="true"/>}{criando ? 'Fechar formulário' : 'Novo perfil'}
      </Button>}
    </header>
    {criando ? <section className="surface">
      <FormularioPerfilAtuacao salvo={novo => { selecionar(novo); criar(false) }}/>
    </section> : edicao ? <section className="surface space-y-4">
      <CabecalhoPainel icone={ICONES.editar} titulo={`Editar perfil ${edicao.nome}`} />
      <FormularioPerfilAtuacao perfil={edicao} cancelar={() => editar(null)} salvo={salvo => {
        selecionar(salvo)
        definirAtualizado(salvo)
        editar(null)
      }}/>
    </section> : perfil ? <>
      <ModificadorContexto icone={ICONES.perfisAcesso}><label className="block max-w-md space-y-1 text-sm font-medium">
        <span>Perfil</span>
        <select aria-label="Perfil" className="h-10 w-full rounded-md border border-input bg-card px-3" value={perfil.id} onChange={e => {
          definirAtualizado('')
          selecionar(e.target.value)
        }}>
          {q.data.modelos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </select>
      </label></ModificadorContexto>
      {atualizado === perfil.id && <p role="status" className="text-sm">Perfil atualizado.</p>}
      <DetalhePerfil key={perfil.id} perfil={perfil} administrar={q.data.pode_criar} editar={() => {
        if (!perfil.edicao) return
        definirAtualizado('')
        editar({ ...perfil, edicao: perfil.edicao })
      }}/>
    </> : <p className="text-muted-foreground">Nenhum perfil de acesso cadastrado.</p>}
  </div>
}

function PaginaInicialPerfil({ perfil, administrar }: { perfil: PerfilAtuacao; administrar: boolean }) {
  const cache = useQueryClient()
  const [escolha, escolher] = useState(perfil.dashboard)
  const salvar = useMutation({
    mutationFn: () => autorizacaoApi.alterarDashboard(perfil.id, escolha),
    onSuccess: async () => {
      await Promise.all(['autorizacao', 'dashboard', 'navegacao'].map(chave => cache.invalidateQueries({ queryKey: [chave] })))
    },
  })
  return <section className="space-y-3 rounded-xl border p-4">
    <h3 className="font-semibold">Página inicial</h3>
    {administrar ? <form onSubmit={e => { e.preventDefault(); if (!salvar.isPending && escolha !== perfil.dashboard) salvar.mutate() }}>
      <fieldset disabled={salvar.isPending} className="flex flex-wrap items-end gap-3">
        <SeletorDashboard valor={escolha} selecionar={valor => { escolher(valor); salvar.reset() }}/>
        <Button variant="outline" disabled={escolha === perfil.dashboard}>{salvar.isPending ? 'Salvando…' : 'Salvar dashboard'}</Button>
      </fieldset>
      {salvar.isError && <p role="alert" className="mt-2 text-sm text-destructive">{mensagem(salvar.error, 'Não foi possível salvar o dashboard.')}</p>}
      {salvar.isSuccess && <p role="status" className="mt-2 text-sm">Dashboard atualizado.</p>}
    </form> : <p className="text-sm">{modelosDashboard[perfil.dashboard]}</p>}
  </section>
}

function DetalhePerfil({ perfil, administrar, editar }: { perfil: PerfilAtuacao; administrar: boolean; editar: () => void }) {
  const [usuario, selecionar] = useState('')
  const [revogar, definirRevogacao] = useState<ConcessaoPerfil | null>(null)
  const ator = useAuthStore(s => s.user)
  const cache = useQueryClient()
  const q = useQuery({ queryKey: ['autorizacao', ator?.igreja_id, ator?.sub, 'concessoes-perfil', perfil.id],
    queryFn: () => autorizacaoApi.concessoesPerfil(perfil.id), retry: false })
  const revisar = useMutation({ mutationFn: (id: string) => autorizacaoApi.previaConcessaoPerfil(perfil.id, id) })
  const conceder = useMutation({
    mutationFn: (previa: string) => autorizacaoApi.concederPerfil(perfil.id, usuario, previa),
    onSuccess: async () => {
      revisar.reset()
      selecionar('')
      await cache.invalidateQueries({ queryKey: ['autorizacao'] })
    },
  })
  const pendente = revisar.isPending || conceder.isPending
  const conta = q.data?.contas.find(c => c.id === usuario)
  const previa = conta ? revisar.data : undefined
  const erro = revisar.error ?? conceder.error
  const requisitos = perfil.requisitos ?? [perfil.requisito]

  return <section className="surface space-y-4">
    <CabecalhoPainel icone={ICONES.perfisAcesso} titulo={perfil.nome}>
      {administrar && perfil.edicao && <Button type="button" variant="outline" onClick={editar}>
        <ICONES.editar aria-hidden="true"/>Editar perfil
      </Button>}
    </CabecalhoPainel>
    <div className="space-y-3">
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">{requisitos.length > 1 ? 'Basta exercer um dos cargos ou mandatos abaixo.' : 'Cargo ou mandato exigido'}</p>
        <ul className="flex flex-wrap gap-2">{requisitos.map(requisito => <li key={requisito}><Badge variant="secondary">{requisito}</Badge></li>)}</ul>
      </div>
      <details className="rounded-lg border p-3 text-sm">
        <summary className="cursor-pointer font-medium">Permissões do perfil ({perfil.acoes.length})</summary>
        <ul className="mt-3 grid list-inside list-disc gap-2 sm:grid-cols-2">
          {perfil.acoes.map(a => <li key={a.acao}>{a.rotulo}</li>)}
        </ul>
      </details>
    </div>
    <div className="@container space-y-4">
      <div className="grid gap-4 @min-[46rem]:grid-cols-2">
        <section className="min-w-0 space-y-3 rounded-xl border p-4">
          <h3 className="font-semibold">Atribuir perfil</h3>
          {q.isPending && <p role="status">Consultando contas e concessões…</p>}
          {q.isError && <p role="alert">{mensagem(q.error, 'Não foi possível consultar as concessões.')}</p>}
          {conceder.isSuccess && <p role="status" className="text-sm">Perfil atribuído.</p>}
          {erro && <p className="text-sm text-destructive" role="alert">{mensagem(erro, 'Não foi possível registrar a concessão.')}</p>}
          {q.data && (q.data.contas.length ? <form className="space-y-4" onSubmit={e => {
            e.preventDefault()
            if (previa && !pendente) conceder.mutate(previa.previa)
          }}>
            <div className="flex flex-wrap items-end gap-3">
              <label className="block min-w-0 flex-1 basis-64 space-y-1 text-sm font-medium">
                <span>Conta de atuação elegível</span>
                <select className="h-10 w-full rounded-md border border-input bg-card px-3" value={conta ? usuario : ''} disabled={pendente} onChange={e => {
                  selecionar(e.target.value)
                  revisar.reset()
                  conceder.reset()
                }}>
                  <option value="">Selecione uma conta</option>
                  {q.data.contas.map(c => <option key={c.id} value={c.id}>{c.nome_usuario} · {c.email_login}</option>)}
                </select>
              </label>
              <Button type="button" variant="outline" disabled={!conta || pendente} onClick={() => {
                conceder.reset()
                revisar.mutate(usuario)
              }}>{revisar.isPending ? 'Consultando…' : 'Gerar prévia'}</Button>
            </div>
            {previa && <div className="space-y-3">
              {previa.requisito && <p className="text-sm font-medium">{previa.requisito}</p>}
              <p className="text-sm text-muted-foreground">
                {previa.fim ? `Em vigor até ${dataHora(previa.fim)}, enquanto houver exercício do mandato ou cargo.` : 'Em vigor enquanto houver exercício do mandato ou cargo.'}
              </p>
              <ul className="divide-y rounded-lg border">
                {previa.itens.map(a => <li key={a.acao} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span>{a.rotulo}</span>
                  <Badge variant={a.sobreposta ? 'outline' : 'success'}>{a.sobreposta ? 'Há atribuição no período' : 'A conceder'}</Badge>
                </li>)}
              </ul>
              {previa.itens.every(a => a.sobreposta) && <p className="text-sm text-muted-foreground">
                A conta já tem atribuições para todos os serviços no período. A confirmação vincula o perfil e preserva essas atribuições.
              </p>}
              <Button disabled={pendente}>{conceder.isPending ? 'Atribuindo…' : 'Confirmar concessão'}</Button>
            </div>}
          </form> : <p className="text-sm text-muted-foreground">Nenhuma conta de atuação atende aos requisitos deste perfil.</p>)}
        </section>
        <PaginaInicialPerfil perfil={perfil} administrar={administrar}/>
      </div>
      {q.data && <section className="min-w-0 space-y-3 border-t pt-4">
        <h3 className="font-semibold">Concessões do perfil</h3>
        {q.data.concessoes.length ? <div className="rounded-lg border [--colunas-concessoes:minmax(0,1fr)_minmax(0,1.4fr)_9rem_7rem_5.5rem]">
          <div aria-hidden="true" className="hidden items-center gap-x-4 rounded-t-lg border-b bg-muted/40 px-4 py-2.5 text-sm font-medium text-muted-foreground @min-[44rem]:grid @min-[44rem]:grid-cols-[var(--colunas-concessoes)]">
            <span>Conta</span>
            <span>E-mail</span>
            <span>Concedida em</span>
            <span>Situação</span>
            <span className="text-right">Ação</span>
          </div>
          <ul className="divide-y">
            {q.data.concessoes.map(c => <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 text-sm @min-[44rem]:grid @min-[44rem]:grid-cols-[var(--colunas-concessoes)]">
              <span className="w-full min-w-0 font-medium [overflow-wrap:anywhere] @min-[44rem]:w-auto">{c.nome_usuario}</span>
              <span className="w-full min-w-0 text-muted-foreground [overflow-wrap:anywhere] @min-[44rem]:w-auto">{c.email_login}</span>
              <time className="w-full text-muted-foreground tabular-nums @min-[44rem]:w-auto" dateTime={c.inicio}>
                <span className="@min-[44rem]:sr-only">Desde </span>{dataHora(c.inicio)}
              </time>
              <Badge className="justify-self-start whitespace-nowrap" variant={c.vigente ? 'success' : 'outline'}>{c.vigente ? 'Vigente' : 'Sem vigência'}</Badge>
              <Button className="ml-auto" variant="outline" size="sm" aria-label={'Revogar concessão de ' + c.nome_usuario} onClick={() => definirRevogacao(c)}>Revogar</Button>
            </li>)}
          </ul>
        </div> : <p className="text-sm text-muted-foreground">Nenhuma concessão registrada.</p>}
      </section>}
    </div>
    {revogar && <RevogarPerfil concessao={revogar} fechar={() => definirRevogacao(null)}/>}
  </section>
}

function RevogarPerfil({ concessao, fechar }: { concessao: ConcessaoPerfil; fechar: () => void }) {
  const cache = useQueryClient()
  const mut = useMutation({
    mutationFn: () => autorizacaoApi.revogarPerfil(concessao.id),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['autorizacao'] })
      fechar()
    },
  })
  return <Dialog open onOpenChange={aberto => { if (!aberto && !mut.isPending) fechar() }}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Revogar concessão</DialogTitle>
        <DialogDescription>As atribuições concedidas por este perfil serão retiradas da conta {concessao.email_login}.</DialogDescription>
      </DialogHeader>
      <form className="space-y-4" onSubmit={e => {
        e.preventDefault()
        if (!mut.isPending) mut.mutate()
      }}>
        {mut.isError && <p className="text-sm text-destructive" role="alert">{mensagem(mut.error, 'Não foi possível revogar.')}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={mut.isPending} onClick={fechar}>Cancelar</Button>
          <Button variant="destructive" disabled={mut.isPending}>{mut.isPending ? 'Revogando…' : 'Revogar concessão'}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
}
