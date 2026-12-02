import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { conjuntoPreenchido, conjuntosApi, paginaConjunto } from '../../api/cabecalhos-rodapes'
import type { ConfiguracaoModelo } from '../../api/secretaria'
import { Button } from '../../components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '../../components/ui/dialog'
import { EditorPagina } from './editor/EditorPagina'
import { regioesPersonalizadas } from './editor/aplicacaoConjunto'

export function AplicarConjunto({ contexto, modelo, configuracao, assinatura, aplicar, fechar }: {
  contexto: string; modelo?: string; configuracao: ConfiguracaoModelo; assinatura: string
  aplicar: (config: ConfiguracaoModelo, urls: Map<string, string>) => void; fechar: () => void
}) {
  const [pagina, mudarPagina] = useState(0)
  const [versao, selecionar] = useState('')
  const [confirmar, pedirConfirmacao] = useState(false)
  const [ocupado, aguardar] = useState(false)
  const [erro, informar] = useState('')
  const atual = useRef(assinatura)
  atual.current = assinatura
  const vivo = useRef(true)
  useEffect(() => { vivo.current = true; return () => { vivo.current = false } }, [])
  const lista = useQuery({ queryKey: ['secretaria', 'conjuntos-uso', contexto, pagina], queryFn: () => conjuntosApi.listarUso(contexto, pagina), gcTime: 0 })
  const detalhe = useQuery({ queryKey: ['secretaria', 'conjunto-uso', contexto, versao], queryFn: () => conjuntosApi.versao(versao, contexto), enabled: !!versao, gcTime: 0 })
  async function usar() {
    const inicio = atual.current
    const urls = new Map<string, string>()
    aguardar(true); informar('')
    try {
      const resultado = await conjuntosApi.preparar(versao, { contexto_id: contexto, modelo_id: modelo, configuracao })
      for (const id of resultado.arquivos) {
        if (!vivo.current || atual.current !== inicio) throw new Error('O modelo foi alterado durante o carregamento. Escolha novamente o conjunto.')
        const resposta = await fetch(conjuntosApi.imagem(versao, id, contexto), { credentials: 'include' })
        if (!resposta.ok) throw new Error('Não foi possível carregar uma imagem. Nenhuma região foi substituída.')
        const url = URL.createObjectURL(await resposta.blob())
        urls.set(id, url)
        const imagem = new Image(); imagem.src = url; await imagem.decode()
      }
      if (!vivo.current || atual.current !== inicio) throw new Error('O modelo foi alterado durante o carregamento. Escolha novamente o conjunto.')
      aplicar(resultado.configuracao, urls)
      fechar()
    } catch (e) {
      urls.forEach(url => URL.revokeObjectURL(url))
      if (vivo.current) informar(e instanceof Error ? e.message : 'Falha ao aplicar o conjunto.')
    } finally { if (vivo.current) { aguardar(false); pedirConfirmacao(false) } }
  }
  return <Dialog open onOpenChange={aberto => { if (!aberto) { vivo.current = false; fechar() } }}><DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto" aria-describedby={undefined}>
    <DialogTitle>Escolher cabeçalho e rodapé</DialogTitle>
    <p className="text-sm">O conteúdo e as dimensões das duas regiões serão copiados. Depois, você poderá personalizar esta cópia.</p>
    {detalhe.data?.conteudo.margem_inferior_cm != null && <p className="text-sm">O conjunto define a margem inferior em {detalhe.data.conteudo.margem_inferior_cm.toLocaleString('pt-BR')} cm.</p>}
    {lista.isPending && <p role="status">Carregando modelos…</p>}
    {lista.isError && <p role="alert">Não foi possível carregar os modelos. <Button variant="outline" onClick={() => void lista.refetch()}>Tentar novamente</Button></p>}
    {lista.data && <><label className="grid gap-1">Modelo publicado<select className="rounded border bg-background p-2" value={versao} disabled={ocupado} onChange={e => { selecionar(e.target.value); pedirConfirmacao(false); informar('') }}>
      <option value="">Escolha um modelo</option>{lista.data.itens.map(item => item.ultima_versao && <option key={item.id} value={item.ultima_versao.id}>{item.ultima_versao.nome} · versão {item.ultima_versao.numero}</option>)}
    </select></label>
    {!lista.data.itens.length && <p>Nenhum modelo publicado disponível neste contexto.</p>}
    {(pagina > 0 || lista.data.tem_proxima) && <div className="flex gap-2"><Button disabled={ocupado || pagina === 0} variant="outline" onClick={() => { mudarPagina(p => p - 1); selecionar('') }}>Anteriores</Button><Button disabled={ocupado || !lista.data.tem_proxima} variant="outline" onClick={() => { mudarPagina(p => p + 1); selecionar('') }}>Próximos</Button></div>}</>}
    {detalhe.isFetching && versao && <p role="status">Carregando prévia…</p>}
    {detalhe.isError && <p role="alert">Não foi possível consultar esta versão.</p>}
    {detalhe.data && !detalhe.isError && <div className="max-h-[50vh] overflow-auto rounded border" aria-label="Prévia do conjunto"><EditorPagina corpoDemonstrativo valor={paginaConjunto(detalhe.data.conteudo)} definicoes={detalhe.data.definicoes} imagemUrl={id => conjuntosApi.imagem(versao, id, contexto)}/></div>}
    {confirmar && detalhe.data && <p role="alert">Substituir o cabeçalho e o rodapé atuais, incluindo suas dimensões?
      {!conjuntoPreenchido({ ...paginaConjunto(detalhe.data.conteudo), rodape: [] }) && ' O cabeçalho atual ficará vazio.'}
      {!conjuntoPreenchido({ ...paginaConjunto(detalhe.data.conteudo), cabecalho: [] }) && ' O rodapé atual ficará vazio.'}
    </p>}
    {erro && <p role="alert" className="text-destructive">{erro}</p>}
    <div className="flex gap-2"><Button disabled={ocupado || !detalhe.data || detalhe.isError || detalhe.isFetching} onClick={() => {
      if (!confirmar && configuracao.composicao_padrao && regioesPersonalizadas(configuracao.composicao_padrao)) pedirConfirmacao(true)
      else void usar()
    }}>{ocupado ? 'Validando e carregando…' : confirmar ? 'Substituir as duas regiões' : 'Usar este modelo'}</Button>
    <Button variant="outline" onClick={() => { vivo.current = false; fechar() }}>Cancelar</Button></div>
  </DialogContent></Dialog>
}
