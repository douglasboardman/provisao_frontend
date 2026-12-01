import { useId, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { SeletorPessoa } from '../../components/shared/SeletorPessoa'
import { dataCivil } from '../../components/shared/Workspace'
import { ICONES } from '../../lib/icones'
import {
  secretariaApi, resultadosResolucao, rotulosAtuacao, estadosDocumento,
  type ContextoSecretaria, type FiltrosAtuacao, type ItemAtuacao,
} from '../../api/secretaria'
import { pessoasApi } from '../../api/pessoas'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Campo, Escolha } from './formulario'
import { colunaDetalhe, TabelaSecretaria } from './TabelaSecretaria'

const indicadores = Object.keys(rotulosAtuacao) as (keyof typeof rotulosAtuacao)[]
const inicial: FiltrosAtuacao = { tipo: 'resolucoes' }
const variantesResultado = {
  APROVADA: 'success', APROVADA_COM_ALTERACOES: 'success', REJEITADA: 'destructive', RETIRADA: 'outline', ADIADA: 'warning',
} as const

function filtrosAdicionais(filtros: FiltrosAtuacao) {
  return Object.entries(filtros).filter(([campo, valor]) => valor && campo !== 'pessoa' && !(campo === 'tipo' && valor === inicial.tipo)).length
}

export function ConsultaAtuacao({ contextos, identidade, abrir }: {
  contextos: ContextoSecretaria[]; identidade: string; abrir: (item: ItemAtuacao) => void
}) {
  const [campos, setCampos] = useState(inicial)
  const [filtros, setFiltros] = useState(inicial)
  const [pagina, setPagina] = useState(0)
  const [expandido, expandir] = useState(false)
  const painelFiltros = useId()
  const pessoas = useQuery({
    queryKey: ['secretaria', identidade, 'pessoas-opcoes'], queryFn: pessoasApi.list, gcTime: 0,
  })
  const relatorio = useQuery({
    queryKey: ['secretaria', identidade, 'atuacao', filtros, pagina],
    queryFn: () => secretariaApi.atuacao(filtros, pagina), gcTime: 0,
  })
  const exportacao = useMutation({
    mutationFn: secretariaApi.exportarAtuacao,
    onSuccess: csv => {
      const url = URL.createObjectURL(csv)
      const link = document.createElement('a')
      link.href = url
      link.download = 'atuacao-secretaria.csv'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    },
  })
  const alterar = <K extends keyof FiltrosAtuacao>(campo: K, valor: FiltrosAtuacao[K]) => {
    setCampos(anteriores => {
      const proximo = { ...anteriores }
      if (valor) proximo[campo] = valor
      else delete proximo[campo]
      if (campo === 'tipo' && valor === 'registros') delete proximo.resultado
      return proximo
    })
  }
  const dados = relatorio.data
  const adicionais = filtrosAdicionais(filtros)
  const podeLimpar = !!campos.pessoa || filtrosAdicionais(campos) > 0 || !!filtros.pessoa || adicionais > 0
  function limpar() {
    setCampos(inicial)
    setFiltros(inicial)
    setPagina(0)
    exportacao.reset()
  }

  return <section className="min-w-0 space-y-5" aria-label="Consulta de atuação">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-xl font-semibold">Consulta de atuação</h2>
        <p className="text-sm text-muted-foreground">Pesquise resoluções e registros documentais por pessoa.</p></div>
      <Button type="button" variant="outline" disabled={!dados?.totais.total || relatorio.isFetching || exportacao.isPending}
        onClick={() => exportacao.mutate(filtros)}><ICONES.exportar aria-hidden="true"/>{exportacao.isPending ? 'Exportando…' : 'Exportar CSV'}</Button>
    </header>

    <form className="surface flex flex-col gap-4" aria-label="Filtros da consulta de atuação" onSubmit={e => {
      e.preventDefault()
      const consultados = { ...campos }
      if (!consultados.assunto?.trim()) delete consultados.assunto
      else consultados.assunto = consultados.assunto.trim()
      if (consultados.tipo === 'registros') delete consultados.resultado
      setFiltros(consultados)
      setPagina(0)
      exportacao.reset()
    }}>
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid min-w-0 flex-[1_1_18rem] gap-1 text-sm font-medium"><span>Pessoa</span>
          <SeletorPessoa rotulo="Pessoa" placeholder="Busque uma pessoa pelo nome" required={false} value={campos.pessoa ?? ''}
            onChange={s => alterar('pessoa', s)} carregando={pessoas.isPending}
            opcoes={pessoas.data?.map(p => ({ id: p.id, nome: p.nome_completo }))}/></div>
        <Button type="submit" disabled={relatorio.isFetching}><ICONES.buscar aria-hidden="true"/>Pesquisar</Button>
        <Button type="button" variant="outline" aria-expanded={expandido} aria-controls={painelFiltros} onClick={() => expandir(!expandido)}>
          <ICONES.parametros aria-hidden="true"/>{expandido ? 'Ocultar filtros' : 'Filtros'}
          {!!adicionais && <span className="rounded-full bg-purple-muted/60 px-1.5 text-xs text-purple">{adicionais}</span>}
          {expandido ? <ChevronUp aria-hidden="true"/> : <ChevronDown aria-hidden="true"/>}
        </Button>
        {podeLimpar && <Button type="button" variant="ghost" onClick={limpar}>Limpar filtros</Button>}
      </div>
      <div id={painelFiltros} hidden={!expandido}>
        {expandido && <div className="grid gap-4 border-t pt-4 sm:grid-cols-2 xl:grid-cols-3">
          <Escolha label="Consultar" value={campos.tipo} onChange={s => alterar('tipo', s as FiltrosAtuacao['tipo'])}>
            <option value="resolucoes">Resoluções</option><option value="registros">Registros documentais</option>
          </Escolha>
          <Escolha label="Órgão ou Assembleia Geral" required={false} value={campos.contexto ?? ''} onChange={s => alterar('contexto', s)}>
            <option value="">Todos os contextos</option>
            {contextos.map(c => <option key={c.id} value={c.id}>{c.nome} ({c.sigla})</option>)}
          </Escolha>
          <Campo label={campos.tipo === 'resolucoes' ? 'Assunto da resolução' : 'Assunto do documento'} required={false}
            value={campos.assunto ?? ''} onChange={s => alterar('assunto', s)}/>
          <Campo label="Data inicial do documento" type="date" required={false} value={campos.de ?? ''} onChange={s => alterar('de', s)}/>
          <Campo label="Data final do documento" type="date" required={false} value={campos.ate ?? ''} onChange={s => alterar('ate', s)}/>
          {campos.tipo === 'resolucoes' && <Escolha label="Resultado da resolução" required={false} value={campos.resultado ?? ''}
            onChange={s => alterar('resultado', s as FiltrosAtuacao['resultado'])}>
            <option value="">Todos os resultados</option>
            {Object.entries(resultadosResolucao).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </Escolha>}
        </div>}
      </div>
      {!expandido && adicionais > 0 && <p className="text-xs text-muted-foreground">{adicionais} {adicionais === 1 ? 'filtro adicional aplicado' : 'filtros adicionais aplicados'}.</p>}
      {pessoas.isError && <p role="alert">Não foi possível carregar o filtro de pessoas.</p>}
    </form>
    {exportacao.isError && <p role="alert" className="text-sm text-destructive">{exportacao.error.message}</p>}
    {relatorio.isPending && <p role="status">Carregando resultados…</p>}
    {relatorio.isError && <div className="surface space-y-3" role="alert"><p>{relatorio.error.message}</p>
      <Button variant="outline" onClick={() => void relatorio.refetch()}>Tentar novamente</Button></div>}

    {dados && <div className="min-w-0 space-y-3" aria-busy={relatorio.isFetching}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-semibold">Resultados <Badge variant="secondary">{dados.totais.total.toLocaleString('pt-BR')}</Badge></h3>
        <span className="text-sm text-muted-foreground">{filtros.tipo === 'resolucoes' ? 'Resoluções' : 'Registros documentais'} · Versões atuais e históricas</span>
      </div>
      {filtros.pessoa && <dl className="flex flex-wrap gap-x-5 gap-y-2 rounded-xl border bg-card px-4 py-3 text-sm" aria-label="Totais da consulta">
        {indicadores.map(k => <div className="flex items-baseline gap-2" key={k}><dt className="text-muted-foreground">{rotulosAtuacao[k]}</dt><dd className="font-semibold">{dados.totais[k]}</dd></div>)}
      </dl>}
      {!dados.itens.length ? <div className="rounded-xl border border-dashed bg-card px-6 py-10 text-center">
        <p className="font-medium">Nenhum registro encontrado.</p><p className="mt-2 text-sm text-muted-foreground">Tente outra pessoa ou ajuste os filtros da consulta.</p>
      </div> : <TabelaSecretaria nome="Resultados da consulta de atuação" principais={['Assunto', 'Ações']}
        colunas={['Assunto', 'Documento', 'Data', 'Resultado', 'Pessoas e participação', 'Ações']}>
        {dados.itens.map(item => <tr key={`${item.versao_id}:${item.resolucao_id ?? 'registro'}`}>
          <td className="max-w-md align-top"><p className="font-semibold">{item.ordem ? `${item.ordem}. ` : ''}{item.assunto}</p>
            <p className="mt-1 text-xs text-muted-foreground md:hidden">{item.numero || 'Sem número'} · {item.contexto} · Versão {item.versao}{!item.versao_atual && ' (histórica)'}</p>
          </td>
          <td className={colunaDetalhe}><p className="font-medium">{item.numero || 'Sem número'}</p><p className="text-xs text-muted-foreground">{item.contexto}</p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"><span>Versão {item.versao}</span>{!item.versao_atual && <Badge variant="outline">Histórica</Badge>}</div>
            <p className="mt-1 text-xs text-muted-foreground">{estadosDocumento[item.estado]}</p>
          </td>
          <td className={colunaDetalhe + ' whitespace-nowrap'}>{dataCivil(item.data)}</td>
          <td className={colunaDetalhe}>{item.resultado ? <><Badge variant={variantesResultado[item.resultado]}>{resultadosResolucao[item.resultado]}</Badge>
            <p className="mt-1 text-xs text-muted-foreground">{item.eficaz ? 'Eficácia registrada' : 'Sem efeito registrado'}</p></> : <span className="text-muted-foreground">—</span>}</td>
          <td className={colunaDetalhe + ' max-w-sm'}><p className="text-xs">{item.proponentes ? <><span className="text-muted-foreground">Proponentes: </span>{item.proponentes}</> : item.resultado ? 'Sem proponente informado' : '—'}</p>
            {item.dissidentes && <p className="mt-1 text-xs"><span className="text-muted-foreground">Dissidentes: </span>{item.dissidentes}</p>}
            {indicadores.some(k => item[k]) && <ul className="mt-2 flex flex-wrap gap-1">
              {indicadores.filter(k => item[k]).map(k => <li key={k}><Badge variant="secondary">{rotulosAtuacao[k]}</Badge></li>)}
            </ul>}
          </td>
          <td><Button type="button" variant="outline" size="sm" onClick={() => abrir(item)}><ICONES.visualizar aria-hidden="true"/><span className="sr-only sm:not-sr-only">Abrir versão</span></Button></td>
        </tr>)}
      </TabelaSecretaria>}
      {!!dados.itens.length && <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-muted-foreground">Mostrando {pagina * dados.tamanho + 1}–{pagina * dados.tamanho + dados.itens.length} de {dados.totais.total.toLocaleString('pt-BR')} resultados</p>
        {dados.totais.total > dados.tamanho && <nav className="flex flex-wrap items-center gap-2" aria-label="Paginação dos resultados">
          <Button type="button" variant="outline" size="sm" disabled={!pagina} onClick={() => setPagina(pagina - 1)}>Anterior</Button>
          <span>Página {pagina + 1} de {Math.ceil(dados.totais.total / dados.tamanho)}</span>
          <Button type="button" variant="outline" size="sm" disabled={(pagina + 1) * dados.tamanho >= dados.totais.total} onClick={() => setPagina(pagina + 1)}>Próxima</Button>
        </nav>}
      </div>}
      <details className="text-xs text-muted-foreground"><summary className="w-fit cursor-pointer">Sobre os resultados</summary>
        <p className="mt-2">A consulta inclui versões congeladas. Presença refere-se à reunião da ata e assinatura à versão do documento. Os indicadores de participação se sobrepõem.</p>
      </details>
    </div>}
  </section>
}
