import { percentualMandato } from '../../lib/mandatos'
import { useState } from 'react'
import { EvolucaoFinanceira, type PeriodoFinanceiro } from './EvolucaoFinanceira'
import { EvolucaoMembresia, type PeriodicidadeMembresia } from './EvolucaoMembresia'
import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import type { Dashboard, MembresiaDashboard, OficialDashboard } from '../../api/dashboard'
import { rotulosModalidadeReuniao } from '../../api/secretaria'
import { MosaicoDashboard } from './MosaicoDashboard'
import { PainelDashboard } from './PainelDashboard'
import { PainelFluxoMensal } from './PaineisFinanceiros'
import { ICONES } from '../../lib/icones'
import { MOTIVACAO_LABELS, ROL_LABELS } from '../../lib/membresia-labels'
import { formatarDataCivil } from '../../lib/membresia-temporal'
import { MembresiaRol } from '../../types/enums'
import { CATEGORY_COLORS } from '../membresia/dados-rol'

const tipos = { DIACONO: 'Diácono', PRESBITERO_REGENTE: 'Presbítero regente', PRESBITERO_DOCENTE: 'Presbítero docente' }

function Composicao({ membresia }: { membresia: MembresiaDashboard }) {
  const total = Object.values(membresia.composicao).reduce((s, n) => s + n, 0)
  let soma = 0
  const faixas = Object.values(MembresiaRol).map(rol => {
    const inicio = soma
    soma += total ? membresia.composicao[rol] * 100 / total : 0
    return `${CATEGORY_COLORS[rol]} ${inicio}% ${soma}%`
  })
  return <PainelDashboard icone={ICONES.rolMembros} titulo="Composição do rol de membros">
    <div className="flex flex-wrap items-center justify-center gap-5">
      <div aria-hidden="true" className="grid size-32 shrink-0 place-items-center rounded-full bg-muted"
        style={total ? { backgroundImage: `conic-gradient(${faixas.join(',')})` } : undefined}>
        <div className="grid size-24 content-center rounded-full bg-card text-center">
          <strong className="font-heading text-2xl">{total}</strong><span className="text-xs text-muted-foreground">no rol</span>
        </div>
      </div>
      <dl className="min-w-40 flex-1 divide-y text-sm">
        {Object.values(MembresiaRol).map(rol => <div key={rol} className="flex items-center justify-between gap-2 py-2">
          <dt className="flex items-center gap-2"><span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: CATEGORY_COLORS[rol] }}/>{ROL_LABELS[rol]}</dt>
          <dd className="font-semibold tabular-nums">{membresia.composicao[rol]}</dd>
        </div>)}
      </dl>
    </div>
    {membresia.pendentes > 0 && <p className="text-xs text-muted-foreground">Cadastros aguardando conferência, fora da apuração: {membresia.pendentes}.</p>}
  </PainelDashboard>
}

const vazio = 'text-sm text-muted-foreground'
const linhaLink = 'group flex items-center justify-between gap-3 rounded-lg px-2 py-3 hover:bg-muted focus-visible:-outline-offset-2 focus-visible:outline-purple'

function LinhaMandato({ oficial, descricao, dia, revisaoPendente }: {
  oficial: Pick<OficialDashboard, 'nome' | 'vigente' | 'posse' | 'termino'>
  descricao: string
  dia: string
  revisaoPendente?: boolean
}) {
  const { nome, vigente, posse, termino } = oficial
  const percentual = vigente && posse && termino ? percentualMandato(posse, termino, dia) : null
  return <li className="space-y-2 py-3 text-sm">
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <div className="min-w-0">
        <span className="block break-words font-semibold">{nome}</span>
        <span className={vazio}>{descricao} · {vigente ? 'Mandato vigente' : 'Sem mandato vigente'}</span>
        {revisaoPendente && <p className="text-xs text-muted-foreground">Revisão institucional pendente</p>}
      </div>
      <span className="text-xs text-muted-foreground">
        {termino ? <>{vigente ? 'Término em ' : 'Último mandato encerrado em '}
          <time dateTime={termino.slice(0, 10)}>{formatarDataCivil(termino)}</time></> : vigente ? 'Sem término definido' : 'Sem mandato anterior'}
      </span>
    </div>
    {percentual !== null ? <div className="flex items-center gap-2">
      <progress aria-label={'Mandato de ' + nome} className="h-2 min-w-0 flex-1 accent-purple" max={100} value={percentual}/>
      <span className="text-xs tabular-nums">{percentual}%</span>
    </div> : !vigente && <div aria-hidden="true" className={'h-2 rounded-full ' + (termino ? 'bg-gray-400' : 'bg-gray-200')}/>}
  </li>
}

export function PaineisEclesiasticos({ dados }: { dados: Dashboard }) {
  const { membresia, orgaos, reunioes, oficiais, documentos, diaconia, fluxo, evolucao_financeira } = dados
  const [periodoFinanceiro, selecionarPeriodoFinanceiro] = useState<PeriodoFinanceiro>(6)
  const diaconal = dados.modelo === 'diaconal'
  const [periodicidade, selecionarPeriodo] = useState<PeriodicidadeMembresia>('semestral')
  const painelReunioes = reunioes && <PainelDashboard key="reunioes" icone={ICONES.reunioes} titulo="Últimas reuniões registradas">
    {reunioes.length ? <ul className="divide-y">{reunioes.map(r => <li key={r.id}>
      <Link className={linhaLink} to={`/orgaos?${new URLSearchParams({ orgao: r.orgao.id, secao: 'reunioes', reuniao: r.id })}`}>
        <div className="min-w-0"><span className="block break-words text-sm font-semibold">{r.orgao.nome}</span>
          <span className="text-xs text-muted-foreground">{rotulosModalidadeReuniao[r.modalidade as keyof typeof rotulosModalidadeReuniao] ?? r.modalidade} · {formatarDataCivil(r.data)}</span>
        </div><ChevronRight size={16} aria-hidden="true" className="shrink-0 text-purple"/>
      </Link></li>)}</ul> : <p className={vazio}>Nenhuma reunião disponível até esta data.</p>}
  </PainelDashboard>
  const painelDocumentos = documentos && <PainelDashboard key="documentos" icone={ICONES.documentos}
    titulo={diaconal ? 'Últimos documentos e atas expedidos' : 'Últimos documentos expedidos'}>
    {documentos.length ? <ul className="divide-y">{documentos.map(d => <li key={d.id}>
      <Link className={linhaLink} to={`/acervo/${encodeURIComponent(d.contexto_id)}/documentos/${encodeURIComponent(d.id)}`}>
        <div className="min-w-0">
          <span className="block break-words text-sm font-semibold">{d.assunto}</span>
          <span className="block break-words text-xs text-muted-foreground">
            {d.numero && <>{d.numero} · </>}{d.orgao} · {d.data_de_expedicao ? 'Expedido em ' : 'Documento de '}
            <time dateTime={d.data}>{formatarDataCivil(d.data)}</time>
          </span>
        </div><ChevronRight size={16} aria-hidden="true" className="shrink-0 text-purple"/>
      </Link>
    </li>)}</ul> : <div className="grid place-content-center justify-items-center gap-2 rounded-xl border border-dashed bg-muted/35 px-4 py-6 text-center">
      <ICONES.documentos aria-hidden="true" className="size-5 text-muted-foreground"/>
      <p className={vazio}>Nenhum documento expedido disponível.</p>
    </div>}
  </PainelDashboard>
  const composicao = membresia && <Composicao key="composicao" membresia={membresia}/>
  const admitidos = membresia && <PainelDashboard key="admitidos" icone={ICONES.pessoas} titulo="Últimos membros admitidos">
    {membresia.admissoes.length ? <ul className="divide-y">{membresia.admissoes.map(a => <li className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3 text-sm" key={a.id}>
      <div className="min-w-0"><span className="block break-words font-semibold">{a.nome}</span><span className={vazio}>{MOTIVACAO_LABELS[a.forma]}</span></div>
      <time dateTime={a.data.slice(0, 10)} className="text-xs tabular-nums text-muted-foreground">{formatarDataCivil(a.data)}</time>
    </li>)}</ul> : <p className={vazio}>Nenhuma admissão documentada no rol atual.</p>}
  </PainelDashboard>
  const painelOrgaos = orgaos && <PainelDashboard key="orgaos" icone={ICONES.orgaos} titulo="Órgãos da igreja">
    {orgaos.length ? <ul className="divide-y">{orgaos.map(o => <li key={o.id}><Link className={linhaLink} to={'/orgaos?orgao=' + o.id}>
      <div className="min-w-0">
        <span className="block break-words text-sm font-semibold">{o.nome}{o.sigla && <span className="ml-2 font-normal text-muted-foreground">{o.sigla}</span>}</span>
        <span className="block text-xs tabular-nums text-muted-foreground">
          {o.integrantes == null ? 'Contagem de integrantes indisponível' : `${o.integrantes} ${o.integrantes === 1 ? 'integrante' : 'integrantes'}`}
        </span>
      </div>
      <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-purple"/>
    </Link></li>)}</ul> : <p className={vazio}>Nenhum órgão ativo disponível.</p>}
  </PainelDashboard>
  const painelOficiais = oficiais && <PainelDashboard key="oficiais" icone={ICONES.oficiais} titulo="Oficiais da Igreja">
    {oficiais.length ? <ul className="divide-y">{oficiais.map(o => <LinhaMandato key={o.id} oficial={o} descricao={tipos[o.tipo]} dia={dados.dia}/>)}</ul>
      : <p className={vazio}>Nenhum oficial cadastrado nesta igreja.</p>}
  </PainelDashboard>

  if (dados.modelo === 'institucional') return <MosaicoDashboard pares={[
    [composicao, painelOficiais],
    [admitidos, painelOrgaos],
    [painelDocumentos, painelReunioes],
  ]}/>

  const painelFluxo = fluxo && <PainelFluxoMensal key="fluxo" fluxo={fluxo}/>
  const painelEvolucaoFinanceira = evolucao_financeira && <EvolucaoFinanceira key="evolucao-financeira" historico={evolucao_financeira}
    periodo={periodoFinanceiro} selecionarPeriodo={selecionarPeriodoFinanceiro}/>
  if (diaconal) {
    const painelDiaconia = diaconia && <PainelDashboard key="diaconia" icone={ICONES.diaconos} titulo="Composição da Diaconia">
      {diaconia.length ? <ul className="divide-y">{diaconia.map(m => <LinhaMandato key={m.id} oficial={{ ...m, vigente: true }}
        descricao={m.cargos.length ? m.cargos.join(', ') : 'Diácono'} dia={dados.dia} revisaoPendente={m.revisao_pendente}/>)}</ul>
        : <p className={vazio}>Nenhum diácono em exercício na data.</p>}
    </PainelDashboard>
    return <MosaicoDashboard pares={[
      [composicao, painelEvolucaoFinanceira],
      [admitidos, painelFluxo],
      [null, painelDiaconia],
      [painelDocumentos, null],
    ]}/>
  }

  const evolucao = !!membresia?.evolucao.length && <EvolucaoMembresia key="evolucao" membresia={membresia}
    periodicidade={periodicidade} selecionarPeriodo={selecionarPeriodo}/>
  return <MosaicoDashboard pares={[
    [composicao, painelEvolucaoFinanceira],
    [evolucao, painelFluxo],
    [admitidos, painelOficiais],
    [painelOrgaos, null],
  ]}/>
}
