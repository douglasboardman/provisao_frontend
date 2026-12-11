import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { pessoasApi, type FichaPessoa } from '../../api/pessoas'
import { eventosMembresiaApi } from '../../api/eventos-membresia'
import { lancamentosApi } from '../../api/lancamentos'
import { oficiaisApi } from '../../api/oficiais'
import { secretariaApi, type ItemAtuacao } from '../../api/secretaria'
import { CabecalhoArea, CabecalhoPainel, dataCivil } from '../../components/shared/Workspace'
import { ErrorState } from '../../components/shared/ErrorState'
import { DataTable } from '../../components/shared/DataTable'
import { Abas, type Aba } from '../../components/ui/abas'
import { Button } from '../../components/ui/button'
import { Badge } from '../../components/ui/badge'
import { usePermissions } from '../../hooks/use-permissions'
import { useAuthStore } from '../../stores/auth'
import { ICONES } from '../../lib/icones'
import { rotulosOficio } from '../../lib/oficiais-labels'
import { useRecurso } from '../../lib/recursos'
import { formatCep, formatCpf, formatTelefone } from '../../lib/formatters'
import { ROL_LABELS, TIPO_LABELS, MOTIVACAO_LABELS } from '../../lib/membresia-labels'
import { atosQueExigemConferencia, dataCivilLocal, eventoMembresiaVigente } from '../../lib/membresia-temporal'
import { TipoTransacao } from '../../types/enums'

function Campos({ titulo, campos }: { titulo: string; campos: [string, string | undefined | null][] }) {
  return <section className="surface space-y-4">
    <h2 className="text-lg font-semibold">{titulo}</h2>
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {campos.map(([nome, valor]) => <div key={nome} className="min-w-0">
        <dt className="text-sm text-muted-foreground">{nome}</dt><dd className="mt-1 break-words font-medium">{valor || '—'}</dd>
      </div>)}
    </dl>
  </section>
}

function Cadastro({ p }: { p: FichaPessoa }) {
  const civil = { SOLTEIRO: 'Solteiro(a)', CASADO: 'Casado(a)', DIVORCIADO: 'Divorciado(a)', VIUVO: 'Viúvo(a)' }
  return <div className="space-y-4">
    <Campos titulo="Identificação" campos={[
      ['Nome completo', p.nome_completo], ['Nascimento', dataCivil(p.data_nascimento)],
      ['CPF', p.cpf && formatCpf(p.cpf)], ['Sexo', p.sexo === 'FEMININO' ? 'Feminino' : 'Masculino'],
      ['Estado civil', civil[p.estado_civil]], ['Cônjuge', p.conjuge],
      ['Tratamento', p.tratamentos?.descricao], ['Profissão', p.profissao?.nome],
    ]} />
    <Campos titulo="Contato e endereço" campos={[
      ['Telefone celular', p.telefone_celular && formatTelefone(p.telefone_celular)], ['E-mail', p.email],
      ['Logradouro', [p.logradouro, p.numero, p.complemento].filter(Boolean).join(', ')], ['Bairro', p.bairro],
      ['Cidade / UF', [p.cidade, p.estado].filter(Boolean).join(' / ')], ['CEP', p.cep && formatCep(p.cep)],
    ]} />
  </div>
}

function Familia({ p }: { p: FichaPessoa }) {
  const grupo = p.grupos_familiares
  return <section className="surface space-y-4">
    <CabecalhoPainel icone={ICONES.familias} titulo={grupo?.nome_familia || 'Grupo familiar'} />
    {grupo?.pessoas.length ? <><p className="text-sm text-muted-foreground">Demais integrantes do grupo</p>
      <ul className="divide-y">{grupo.pessoas.map(m => <li key={m.id}>
        <Link to={'/pessoas/' + m.id} className="block py-3 font-medium text-purple hover:underline">{m.nome_completo}</Link>
      </li>)}</ul></> : <p>{grupo ? 'Apenas esta pessoa integra o grupo.' : 'Pessoa sem grupo familiar cadastrado.'}</p>}
  </section>
}

interface ConsultaPessoa { id: string; identidade: string }

function Membresia({ id, identidade }: ConsultaPessoa) {
  const q = useQuery({ queryKey: ['eventos-membresia', identidade, id, 'ficha'], queryFn: () => eventosMembresiaApi.getByPessoa(id) })
  if (q.isPending) return <Carregando />
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />
  const hoje = dataCivilLocal(new Date())
  const vigente = eventoMembresiaVigente(q.data, hoje)
  const conferir = atosQueExigemConferencia(q.data.filter(e => e.data_evento.slice(0, 10) <= hoje)).length > 0
  return <section className="surface space-y-4"><CabecalhoPainel icone={ICONES.historico} titulo="Histórico de membresia" />
    {vigente.situacao !== 'SEM_EVENTO' && <p className="rounded-lg bg-muted px-4 py-3 text-sm">
      {conferir || vigente.situacao === 'AMBIGUO' ? 'Situação de membresia a conferir' : 'Rol atual · ' + ROL_LABELS[vigente.evento.rol]}
    </p>}
    {!q.data.length ? <p>Nenhum evento de membresia registrado.</p> : <ol className="space-y-4">
      {[...q.data].reverse().map(e => <li key={e.id} className="space-y-1 border-l-2 border-purple/40 pl-4">
        <div className="flex flex-wrap items-center gap-2"><time className="text-sm text-muted-foreground">{dataCivil(e.data_evento)}</time>
          <strong>{TIPO_LABELS[e.tipo_evento]}</strong><Badge variant="outline">{ROL_LABELS[e.rol]}</Badge></div>
        <p>{MOTIVACAO_LABELS[e.motivacao_evento]}</p>
        {e.igreja_origem && <p>Origem: {e.igreja_origem}</p>}{e.igreja_destino && <p>Destino: {e.igreja_destino}</p>}
        {e.referencia_documental && <p className="break-words text-sm">Referência documental: {e.referencia_documental}</p>}
        {e.observacoes && <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{e.observacoes}</p>}
      </li>)}</ol>}
  </section>
}

function OrdenacoesMandatos({ id, identidade }: ConsultaPessoa) {
  const q = useQuery({
    queryKey: ['oficiais', identidade, 'ordenacoes-mandatos', id],
    queryFn: () => oficiaisApi.ordenacoesEMandatos(id),
    gcTime: 0,
  })
  if (q.isPending) return <Carregando />
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />

  const { ordenacoes, mandatos } = q.data
  return <div className="space-y-4">
    <section className="surface space-y-3">
      <CabecalhoPainel icone={ICONES.oficiais} titulo="Ordenações" />
      {ordenacoes.length ? <ul className="divide-y">
        {ordenacoes.map(o => <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
          <strong>{rotulosOficio[o.tipo]}</strong>
          <span className="text-sm text-muted-foreground">{o.data ? dataCivil(o.data) : 'Data não informada'}</span>
          {o.situacao_documental && <Badge variant="outline">
            {o.situacao_documental === 'PENDENTE' ? 'Documentação pendente' : 'Referência externa conferida'}
          </Badge>}
        </li>)}
      </ul> : <p className="text-sm text-muted-foreground">Nenhuma ordenação registrada.</p>}
    </section>
    <section className="surface space-y-3">
      <CabecalhoPainel icone={ICONES.mandatos} titulo="Mandatos" />
      {mandatos.length ? <ul className="divide-y">
        {mandatos.map(m => <li key={m.id} className="space-y-3 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <strong>{rotulosOficio[m.tipo]}</strong>
            {m.revisao_pendente && <Badge variant="warning">Revisão pendente</Badge>}
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div><dt className="text-muted-foreground">Eleição</dt><dd>{dataCivil(m.data_eleicao)}</dd></div>
            <div><dt className="text-muted-foreground">Posse</dt><dd>{dataCivil(m.data_posse)}</dd></div>
            <div><dt className="text-muted-foreground">Término previsto</dt><dd>{dataCivil(m.termino_previsto)}</dd></div>
            {m.termino_efetivo && <div><dt className="text-muted-foreground">Término efetivo</dt><dd>{dataCivil(m.termino_efetivo)}</dd></div>}
          </dl>
        </li>)}
      </ul> : <p className="text-sm text-muted-foreground">Nenhum mandato registrado.</p>}
    </section>
  </div>
}

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
function Contribuicoes({ id, identidade }: ConsultaPessoa) {
  const [pagina, mudar] = useState({ page: 1, per_page: 10 })
  const q = useQuery({ queryKey: ['lancamentos', identidade, 'contribuicoes', id, pagina], gcTime: 0,
    queryFn: () => lancamentosApi.list({ ...pagina, pessoa_id: id, tipo: TipoTransacao.RECEITA }) })
  if (q.isPending) return <Carregando />
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />
  if (pagina.page > Math.max(1, q.data.meta.total_pages)) mudar({ ...pagina, page: Math.max(1, q.data.meta.total_pages) })
  return <section className="min-w-0 space-y-4"><CabecalhoPainel icone={ICONES.receitas} titulo="Contribuições" />
    {q.data.data.length ? <DataTable data={q.data.data} keyExtractor={l => l.id}
      columns={[{ key: 'data', header: 'Data', render: l => dataCivil(l.data_transacao) },
        { key: 'tipo', header: 'Tipo', render: l => l.receitas?.nome ?? 'Sem classificação' },
        { key: 'valor', header: 'Valor', render: l => <span className="whitespace-nowrap font-mono">{moeda.format(Number(l.valor))}</span> }]}
      serverPagination={{ meta: q.data.meta, onChange: (page, per_page) => mudar({ page, per_page }) }} /> :
      <p className="surface">Nenhuma contribuição registrada para esta pessoa.</p>}
  </section>
}

function participacoes(item: ItemAtuacao) {
  const nomes: Record<string, string> = { SECRETARIO: 'Secretário', PRESIDENTE: 'Presidente' }
  const papeis = (item.papeis_arrolado ?? []).map(p => nomes[p] ?? (p.charAt(0) + p.slice(1).toLowerCase()).replace(/_/g, ' '))
  const indicadores = [item.arrolado && 'Arrolado', item.presenca && 'Presença na reunião', item.autoria && (item.coautoria ? 'Coproponente' : 'Proponente'),
    item.dissidencia && 'Dissidência', item.assinatura && 'Assinatura'].filter((v): v is string => !!v)
  return [...new Set([...indicadores, ...papeis])]
}

function Registros({ id, identidade }: ConsultaPessoa) {
  const [pagina, mudar] = useState(0)
  const q = useQuery({ queryKey: ['secretaria', identidade, 'registros-pessoa', id, pagina], gcTime: 0,
    queryFn: () => secretariaApi.atuacao({ tipo: 'registros', pessoa: id, arrolamento: 'incluir', versao: 'atual' }, pagina) })
  if (q.isPending) return <Carregando />
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />
  const { itens, totais, tamanho } = q.data
  return <section className="surface space-y-4"><CabecalhoPainel icone={ICONES.documentos} titulo="Registros oficiais" />
    {itens.length ? <ul className="divide-y">{itens.map(r => <li key={r.versao_id} className="space-y-2 py-4">
      <p className="text-sm text-muted-foreground">{[dataCivil(r.data), r.contexto, r.numero].filter(Boolean).join(' · ')}</p>
      <Link state={{ origemConsulta: true }} to={`/acervo/${r.contexto_id}/documentos/${r.documento_id}?versao=${r.versao_id}`}
        className="font-semibold text-purple hover:underline">{r.assunto || 'Ver documento'}</Link>
      <p className="text-xs text-muted-foreground">Versão {r.versao}</p>
      <div className="flex flex-wrap gap-2">{participacoes(r).map(p => <Badge key={p} variant="secondary">{p}</Badge>)}</div>
    </li>)}</ul> : <p>Nenhum registro oficial disponível para esta pessoa.</p>}
    {totais.total > tamanho && <nav aria-label="Páginas de registros oficiais" className="flex flex-wrap items-center justify-end gap-3">
      <Button size="sm" variant="outline" disabled={!pagina} onClick={() => mudar(pagina - 1)}>Anterior</Button>
      <span>{pagina + 1} / {Math.ceil(totais.total / tamanho)}</span>
      <Button size="sm" variant="outline" disabled={(pagina + 1) * tamanho >= totais.total} onClick={() => mudar(pagina + 1)}>Próxima</Button>
    </nav>}
  </section>
}

function Carregando() { return <p role="status" className="surface">Carregando informações…</p> }

export function FichaPessoaPage() {
  const { pessoaId = '' } = useParams()
  const identidade = useAuthStore(s => `${s.user?.igreja_id}:${s.user?.sub}`)
  const [busca, definirBusca] = useSearchParams()
  const familia = usePermissions('grupos-familiares').canView
  const membresia = usePermissions('eventos-membresia').canView
  const oficiais = usePermissions('oficiais').canView
  const governanca = useRecurso('governanca')
  const financeiro = usePermissions('lancamentos').canView
  const secretaria = usePermissions('secretaria').canView
  const acervo = useRecurso('secretaria')
  const q = useQuery({ queryKey: ['pessoas', identidade, 'ficha', pessoaId], queryFn: () => pessoasApi.ficha(pessoaId) })
  const voltar = <Link to="/pessoas" className="inline-flex items-center gap-2 text-sm font-medium text-purple hover:underline"><ICONES.voltar size={16} />Pessoas</Link>
  if (q.isPending) return <Carregando />
  if (q.isError) return <div className="workspace">{voltar}<ErrorState error={q.error} onRetry={q.refetch} /></div>
  const p = q.data
  const props = { id: p.id, identidade }
  const abas: Aba[] = [{ id: 'cadastro', nome: 'Cadastro', icone: ICONES.pessoas, conteudo: <Cadastro p={p} /> }]
  if (familia) abas.push({ id: 'familia', nome: 'Família', icone: ICONES.familias, conteudo: <Familia p={p} /> })
  if (membresia) abas.push({ id: 'membresia', nome: 'Membresia', icone: ICONES.rolMembros, conteudo: <Membresia {...props} /> })
  if (governanca && oficiais) abas.push({ id: 'ordenacoes-mandatos', nome: 'Ordenações e mandatos', icone: ICONES.mandatos, conteudo: <OrdenacoesMandatos {...props} /> })
  if (financeiro) abas.push({ id: 'contribuicoes', nome: 'Contribuições', icone: ICONES.receitas, conteudo: <Contribuicoes {...props} /> })
  if (acervo && secretaria) abas.push({ id: 'registros', nome: 'Registros oficiais', icone: ICONES.documentos, conteudo: <Registros {...props} /> })
  return <div className="workspace min-w-0 [overflow-wrap:anywhere]">{voltar}
    <CabecalhoArea area="pessoas" title={p.nome_completo} description="Ficha da pessoa">
      {p.url_foto?.startsWith('/uploads/fotos-pessoas/') && <img className="size-16 rounded-xl object-cover"
        src={(import.meta.env.VITE_API_URL || 'http://localhost:3000') + p.url_foto} alt="" onError={e => { e.currentTarget.hidden = true }} />}
    </CabecalhoArea>
    <Abas key={p.id} titulo="Ficha da pessoa" abas={abas} ativa={abas.find(a => a.id === busca.get('aba'))?.id ?? 'cadastro'}
      selecionar={aba => definirBusca(aba === 'cadastro' ? {} : { aba }, { replace: true })} />
  </div>
}
