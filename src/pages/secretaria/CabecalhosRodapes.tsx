import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Archive, Eye, Pencil, Plus } from 'lucide-react'
import { conjuntosApi, type ResumoConjunto } from '../../api/cabecalhos-rodapes'
import type { ContextoSecretaria } from '../../api/secretaria'
import { useAuthStore } from '../../stores/auth'
import { Button } from '../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog'
import { TabelaSecretaria } from './TabelaSecretaria'
import { useComando } from './formulario'
import { useAbrirEditor } from './editor/navegacao'

export function CabecalhosRodapes({ contexto }: { contexto: ContextoSecretaria }) {
  const user = useAuthStore(s => s.user)
  const [pagina, setPagina] = useState(0), [arquivados, setArquivados] = useState(false)
  const [arquivar, confirmar] = useState<ResumoConjunto | null>(null)
  const abrir = useAbrirEditor(contexto.id)
  const lista = useQuery({ queryKey: ['secretaria', user?.igreja_id, user?.sub, contexto.id, 'cabecalhos-rodapes', pagina, arquivados],
    queryFn: () => conjuntosApi.listar(contexto.id, pagina, arquivados), gcTime: 0 })
  const iniciar = useComando<{ id: string; revisao: number }>(({ id, ...d }) => conjuntosApi.editar(id, d), r => abrir('cabecalhos-rodapes', r.id))
  const arquivo = useComando<{ id: string; revisao: number }>(({ id, ...d }) => conjuntosApi.arquivar(id, d), () => confirmar(null))
  const pendente = iniciar.isPending || arquivo.isPending
  return <section className="space-y-4" aria-label="Biblioteca de cabeçalhos e rodapés">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Cabeçalhos e rodapés</h2>
      <p className="text-sm text-muted-foreground">Crie a identidade visual em um único modelo. Você pode preencher apenas o cabeçalho ou o rodapé.</p></div>
      {contexto.editor_pagina !== false && !arquivados && <Button onClick={() => abrir('cabecalhos-rodapes')}><Plus/>Novo cabeçalho e rodapé</Button>}</div>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={arquivados} onChange={e => { setArquivados(e.target.checked); setPagina(0) }}/>Mostrar arquivados</label>
    {lista.isPending && <p role="status">Carregando cabeçalhos e rodapés…</p>}
    {lista.isError && <div role="alert"><p>Não foi possível carregar a biblioteca.</p><Button variant="outline" onClick={() => void lista.refetch()}>Tentar novamente</Button></div>}
    {iniciar.error && <p role="alert">{iniciar.error.message}</p>}
    {!lista.isError && lista.data?.itens.length === 0 && <div className="rounded-xl border border-dashed p-8 text-center"><p className="font-medium">{arquivados ? 'Nenhum modelo arquivado.' : 'Nenhum cabeçalho e rodapé cadastrado neste contexto.'}</p><p className="mt-2 text-sm text-muted-foreground">Textos, imagens, campos e medidas ficam reunidos no mesmo conjunto.</p></div>}
    {!lista.isError && !!lista.data?.itens.length && <TabelaSecretaria nome="Cabeçalhos e rodapés cadastrados" principais={['Modelo', 'Situação', 'Ações']} colunas={['Modelo', 'Situação', 'Última versão', 'Ações']}>
      {lista.data.itens.map(m => <tr key={m.id}><td><strong>{m.nome}</strong>{m.descricao && <p className="text-sm text-muted-foreground">{m.descricao}</p>}</td>
        <td>{{ EM_EDICAO: 'Em edição', PUBLICADO: 'Publicado', ARQUIVADO: 'Arquivado' }[m.estado]}</td><td>{m.ultima_versao ? 'v' + m.ultima_versao.numero : '—'}</td>
        <td><div className="flex flex-wrap gap-2">{m.ultima_versao && <Button size="sm" variant="outline" onClick={() => abrir('cabecalhos-rodapes', m.id, { versao: m.ultima_versao!.id })}><Eye/>Consultar</Button>}
          {!arquivados && <><Button size="sm" variant="outline" disabled={pendente} onClick={() => m.estado === 'EM_EDICAO' ? abrir('cabecalhos-rodapes', m.id) : iniciar.mutate({ id: m.id, revisao: m.revisao })}><Pencil/>{m.estado === 'EM_EDICAO' ? 'Continuar edição' : 'Editar'}</Button>
            <Button size="sm" variant="ghost" disabled={pendente} aria-label={'Arquivar ' + m.nome} onClick={() => { arquivo.reset(); confirmar(m) }}><Archive/></Button></>}
        </div></td></tr>)}
    </TabelaSecretaria>}
    {(pagina > 0 || lista.data?.tem_proxima) && <div className="flex items-center gap-3"><Button variant="outline" disabled={!pagina || lista.isFetching} onClick={() => setPagina(p => p - 1)}>Anterior</Button><span>Página {pagina + 1}</span><Button variant="outline" disabled={!lista.data?.tem_proxima || lista.isFetching} onClick={() => setPagina(p => p + 1)}>Próxima</Button></div>}
    {arquivar && <Dialog open onOpenChange={open => { if (!open && !arquivo.isPending) confirmar(null) }}><DialogContent>
      <DialogTitle>Arquivar {arquivar.nome}?</DialogTitle><DialogDescription>O conjunto deixará de estar disponível para novos usos. As versões publicadas serão preservadas.</DialogDescription>
      {arquivo.error && <p role="alert">{arquivo.error.message}</p>}
      <div className="flex justify-end gap-2"><Button variant="outline" disabled={arquivo.isPending} onClick={() => confirmar(null)}>Cancelar</Button><Button disabled={arquivo.isPending} onClick={() => arquivo.mutate({ id: arquivar.id, revisao: arquivar.revisao })}>Arquivar</Button></div>
    </DialogContent></Dialog>}
  </section>
}
