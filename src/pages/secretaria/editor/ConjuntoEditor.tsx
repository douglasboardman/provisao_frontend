import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { conjuntosApi, conjuntoPreenchido, conteudoConjunto, paginaConjunto, type Conjunto, type DadosConjunto } from '../../../api/cabecalhos-rodapes'
import { amostra } from '../../../api/campos'
import type { ContextoSecretaria } from '../../../api/secretaria'
import { useAuthStore } from '../../../stores/auth'
import { Perfil } from '../../../types/enums'
import { Button } from '../../../components/ui/button'
import { Campo, Area, Salvar, useComando } from '../formulario'
import { useBiblioteca } from '../BibliotecaCampos'
import { EditorPagina } from './EditorPagina'
import { EspacoEditor, type SessaoEditor } from './EspacoEditor'
import { caminhoEditor } from './navegacao'
import { useImagensPagina } from './useImagensPagina'

export function ConjuntoEditor({ contexto, contextos, id, identidade, sessao }: {
  contexto: ContextoSecretaria; contextos: ContextoSecretaria[]; id: string; identidade: string; sessao: SessaoEditor
}) {
  const novo = id === 'novo'
  const [busca, setBusca] = useSearchParams()
  const versaoId = busca.get('versao')
  const navegar = useNavigate(), local = useLocation()
  const gerencia = contexto.orgao?.ativo !== false && contexto.pode_gerir_modelos === true
  const permitido = gerencia || (!!versaoId && contexto.somente_consulta_documental === true)
  const detalhe = useQuery({ queryKey: ['secretaria', identidade, contexto.id, 'conjunto', id],
    queryFn: () => conjuntosApi.consultar(id, contexto.id), enabled: permitido && !novo, gcTime: 0 })
  const versao = useQuery({ queryKey: ['secretaria', identidade, contexto.id, 'conjunto-versao', versaoId],
    queryFn: () => conjuntosApi.versao(versaoId!, contexto.id), enabled: permitido && !!versaoId && !!detalhe.data?.versoes.some(v => v.id === versaoId), gcTime: 0 })
  const origemId = detalhe.data?.contexto_id ?? contexto.id
  const podeEditar = gerencia && contextos.some(c => c.id === origemId && c.orgao?.ativo !== false && c.pode_gerir_modelos === true)
  const abrirEdicao = () => navegar(caminhoEditor(origemId, 'cabecalhos-rodapes', id), { replace: true, state: local.state })
  const iniciar = useComando<{ revisao: number }>(d => conjuntosApi.editar(id, d), () => {
    abrirEdicao()
    if (origemId === contexto.id) void detalhe.refetch()
  })
  const aviso = (mensagem: string, tentar?: () => void) => <section className="surface space-y-3"><p role="status">{mensagem}</p>
    {tentar && <Button onClick={tentar}>Tentar novamente</Button>}<Button variant="outline" onClick={sessao.voltar}>Voltar ao Acervo Documental</Button></section>
  if (!permitido) return aviso('Você não tem permissão para gerir cabeçalhos e rodapés neste contexto.')
  if (novo && contexto.editor_pagina === false) return aviso('A criação com editor de página está pausada neste contexto.')
  if (!novo && !detalhe.data) return aviso(detalhe.isError ? 'Não foi possível carregar o conjunto.' : 'Carregando conjunto…', detalhe.isError ? () => void detalhe.refetch() : undefined)
  const conjunto = detalhe.data
  if (versaoId) {
    if (!conjunto?.versoes.some(v => v.id === versaoId)) return aviso('Versão indisponível neste conjunto.')
    if (!versao.data) return aviso(versao.isError ? 'Não foi possível carregar a versão.' : 'Carregando versão…', versao.isError ? () => void versao.refetch() : undefined)
    const v = versao.data
    const valores = Object.fromEntries(Object.entries(v.definicoes).map(([id, d]) => [id, amostra(d)]))
    return <EspacoEditor sessao={sessao} nome={v.nome} funcao="Consultando cabeçalho e rodapé" situacao={(conjunto.arquivado ? 'Arquivado · ' : '') + 'Versão ' + v.numero}
      painel={<div className="space-y-3"><p>{v.descricao}</p><p className="text-sm">Os valores dos campos são exemplos. O texto demonstrativo não faz parte do modelo.</p>
        <label className="grid gap-1">Versão publicada<select value={versaoId} onChange={e => setBusca({ versao: e.target.value }, { replace: true, state: local.state })}>{conjunto.versoes.map(v => <option key={v.id} value={v.id}>Versão {v.numero}</option>)}</select></label></div>}
      acoes={!conjunto.arquivado && podeEditar && <><Button disabled={iniciar.isPending} onClick={() => conjunto.rascunho ? abrirEdicao() : iniciar.mutate({ revisao: conjunto.revisao })}>Editar conjunto</Button>{iniciar.error && <p role="alert">{iniciar.error.message}</p>}</>}
      previa={<EditorPagina corpoDemonstrativo valor={paginaConjunto(v.conteudo)} definicoes={v.definicoes} valores={valores} imagemUrl={arquivo => conjuntosApi.imagem(v.id, arquivo, contexto.id)}/>}/>
  }
  if (conjunto && conjunto.contexto_id !== contexto.id) return aviso('Este conjunto é compartilhado. Consulte a versão publicada pela biblioteca.')
  if (conjunto?.arquivado) return aviso('Este conjunto está arquivado. Consulte uma de suas versões publicadas pela biblioteca.')
  if (conjunto && !conjunto.rascunho) return <section className="surface space-y-3"><h1>{conjunto.nome}</h1><p>Abra um rascunho para personalizar o conjunto. A versão publicada continuará disponível.</p><Button disabled={iniciar.isPending} onClick={() => iniciar.mutate({ revisao: conjunto.revisao })}>Iniciar edição</Button><Button variant="outline" onClick={sessao.voltar}>Voltar ao Acervo Documental</Button>{iniciar.error && <p role="alert">{iniciar.error.message}</p>}</section>
  return <ConjuntoForm key={id} contexto={contexto} contextos={contextos} conjunto={conjunto} sessao={sessao}/>
}

function ConjuntoForm({ contexto, contextos, conjunto, sessao }: { contexto: ContextoSecretaria; contextos: ContextoSecretaria[]; conjunto?: Conjunto; sessao: SessaoEditor }) {
  const montado = useRef(true)
  useEffect(() => { montado.current = true; return () => { montado.current = false } }, [])
  const admin = useAuthStore(s => s.user?.perfil === Perfil.ADMINISTRADOR)
  const [cadastro, setCadastro] = useState(conjunto ? { id: conjunto.id, revisao: conjunto.revisao } : undefined)
  const [nome, setNome] = useState(conjunto?.rascunho?.nome ?? '')
  const [descricao, setDescricao] = useState(conjunto?.rascunho?.descricao ?? '')
  const [pagina, setPagina] = useState(() => paginaConjunto(conjunto?.rascunho?.conteudo))
  const [salvo, setSalvo] = useState(() => JSON.stringify({ nome, descricao, conteudo: conteudoConjunto(pagina) }))
  const [compartilhados, setCompartilhados] = useState(conjunto?.contextos_compartilhados ?? [])
  const [selecao, setSelecao] = useState(compartilhados)
  const dados: DadosConjunto = { nome, descricao, conteudo: conteudoConjunto(pagina) }
  const alterado = JSON.stringify(dados) !== salvo
  const imagens = useImagensPagina(cadastro ? arquivo => conjuntosApi.imagem(cadastro.id, arquivo) : undefined)
  const b = useBiblioteca()
  const definicoes = useMemo(() => ({ ...conjunto?.rascunho?.definicoes, ...Object.fromEntries((b.data ?? []).map(c => [c.id, c])) }), [b.data, conjunto?.rascunho?.definicoes])
  const valores = useMemo(() => Object.fromEntries(Object.entries(definicoes).map(([id, d]) => [id, amostra(d)])), [definicoes])
  const navegar = useNavigate(), local = useLocation()
  const enviar = useComando<{ publicar: boolean; dados: DadosConjunto }>(v => cadastro
    ? conjuntosApi.salvar(cadastro.id, { ...v.dados, revisao: cadastro.revisao, idempotencia: v.idempotencia }, v.publicar)
    : conjuntosApi.criar({ ...v.dados, contexto_id: contexto.id, publicar: v.publicar, idempotencia: v.idempotencia }), r => {
    if (!montado.current) return
    setCadastro({ id: r.id, revisao: r.revisao! }); setSalvo(JSON.stringify(dados))
    sessao.gravou(() => {
      if (r.versao_id) navegar(caminhoEditor(contexto.id, 'cabecalhos-rodapes', r.id, { versao: r.versao_id }), { replace: true, state: local.state })
      else if (!cadastro) navegar(caminhoEditor(contexto.id, 'cabecalhos-rodapes', r.id), { replace: true, state: local.state })
    })
  }, cadastro?.id)
  const compartilhar = useComando<{ contextos_ids: string[] }>(d => conjuntosApi.compartilhar(cadastro!.id, { ...d, revisao: cadastro!.revisao }), r => {
    if (!montado.current) return
    setCadastro({ id: r.id, revisao: r.revisao! }); setCompartilhados(selecao); sessao.gravou(() => {})
  })
  const falhou = sessao.falhou
  useEffect(() => { if (enviar.isError) falhou() }, [enviar.isError, falhou])
  const pendente = enviar.isPending || compartilhar.isPending || imagens.enviando
  const alterouEscopo = JSON.stringify([...selecao].sort()) !== JSON.stringify([...compartilhados].sort())
  const preenchido = conjuntoPreenchido(pagina)
  return <form onSubmit={e => { e.preventDefault(); if (!pendente) { if (alterouEscopo) compartilhar.mutate({ contextos_ids: selecao }); else enviar.mutate({ publicar: false, dados }) } }}>
    <EspacoEditor sessao={sessao} nome={nome || 'Novo cabeçalho e rodapé'} funcao="Modelo de cabeçalho e rodapé" alterado={alterado || alterouEscopo}
      situacao={enviar.isSuccess || cadastro ? 'Rascunho salvo' : 'Novo conjunto'}
      editor={<div inert={pendente || alterouEscopo}><EditorPagina corpoDemonstrativo modelo valor={pagina} alterar={setPagina} definicoes={definicoes} imagemUrl={imagens.url} enviarImagem={imagens.enviar} mostrarEstadoLocal={false}/></div>}
      previa={<EditorPagina corpoDemonstrativo valor={pagina} definicoes={definicoes} valores={valores} imagemUrl={imagens.url}/>}
      painel={<fieldset disabled={pendente} className="space-y-4">
        <fieldset disabled={alterouEscopo} className="space-y-4"><Campo label="Nome do modelo" value={nome} onChange={setNome}/><Area label="Descrição" required={false} value={descricao} onChange={setDescricao}/></fieldset>
        <p className="rounded-lg bg-muted p-3 text-sm">Texto demonstrativo — não editável. As duas páginas permitem conferir a repetição do cabeçalho e do rodapé.</p>
        <p className="text-sm text-muted-foreground">Na prévia, os campos exibem valores de exemplo. O texto e os valores demonstrativos não são salvos.</p>
        {!preenchido && <p className="text-sm">Você pode salvar vazio. Para publicar, preencha pelo menos uma das regiões.</p>}
        {b.isError && <p role="alert">Não foi possível carregar a biblioteca de campos.</p>}
        {admin && cadastro && <details className="espaco-grupo"><summary>Compartilhar com outros contextos</summary>
          <p className="text-sm">Somente versões publicadas ficam disponíveis nos contextos selecionados.</p>
          {contextos.filter(c => c.id !== contexto.id && c.orgao?.ativo !== false).map(c => <label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={alterado} checked={selecao.includes(c.id)} onChange={e => setSelecao(atual => e.target.checked ? [...atual, c.id] : atual.filter(id => id !== c.id))}/>{c.nome}</label>)}
          {alterouEscopo && <p className="text-sm">Salve ou reverta a seleção de contextos para continuar editando o conteúdo.</p>}
          {alterado && <p className="text-sm">Salve o conteúdo antes de alterar o compartilhamento.</p>}
          <Button type="button" disabled={pendente || alterado || !alterouEscopo} onClick={() => compartilhar.mutate({ contextos_ids: selecao })}>Salvar compartilhamento</Button>
          {compartilhar.error && <p role="alert">{compartilhar.error.message}</p>}
        </details>}
      </fieldset>}
      acoes={<><Salvar pending={enviar.isPending || compartilhar.isPending} error={enviar.error ?? compartilhar.error} success={enviar.isSuccess && !alterado} label={alterouEscopo ? "Salvar compartilhamento" : "Salvar rascunho"} disabled={pendente}/>
        <Button type="button" disabled={pendente || !nome.trim() || !preenchido || alterouEscopo} onClick={() => enviar.mutate({ publicar: true, dados })}>Publicar</Button>
        <Button type="button" variant="outline" disabled={pendente} onClick={sessao.voltar}>Voltar</Button></>}/>
  </form>
}
