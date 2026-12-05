import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { resultadosResolucao, secretariaApi, type FiltrosDeliberacoes, type DeliberacaoEncontrada } from '../../api/secretaria'
import { CabecalhoArea, dataCivil } from '../../components/shared/Workspace'
import { SeletorPessoa } from '../../components/shared/SeletorPessoa'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { ICONES } from '../../lib/icones'
import { useAuthStore } from '../../stores/auth'
import { Campo, Escolha } from './formulario'

const vinculos = { arrolado: 'Arrolado na ata', proponente: 'Proponente da deliberação', dissidente: 'Dissidente registrado' }
const inicial = { contexto: 'conselho' }

function lerFiltros(params: URLSearchParams): FiltrosDeliberacoes {
  const opcoes = ['contexto', 'q', 'tema', 'pessoa', 'vinculo', 'de', 'ate', 'resultado']
  return { ...inicial, ...Object.fromEntries(opcoes.flatMap(k => params.get(k) ? [[k, params.get(k)!]] : [])) }
}

export default function ConsultaDeliberacoes() {
  const identidade = useAuthStore(s => s.user?.igreja_id + ':' + s.user?.sub)
  const [params] = useSearchParams()
  return <Pesquisa key={identidade + ':' + params.toString()} identidade={identidade} params={params} />
}

function Pesquisa({ identidade, params }: { identidade: string; params: URLSearchParams }) {
  const navegar = useNavigate()
  const local = useLocation()
  const [, definirParams] = useSearchParams()
  const filtros = lerFiltros(params)
  const pagina = Number(params.get('pagina') ?? 0)
  const paginaTextos = Number(params.get('pagina_textos') ?? 0)
  const [campos, editar] = useState(filtros)
  const [avancados, expandir] = useState(!!(filtros.tema || filtros.pessoa || filtros.de || filtros.ate || filtros.resultado))
  const [nome, buscarNome] = useState('')
  const [termoPessoa, consultarNome] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => consultarNome(nome.trim()), 220)
    return () => clearTimeout(timer)
  }, [nome])
  const contexto = campos.contexto ?? 'conselho'
  const contextos = useQuery({ queryKey: ['secretaria', identidade, 'contextos'], queryFn: secretariaApi.contextos, gcTime: 0 })
  const temas = useQuery({ queryKey: ['secretaria', identidade, 'temas-deliberacoes'], queryFn: secretariaApi.temasDeliberacoes, gcTime: 0 })
  const buscaPessoa = termoPessoa.length >= 2 ? { q: termoPessoa } : { id: campos.pessoa! }
  const pessoas = useQuery({
    queryKey: ['secretaria', identidade, 'deliberacoes-pessoas', contexto, buscaPessoa],
    queryFn: () => secretariaApi.pessoasDeliberacoes(contexto, buscaPessoa),
    enabled: termoPessoa.length >= 2 || !!campos.pessoa, gcTime: 0, retry: false,
  })
  const pessoaAplicada = useQuery({
    queryKey: ['secretaria', identidade, 'deliberacoes-pessoas', filtros.contexto, { id: filtros.pessoa }],
    queryFn: () => secretariaApi.pessoasDeliberacoes(filtros.contexto!, { id: filtros.pessoa! }),
    enabled: !!filtros.pessoa && !avancados, retry: false, gcTime: 0,
  })
  const resumoFiltros = [
    filtros.pessoa && (pessoaAplicada.data?.[0]?.nome ?? 'Pessoa selecionada') + ' · ' + vinculos[filtros.vinculo ?? 'arrolado'],
    filtros.tema && (temas.data?.find(t => t.id === filtros.tema)?.nome ?? 'Tema selecionado'),
    filtros.resultado && resultadosResolucao[filtros.resultado],
    filtros.de && 'A partir de ' + dataCivil(filtros.de),
    filtros.ate && 'Até ' + dataCivil(filtros.ate),
  ].filter(Boolean)
  const opcoesPessoa = (pessoas.isError ? [] : pessoas.data ?? []).map(p => {
    const nomes = [p.nome, ...p.nomes.filter(n => n !== p.nome)].join(' / ')
    const ata = p.numero ? 'Ata ' + p.numero : 'Ata sem número'
    const papeis = p.papeis.map(papel => papel === 'SECRETARIO' ? 'secretário' : papel.toLowerCase().replace(/_/g, ' ')).join(', ')
    return { id: p.id, nome: [nomes, p.contexto, ata, dataCivil(p.data), papeis].filter(Boolean).join(' · ') }
  })
  const resultados = useQuery({
    queryKey: ['secretaria', identidade, 'consulta-deliberacoes', filtros, pagina, paginaTextos],
    queryFn: () => secretariaApi.consultarDeliberacoes(filtros, pagina, paginaTextos), gcTime: 0, retry: false,
  })
  const dados = resultados.isError ? undefined : resultados.data
  useEffect(() => {
    if (dados && local.state?.retomar) document.getElementById('resultado-' + local.state.retomar)?.focus()
  }, [dados, local.state])
  const arrolado = !!filtros.pessoa && (filtros.vinculo ?? 'arrolado') === 'arrolado'
  const grupos = new Map<string, DeliberacaoEncontrada[]>()
  for (const item of dados?.itens ?? []) {
    const chave = arrolado ? item.versao_id : item.id
    const grupo = grupos.get(chave)
    if (grupo) grupo.push(item)
    else grupos.set(chave, [item])
  }
  function abrirFonte(contextoId: string, documento: string, versao: string, alvo: string, retorno: string) {
    navegar(local.pathname + local.search, { replace: true, state: { retomar: retorno } })
    navegar(`/acervo/${contextoId}/documentos/${documento}?versao=${versao}&${alvo}`, { state: { origemConsulta: true } })
  }
  function aplicar(valores: FiltrosDeliberacoes, proxima = 0, proximaTextos = 0) {
    const novos = new URLSearchParams()
    for (const [chave, valor] of Object.entries(valores)) if (valor?.trim()) novos.set(chave, valor.trim())
    if (proxima) novos.set('pagina', String(proxima))
    if (proximaTextos) novos.set('pagina_textos', String(proximaTextos))
    definirParams(novos)
  }
  const alterar = (chave: keyof FiltrosDeliberacoes, valor: string) => editar(c => ({ ...c, [chave]: valor }))
  return <div className="workspace">
    <CabecalhoArea area="deliberacoes" description="Pesquise as decisões registradas nas atas e confira o texto de origem." />
    <form className="surface space-y-4" onSubmit={e => { e.preventDefault(); aplicar(campos) }}>
      <div className="grid items-end gap-3 md:grid-cols-[minmax(12rem,2fr)_minmax(10rem,1fr)_auto]">
        <label className="grid gap-1 text-sm font-medium">Palavras-chave ou assunto
          <Input type="search" maxLength={255} value={campos.q ?? ''} onChange={e => alterar('q', e.target.value)} placeholder="Ex.: manutenção do templo" />
        </label>
        <Escolha label="Órgão" value={contexto} onChange={valor => { editar(c => ({ ...c, contexto: valor, pessoa: undefined, vinculo: undefined })); buscarNome('') }}>
          <option value="conselho">Conselho</option><option value="todos">Todos os órgãos autorizados</option>
          {contextos.data?.filter(c => c.orgao?.tipo !== 'CONSELHO').map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </Escolha>
        <Button type="submit"><ICONES.buscar />Pesquisar</Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" aria-expanded={avancados} aria-controls="filtros-deliberacoes" onClick={() => expandir(!avancados)}><ICONES.parametros />Temas, pessoas e filtros</Button>
        <Button type="button" variant="ghost" onClick={() => { editar(inicial); buscarNome(''); aplicar(inicial) }}>Limpar filtros</Button>
      </div>
      {!avancados && resumoFiltros.length > 0 && <p className="break-words text-sm"><strong>Filtros aplicados</strong> · {resumoFiltros.join(' · ')}</p>}
      <div id="filtros-deliberacoes" hidden={!avancados}>
        <div className="grid gap-4 border-t pt-4 sm:grid-cols-2 xl:grid-cols-3">
          <div className="grid gap-1 text-sm font-medium"><label htmlFor="pessoa-deliberacao">Pessoa</label>
            <SeletorPessoa id="pessoa-deliberacao" placeholder="Digite pelo menos duas letras" value={campos.pessoa ?? ''}
              opcoes={opcoesPessoa.map(p => opcoesPessoa.some(o => o.id !== p.id && o.nome === p.nome) ? { ...p, nome: p.nome + ' · ' + p.id.slice(0, 8) } : p)}
              onBusca={buscarNome} onChange={id => { editar(c => ({ ...c, pessoa: id, vinculo: id ? c.vinculo : undefined })); buscarNome('') }} carregando={pessoas.isFetching} />
          </div>
          <Escolha label="Vínculo da pessoa" disabled={!campos.pessoa} value={campos.vinculo ?? 'arrolado'} onChange={s => alterar('vinculo', s)}>
            {Object.entries(vinculos).map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
          </Escolha>
          <Escolha label="Tema" required={false} value={campos.tema ?? ''} onChange={s => alterar('tema', s)}>
            <option value="">Todos os temas</option>{temas.data?.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
          </Escolha>
          {temas.isError && <p role="alert">Falha ao carregar os temas. <button type="button" className="underline" onClick={() => void temas.refetch()}>Tentar novamente</button></p>}
          <Escolha label="Resultado" required={false} value={campos.resultado ?? ''} onChange={s => alterar('resultado', s)}>
            <option value="">Todos os resultados</option>{Object.entries(resultadosResolucao).map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
          </Escolha>
          <Campo label="Data inicial" type="date" required={false} value={campos.de ?? ''} onChange={s => alterar('de', s)} />
          <Campo label="Data final" type="date" required={false} value={campos.ate ?? ''} onChange={s => alterar('ate', s)} />
        </div>
        {pessoas.isError && <p role="alert">Falha ao buscar pessoas. <button type="button" className="underline" onClick={() => void pessoas.refetch()}>Tentar novamente</button></p>}
      </div>
    </form>
    {resultados.isPending && <p role="status">Pesquisando deliberações…</p>}
    {resultados.isError && <div className="surface space-y-2" role="alert"><p>{resultados.error.message}</p><Button variant="outline" onClick={() => void resultados.refetch()}>Tentar novamente</Button></div>}
    {dados && <section className="min-w-0 space-y-3" aria-label="Resultados">
      <p role="status" className="text-sm text-muted-foreground">{dados.total} {dados.total === 1 ? 'deliberação encontrada' : 'deliberações encontradas'} · Versões atuais de atas conferidas, aprovadas ou expedidas</p>
      {filtros.pessoa && <p className="text-sm">Vínculo pesquisado · {vinculos[filtros.vinculo ?? 'arrolado']}</p>}
      {!dados.itens.length && !dados.transcricoes.total && <p className="surface">Nenhuma deliberação nesta página. Ajuste os filtros ou consulte outro órgão.</p>}
      <details className="rounded-lg border bg-background px-3 py-2 text-sm">
        <summary className="cursor-pointer font-medium">Cobertura do acervo · {dados.atas} {dados.atas === 1 ? 'ata' : 'atas'} no período</summary>
        <ul className="mt-2 space-y-2">{dados.cobertura.map(c => <li key={c.contexto_id}><strong>{c.orgao}</strong>
          <p>Com deliberações individualizadas · {c.com_deliberacoes}</p>
          <p>Somente com transcrição pesquisável · {c.apenas_transcricao}</p>
          <p>A conferir para transcrição ou individualização · {c.a_conferir}</p>
        </li>)}</ul>
        {!dados.atas && <p>Nenhuma ata elegível para o órgão e o período selecionados.</p>}
      </details>
      {[...grupos.entries()].map(([id, itens]) => <div key={id} className="space-y-2">
        {arrolado && <h2 className="font-semibold">{itens[0].contexto} · Ata {itens[0].numero || 'sem número'} · Pessoa arrolada nesta ata</h2>}
        {itens.map(r => <article key={r.id} id={'resultado-' + r.id} tabIndex={-1} className="surface min-w-0 space-y-2 break-words">
        <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{r.assunto}</h2><Badge variant="outline">{resultadosResolucao[r.resultado]}</Badge></div>
        <p className="text-sm text-muted-foreground">{r.contexto} · Ata {r.numero || 'sem número'} · Deliberação {r.ordem} · {dataCivil(r.data)}{r.data_documental && ' (data documental)'}</p>
        <p className="whitespace-pre-wrap"><strong>{r.campo}</strong>{filtros.q && r.campo !== 'Tema' && ' · Menção no texto'} · {r.trecho}</p>
        {!!r.temas.length && <p className="text-sm">Temas · {r.temas.join(' · ')}</p>}
        <Button variant="outline" onClick={() => abrirFonte(r.contexto_id, r.documento_id, r.versao_id, 'deliberacao=' + r.id, r.id)}><ICONES.documento />Abrir na ata</Button>
      </article>)}
      </div>)}
      {(pagina > 0 || dados.total > dados.tamanho) && <nav aria-label="Paginação" className="flex flex-wrap items-center gap-3">
        <Button variant="outline" disabled={!pagina} onClick={() => aplicar(filtros, pagina - 1, paginaTextos)}>Anterior</Button>
        <span>Página {pagina + 1}</span><Button variant="outline" disabled={(pagina + 1) * dados.tamanho >= dados.total} onClick={() => aplicar(filtros, pagina + 1, paginaTextos)}>Próxima</Button>
      </nav>}
    </section>}
    {dados && (dados.transcricoes.total > 0 || paginaTextos > 0) && <section className="space-y-3" aria-label="Trechos de atas">
      <h2 className="text-lg font-semibold">Trechos de atas sem deliberação individualizada</h2>
      <p role="status" className="text-sm">{dados.transcricoes.total} {dados.transcricoes.total === 1 ? 'ata encontrada' : 'atas encontradas'}</p>
      {dados.transcricoes.itens.map(t => <article key={t.versao_id} tabIndex={-1} id={'resultado-' + t.versao_id} className="surface space-y-2 break-words">
        <h3 className="font-semibold">{t.assunto}</h3>
        <p className="text-sm text-muted-foreground">{t.contexto} · Ata {t.numero || 'sem número'} · {dataCivil(t.data)}{t.data_documental && ' (data documental)'}</p>
        <p>{filtros.q && <strong>Menção no texto · </strong>}{t.trecho}</p>
        <Button variant="outline" onClick={() => abrirFonte(t.contexto_id, t.documento_id, t.versao_id, 'linha=' + t.linha, t.versao_id)}><ICONES.documento />Abrir trecho na ata</Button>
      </article>)}
      {(paginaTextos > 0 || dados.transcricoes.total > dados.tamanho) && <nav aria-label="Paginação das transcrições" className="flex flex-wrap items-center gap-3">
        <Button variant="outline" disabled={!paginaTextos} onClick={() => aplicar(filtros, pagina, paginaTextos - 1)}>Anterior</Button>
        <span>Página {paginaTextos + 1}</span><Button variant="outline" disabled={(paginaTextos + 1) * dados.tamanho >= dados.transcricoes.total} onClick={() => aplicar(filtros, pagina, paginaTextos + 1)}>Próxima</Button>
      </nav>}
    </section>}
  </div>
}
