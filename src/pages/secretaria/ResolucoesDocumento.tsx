import { useRef, useState } from 'react'
import { InserirResolucao, type ItemPautaResolucao, type PessoaResolucao } from './editor/InserirResolucao'
import { Button } from '../../components/ui/button'
import { resultadosResolucao, rotulosApuracao, type ResolucaoDocumento, type ResolucaoInput } from '../../api/secretaria'

const apuracaoCampos = Object.keys(rotulosApuracao) as (keyof typeof rotulosApuracao)[]

export function prepararResolucoes(resolucoes: ResolucaoDocumento[] = []): ResolucaoInput[] {
  return resolucoes.map(r => ({
    id: r.id,
    ...(r.referencia_texto_id && { referencia_texto_id: r.referencia_texto_id }),
    item_pauta_id: r.item_pauta_id, ordem: r.ordem, assunto: r.assunto, resultado: r.resultado,
    texto_proposta: r.texto_proposta, texto_deliberado: r.texto_deliberado,
    eficaz: r.eficaz, data_efeito: r.data_efeito?.slice(0, 10) ?? null,
    votacao_secreta: r.votacao_secreta, apuracao: r.apuracao,
    proponentes_pessoas_ids: r.proponentes.map(p => p.arrolado.pessoa_id),
    dissidentes_pessoas_ids: r.dissidentes.map(p => p.arrolado.pessoa_id),
  }))
}

export function EditarResolucoes({ valor, pauta, pessoas, obrigatorio, permitido, alterar, inserirNoCorpo }: {
  inserirNoCorpo?: (r: ResolucaoInput) => void
  pauta?: ItemPautaResolucao[]; valor: ResolucaoInput[]; pessoas: PessoaResolucao[]; obrigatorio: boolean; permitido: boolean; alterar: (v: ResolucaoInput[]) => void
}) {
  const [edicao, abrir] = useState<{ atual?: ResolucaoInput; indice?: number } | null>(null)
  const origem = useRef<HTMLButtonElement | null>(null)
  function mover(indice: number, deslocamento: number) {
    const ordenadas = [...valor].sort((a,b) => a.ordem - b.ordem)
    const posicao = ordenadas.indexOf(valor[indice])
    const vizinha = posicao + deslocamento
    if (!ordenadas[vizinha]) return
    ;[ordenadas[posicao], ordenadas[vizinha]] = [ordenadas[vizinha], ordenadas[posicao]]
    alterar(ordenadas.map((item,n) => ({ ...item, ordem: n + 1 })))
  }
  return <fieldset className="space-y-3">
    <legend className="font-semibold">Resoluções</legend>
    {!permitido && <p role="alert">O modelo selecionado veda resoluções. Retire os itens ou selecione um modelo compatível.</p>}
    {obrigatorio && !valor.length && <p>Este modelo exige uma resolução para encaminhar.</p>}
    {valor.map((r, i) => <fieldset className="min-w-0 space-y-2 rounded border p-3" key={r.referencia_texto_id ?? i}>
        <legend>Resolução {r.ordem}</legend>
        <p className="break-words">{r.assunto} · {resultadosResolucao[r.resultado]}</p>
        <p className="whitespace-pre-wrap break-words">{r.texto_deliberado ?? r.texto_proposta}</p>
        <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={e => { origem.current = e.currentTarget; abrir({ atual: r, indice: i }) }}>Editar resolução</Button>
        <Button type="button" variant="outline" disabled={!valor.some(item => item.ordem < r.ordem)} onClick={() => mover(i,-1)}>Mover para cima</Button>
        <Button type="button" variant="outline" disabled={!valor.some(item => item.ordem > r.ordem)} onClick={() => mover(i,1)}>Mover para baixo</Button>
        <Button type="button" variant="outline" onClick={() => alterar(valor.filter((_, n) => n !== i))}>Retirar resolução</Button>
        </div>
      </fieldset>)}
    {permitido && <Button type="button" variant="outline" disabled={valor.length >= 100} onClick={e => { origem.current = e.currentTarget; abrir({}) }}>Adicionar resolução</Button>}
    {edicao && <InserirResolucao atual={edicao.atual} pauta={pauta} pessoas={pessoas}
      fechar={() => abrir(null)} restaurar={() => origem.current?.focus()}
      aplicar={r => {
        if (edicao.indice !== undefined) alterar(valor.map((registrada, i) => i === edicao.indice ? r : registrada))
        else if (inserirNoCorpo) inserirNoCorpo(r)
        else alterar([...valor, { ...r, ordem: Math.max(0, ...valor.map(item => item.ordem)) + 1 }])
        abrir(null)
      }}/>}
  </fieldset>
}

function nomes(vinculos: ResolucaoDocumento['proponentes']) {
  return vinculos.map(({ arrolado: { retrato } }) => {
    const cargos = retrato.cargos?.length ? retrato.cargos : retrato.cargo ? [retrato.cargo] : []
    return cargos.length ? `${retrato.nome} (${cargos.map(c => c.nome).join(', ')})` : retrato.nome
  }).sort((a, b) => a.localeCompare(b, 'pt-BR')).join('; ')
}

export function LerResolucoes({ resolucoes }: { resolucoes: ResolucaoDocumento[] }) {
  if (!resolucoes.length) return null
  return <section className="space-y-2">
    <h4 className="font-semibold">Resoluções</h4>
    {resolucoes.map(r => <article key={r.id} id={'deliberacao-' + r.id} tabIndex={-1} className="space-y-1 rounded border p-3">
      <h5 className="font-medium">{r.ordem}. {r.assunto} · {resultadosResolucao[r.resultado]}</h5>
      {r.texto_proposta && <p className="whitespace-pre-wrap"><strong>Texto proposto</strong> {r.texto_proposta}</p>}
      {r.texto_deliberado && <p className="whitespace-pre-wrap"><strong>Texto deliberado</strong> {r.texto_deliberado}</p>}
      <p>{r.eficaz ? `Eficácia registrada${r.data_efeito ? ' · ' + r.data_efeito.slice(0, 10).split('-').reverse().join('/') : ''}` : 'Sem efeito registrado'}</p>
      <p>{r.proponentes.length ? <><strong>Proponentes</strong> {nomes(r.proponentes)}</> : 'Sem proponente informado'}</p>
      {r.dissidentes.length > 0 && <p><strong>Dissidentes registrados</strong> {nomes(r.dissidentes)}</p>}
      {r.votacao_secreta && <p>Votação secreta</p>}
      {r.apuracao && <p>{apuracaoCampos.filter(k => r.apuracao?.[k] !== undefined).map(k => `${rotulosApuracao[k]} ${r.apuracao?.[k]}`).join(' · ')}</p>}
    </article>)}
  </section>
}
