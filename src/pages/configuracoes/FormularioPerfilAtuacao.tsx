import { SeletorDashboard } from './ModeloDashboard'
import type { ModeloDashboard } from '../../api/dashboard'
import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { autorizacaoApi, type AreaPermissaoPerfil, type PerfilAtuacaoEditavel, type RequisitoPerfil, type Servico } from '../../api/autorizacao'
import { ApiRequestError } from '../../api/client'
import { Abas } from '../../components/ui/abas'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { ICONES } from '../../lib/icones'
import { useAuthStore } from '../../stores/auth'

type OpcaoRequisito = { chave: string; nome: string; requisito: RequisitoPerfil }

function chaveRequisito(requisito: RequisitoPerfil) {
  return requisito.tipo === 'cargo' ? `cargo:${requisito.id}` : `oficio:${requisito.oficio}`
}

const areas: { id: AreaPermissaoPerfil; nome: string }[] = [
  { id: 'pessoas-membresia', nome: 'Pessoas e membresia' },
  { id: 'financeiro', nome: 'Financeiro' },
  { id: 'institucional', nome: 'Registros Institucionais' },
  { id: 'administracao', nome: 'Administração' },
]

export function FormularioPerfilAtuacao({ iniciais = [], perfil, salvo, cancelar }: {
  iniciais?: Servico[]; perfil?: PerfilAtuacaoEditavel; salvo?: (id: string) => void; cancelar?: () => void
}) {
  const [dashboard, definirDashboard] = useState<ModeloDashboard>(perfil?.dashboard ?? 'padrao')
  const [nome, nomear] = useState(perfil?.nome ?? '')
  const [escolha, escolher] = useState('')
  const [atribuicoes, definirAtribuicoes] = useState<OpcaoRequisito[]>(() => perfil?.edicao.requisitos.map(r => ({
    ...r, chave: chaveRequisito(r.requisito),
  })) ?? [])
  const seletor = useRef<HTMLSelectElement>(null)
  const [busca, buscar] = useState('')
  const [acoes, selecionar] = useState(() => perfil?.acoes.map(a => a.acao) ?? iniciais)
  const [area, selecionarArea] = useState<string>(areas[0].id)
  const ator = useAuthStore(s => s.user)
  const cache = useQueryClient()
  const opcoes = useQuery({ queryKey: ['autorizacao', ator?.igreja_id, ator?.sub, 'opcoes-perfis'], queryFn: autorizacaoApi.opcoesPerfisAtuacao })
  const salvar = useMutation({
    mutationFn: (selecionadas: Servico[]) => {
      const requisitos = atribuicoes.map(a => a.requisito)
      return perfil ? autorizacaoApi.editarPerfilAtuacao(perfil.id, {
        nome, requisitos, acoes: selecionadas, dashboard, revisao: perfil.edicao.revisao,
      }) : autorizacaoApi.salvarPerfilAtuacao(nome, requisitos, selecionadas, dashboard)
    },
    onError: async erro => {
      if (perfil && erro instanceof ApiRequestError && erro.statusCode === 409) {
        await cache.invalidateQueries({ queryKey: ['autorizacao', ator?.igreja_id, ator?.sub, 'perfis-atuacao'] })
      }
    },
    onSuccess: async modelo => {
      if (!salvo) {
        definirDashboard('padrao')
        nomear('')
        escolher('')
        definirAtribuicoes([])
        buscar('')
        selecionar([])
        selecionarArea(areas[0].id)
      }
      const chaves = perfil ? ['autorizacao', 'dashboard', 'navegacao'] : ['autorizacao']
      await Promise.all(chaves.map(chave => cache.invalidateQueries({ queryKey: [chave] })))
      salvo?.(modelo.id)
    },
  })
  if (opcoes.isPending || opcoes.isError) return <div className="space-y-4">
    {opcoes.isPending ? <p role="status">Carregando cargos e permissões…</p> :
      <p role="alert">Não foi possível carregar cargos e permissões.</p>}
    {cancelar && <Button type="button" variant="outline" onClick={cancelar}>Cancelar</Button>}
  </div>
  const { cargos, oficios, catalogo } = opcoes.data
  const opcoesCargos: OpcaoRequisito[] = cargos.map(({ id, nome }) => ({ chave: 'cargo:' + id, nome, requisito: { tipo: 'cargo', id } }))
  const opcoesOficios: OpcaoRequisito[] = oficios.map(({ oficio, nome }) => ({ chave: 'oficio:' + oficio, nome, requisito: { tipo: 'oficio', oficio } }))
  const adicionados = new Set(atribuicoes.map(a => a.chave))
  const opcao = [...opcoesCargos, ...opcoesOficios].find(a => a.chave === escolha && !adicionados.has(a.chave))
  const marcadas = new Set(acoes)
  const selecionadas = catalogo.filter(s => marcadas.has(s.acao)).map(s => s.acao)
  const filtro = busca.trim().toLocaleLowerCase('pt-BR')
  const abas = areas.map(({ id, nome }) => {
    const permissoes = catalogo.filter(s => s.area === id)
    const codigos = new Set(permissoes.map(s => s.acao))
    const todasMarcadas = permissoes.length > 0 && permissoes.every(s => marcadas.has(s.acao))
    const parcialmenteMarcadas = !todasMarcadas && permissoes.some(s => marcadas.has(s.acao))
    const visiveis = permissoes.filter(s => s.rotulo.toLocaleLowerCase('pt-BR').includes(filtro))
    return {
      id, nome, conteudo: <div className="rounded-lg border text-sm">
        <label className="flex items-center gap-2 border-b bg-muted/40 px-3 py-2.5 font-medium">
          <input type="checkbox" className="accent-purple" checked={todasMarcadas} disabled={!permissoes.length}
            ref={input => { if (input) input.indeterminate = parcialmenteMarcadas }}
            onChange={e => {
              const marcar = e.target.checked
              selecionar(atuais => marcar ? [...new Set([...atuais, ...codigos])] : atuais.filter(acao => !codigos.has(acao)))
            }}/>
          Marcar todas as permissões da área
        </label>
        <div className="grid gap-2 p-3 sm:grid-cols-2" role="group" aria-label={nome}>
          {visiveis.map(s => <label key={s.acao} className="flex items-start gap-2">
            <input className="mt-1 accent-purple" type="checkbox" checked={marcadas.has(s.acao)} onChange={e => {
              const marcar = e.target.checked
              selecionar(atuais => marcar ? [...atuais, s.acao] : atuais.filter(acao => acao !== s.acao))
            }}/>{s.rotulo}
          </label>)}
          {!visiveis.length && <p className="text-muted-foreground">Nenhuma permissão encontrada nesta área.</p>}
        </div>
      </div>,
    }
  })
  const mudou = !perfil || nome !== perfil.nome || dashboard !== perfil.dashboard ||
    selecionadas.length !== perfil.acoes.length || perfil.acoes.some(a => !marcadas.has(a.acao)) ||
    atribuicoes.length !== perfil.edicao.requisitos.length ||
    perfil.edicao.requisitos.some((r, indice) => chaveRequisito(r.requisito) !== atribuicoes[indice]?.chave)
  const pronto = mudou && nome.trim() && atribuicoes.length > 0 && selecionadas.length > 0 && !salvar.isPending

  return <form onSubmit={e => {
    e.preventDefault()
    if (!pronto) return
    salvar.mutate(selecionadas)
  }}>
    <fieldset disabled={salvar.isPending} className="min-w-0 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block min-w-0 space-y-1 text-sm font-medium">
          <span>Nome do perfil</span>
          <Input value={nome} maxLength={100} placeholder="Ex.: Perfil Secretário" onChange={e => nomear(e.target.value)}/>
        </label>
        <div className="flex min-w-0 items-end gap-2">
          <label className="block min-w-0 flex-1 space-y-1 text-sm font-medium">
            <span>Mandato ou cargo exigido</span>
            <select ref={seletor} className="h-10 w-full rounded-md border border-input bg-card px-3" value={escolha} onChange={e => escolher(e.target.value)}>
              <option value="">Selecione o requisito</option>
              <optgroup label="Cargos do Conselho e da Junta">
                {opcoesCargos.map(o => <option key={o.chave} value={o.chave} disabled={adicionados.has(o.chave)}>{o.nome}</option>)}
              </optgroup>
              <optgroup label="Mandatos e vínculo pastoral">
                {opcoesOficios.map(o => <option key={o.chave} value={o.chave} disabled={adicionados.has(o.chave)}>{o.nome}</option>)}
              </optgroup>
            </select>
          </label>
          <Button type="button" variant="outline" disabled={!opcao} onClick={() => {
            if (!opcao) return
            definirAtribuicoes([...atribuicoes, opcao])
            escolher('')
            seletor.current?.focus()
          }}>Adicionar</Button>
        </div>
      </div>
      <SeletorDashboard valor={dashboard} selecionar={definirDashboard}/>
      <div className="flex items-start gap-3 text-sm">
        <span className="shrink-0 font-medium">Atribuições:</span>
        <div className="min-w-0 flex-1" aria-live="polite">
          {atribuicoes.length ? <ul className="flex flex-wrap items-start gap-2">
            {atribuicoes.map(a => <li key={a.chave} className="max-w-full">
              <Badge variant="secondary" className="gap-1.5 py-1 pr-1.5">
                <span className="min-w-0 break-words">{a.nome}</span>
                <button type="button" className="inline-grid size-6 shrink-0 place-items-center rounded-full hover:bg-background/60 focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={'Remover ' + a.nome} onClick={() => {
                    definirAtribuicoes(atribuicoes.filter(r => r.chave !== a.chave))
                    seletor.current?.focus()
                  }}><ICONES.fechar size={14} aria-hidden="true"/></button>
              </Badge>
            </li>)}
          </ul> : <span className="text-muted-foreground">Nenhuma atribuição adicionada.</span>}
        </div>
      </div>
      <label className="block space-y-1 text-sm font-medium">
        <span>Buscar permissões</span><Input type="search" value={busca} onChange={e => buscar(e.target.value)}/>
      </label>
      <p className="text-sm text-muted-foreground" role="status">{selecionadas.length} {selecionadas.length === 1 ? 'permissão selecionada' : 'permissões selecionadas'}</p>
      <Abas variante="dados" titulo="Permissões do perfil" abas={abas} ativa={area} selecionar={selecionarArea}/>
      {perfil && <p className="text-sm text-muted-foreground">
        Remover uma permissão retira o acesso concedido por este perfil. Remover um requisito revoga as concessões baseadas nele.
        Para aplicar permissões adicionadas a uma conta com concessão vigente, revogue a concessão e atribua o perfil novamente.
      </p>}
      {salvar.data && !salvo && <p className="text-sm" role="status">Perfil “{salvar.data.nome}” salvo.</p>}
      {salvar.isError && <p role="alert" className="text-sm text-destructive">
        {salvar.error instanceof ApiRequestError ? salvar.error.messages.join(' ') : 'Não foi possível salvar o perfil.'}
      </p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={!pronto}>{salvar.isPending ? 'Salvando…' : 'Salvar perfil'}</Button>
        {cancelar && <Button type="button" variant="outline" onClick={cancelar}>Cancelar</Button>}
      </div>
    </fieldset>
  </form>
}
