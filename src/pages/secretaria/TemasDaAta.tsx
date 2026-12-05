import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { secretariaApi, type ResolucaoDocumento, type TemaDeliberacao } from '../../api/secretaria'
import { Button } from '../../components/ui/button'
import { Campo, Area, Escolha, ErroAoSalvar, Salvar, useComando } from './formulario'

type Props = { identidade: string; documento: string; versao: string; resolucoes: ResolucaoDocumento[] }

export function TemasDaAta(props: Props) {
  const [aberto, abrir] = useState(false)
  return <section className="surface space-y-3">
    <Button variant="outline" aria-expanded={aberto} onClick={() => abrir(!aberto)}>Temas das deliberações</Button>
    {aberto && <Classificacoes {...props} />}
  </section>
}

function Classificacoes({ identidade, documento, versao, resolucoes }: Props) {
  const [decisao, selecionar] = useState(resolucoes[0].id)
  const [tema, escolher] = useState('')
  const [catalogoAberto, abrirCatalogo] = useState(false)
  const consulta = useQuery({ queryKey: ['secretaria', identidade, 'classificacoes', documento, versao],
    queryFn: () => secretariaApi.classificacoes(documento, versao), retry: false, gcTime: 0 })
  const alterar = useComando<{ decisao: string; tema: string; vinculado: boolean }>(
    ({ decisao, tema, ...dados }) => secretariaApi.classificar(documento, versao, decisao, tema, dados),
    () => escolher(''), versao)
  if (consulta.isError) return <p role="alert">{consulta.error.message} <Button variant="outline" onClick={() => void consulta.refetch()}>Tentar novamente</Button></p>
  if (!consulta.data) return <p role="status">Carregando temas…</p>
  const { vinculos, catalogo, editar } = consulta.data
  const classificados = vinculos.filter(v => v.resolucao_id === decisao)
  const disponiveis = catalogo.filter(t => !classificados.some(v => v.tema.id === t.id))
  return <div className="grid min-w-0 gap-3">
    <Escolha label="Deliberação para consultar temas" value={decisao} onChange={id => { selecionar(id); escolher('') }}>
      {resolucoes.map(r => <option key={r.id} value={r.id}>{r.ordem}. {r.assunto}</option>)}
    </Escolha>
    {classificados.length ? <ul className="space-y-2">{classificados.map(v => <li key={v.tema.id} className="flex flex-wrap items-center gap-x-3">
      <strong>{v.tema.nome}</strong><span className="text-sm text-muted-foreground">{v.responsavel.nome_usuario} · {new Date(v.atribuido_em).toLocaleDateString('pt-BR')}</span>
      {editar && <Button variant="ghost" disabled={alterar.isPending} aria-label={'Remover tema ' + v.tema.nome}
        onClick={() => alterar.mutate({ decisao, tema: v.tema.id, vinculado: false })}>Remover</Button>}
    </li>)}</ul> : <p className="text-sm">Esta deliberação ainda não recebeu temas.</p>}
    {editar && <>
      {disponiveis.length > 0 && <div className="flex flex-wrap items-end gap-2"><Escolha label="Tema para atribuir" value={tema} onChange={escolher}>
        <option value="">Selecione um tema</option>{disponiveis.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
      </Escolha><Button disabled={!tema || alterar.isPending} onClick={() => alterar.mutate({ decisao, tema, vinculado: true })}>Atribuir tema</Button></div>}
      {alterar.isError && <ErroAoSalvar erro={alterar.error} />}
      <div><Button variant="outline" aria-expanded={catalogoAberto} onClick={() => abrirCatalogo(!catalogoAberto)}>Gerenciar temas da igreja</Button></div>
      {catalogoAberto && <Catalogo temas={catalogo} />}
    </>}
  </div>
}

function Catalogo({ temas }: { temas: TemaDeliberacao[] }) {
  const [id, escolher] = useState('')
  const atual = temas.find(t => t.id === id)
  return <div className="space-y-3 rounded border p-3">
    <Escolha label="Cadastro de tema" value={id} onChange={escolher}>
      <option value="">Novo tema</option>{temas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
    </Escolha>
    <FormularioTema key={id + ':' + (atual?.revisao ?? 0)} atual={atual} salvo={escolher} />
  </div>
}

function FormularioTema({ atual, salvo }: { atual?: TemaDeliberacao; salvo: (id: string) => void }) {
  const [nome, definirNome] = useState(atual?.nome ?? '')
  const [sinonimos, definirSinonimos] = useState(atual?.sinonimos.join('\n') ?? '')
  const salvar = useComando<Omit<TemaDeliberacao, 'id'>>(v => secretariaApi.salvarTema(atual?.id ?? null, v),
    r => salvo(r.id), atual?.id ?? 'novo')
  return <form className="grid gap-3" onSubmit={e => { e.preventDefault(); salvar.mutate({ nome,
    sinonimos: sinonimos.split('\n').map(s => s.trim()).filter(Boolean), revisao: atual?.revisao ?? 0 }) }}>
    <Campo label="Nome do tema" value={nome} onChange={definirNome} />
    <Area label="Sinônimos (um por linha)" required={false} value={sinonimos} onChange={definirSinonimos} />
    <Salvar label="Salvar tema" pending={salvar.isPending} error={salvar.error} success={salvar.isSuccess} />
  </form>
}
