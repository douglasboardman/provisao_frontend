import { CabecalhoAta } from './CabecalhoAta'
import { useEffect, useRef } from 'react'
import { ComparecimentoRegistrado } from './ContagemQuorumAta'
import { ArtefatosDocumento } from './ArtefatosDocumento'
import { horarioHistorico } from './horarioHistorico'
import { PainelCamposDocumento } from './PainelCamposDocumento'
import { distinguirHomonimos, origensDoDocumento } from './procedenciaCampos'
import { Button } from '../../components/ui/button'
import { PautaReuniao } from './PautaReuniao'
import { useComando } from './formulario'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Dialog, DialogContent, DialogTitle } from '../../components/ui/dialog'
import { dataCivil } from '../../components/shared/Workspace'
import {
  secretariaApi,
  estadosDocumento,
  numeroDaVersao,
  resultadosResolucao,
  type ContextoSecretaria,
  type DocumentoDetalhe,
} from '../../api/secretaria'

export function FichaDocumento({
  id,
  identidade,
  fechar,
  origem, contexto, abrirPrevia,
}: {
  contexto: ContextoSecretaria
  abrirPrevia?: (versao: string) => void
  id: string
  identidade: string
  fechar: () => void
  origem: HTMLElement | null
}) {
  const q = useQuery({
    queryKey: ['secretaria', identidade, 'ficha', id],
    queryFn: () => secretariaApi.documento(id),
    gcTime: 0,
  })
  const versao = q.data?.versoes.find(v => v.numero === q.data?.versao_atual)
  return (
    <Dialog
      open
      onOpenChange={(aberto) => {
        if (!aberto) fechar()
      }}
    >
      <DialogContent
        className="max-w-2xl rounded-panel"
        aria-describedby={undefined}
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          origem?.focus()
        }}
      >
        <DialogTitle>Ficha do documento</DialogTitle>
        {q.isPending ? (
          <p role="status">Carregando ficha…</p>
        ) : q.isError || q.data?.contexto_id !== contexto.id ? (
          <p role="alert">Não foi possível abrir a ficha.</p>
        ) : (
          <>{versao?.congelado_em && <ArtefatosDocumento documento={q.data} contexto={contexto} identidade={identidade} versaoId={versao.id} />}
          <Metadados cabecalhoAta documento={q.data} identidade={identidade} contexto={contexto} />
          {versao && abrirPrevia && <Button variant="outline" onClick={() => abrirPrevia(versao.id)}>{versao.congelado_em ? 'Consultar versão' : 'Abrir prévia'}</Button>}</>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function Metadados({
  documento,
  identidade,
  versaoId,
  cabecalhoAta = false,
  contexto,
}: {
  documento: DocumentoDetalhe
  identidade: string
  contexto: ContextoSecretaria
  versaoId?: string
  cabecalhoAta?: boolean
}) {
  const v =
    documento.versoes.find((i) => i.id === versaoId) ??
    documento.versoes.find((i) => i.numero === documento.versao_atual)
  const historica = v?.fonte_congelada?.legado?.reuniao
  const congelada = v?.fonte_congelada?.reuniao
  const reuniao = useQuery({
    queryKey: ['secretaria', identidade, 'reuniao-ficha', v?.reuniao_id],
    queryFn: () => secretariaApi.reuniao(v!.reuniao_id!),
    enabled: !contexto.somente_atas && !v?.congelado_em && !v?.fonte_congelada && v?.numero === documento.versao_atual && !!v?.reuniao_id && !historica && !congelada,
    gcTime: 0,
  })
  if (!v) return <p>Nenhuma versão disponível.</p>
  const valores = v.conteudo.valores ?? {}
  const definicoes = v.modelo?.configuracao.definicoes ?? {}
  const descritores = v.descritores
  const origens = distinguirHomonimos(origensDoDocumento(descritores, v.conteudo.antecedente), definicoes)
  const campos = Object.entries(descritores).flatMap(([id, d]) => {
    const campo = definicoes[id]
    if (!campo || d.fonte === 'comparecimento' || d.redacao && !d.no_texto && !d.obrigatorio) return []
    return [{ id, campo, indicacao: origens[id], valor: valores[id], acao: d.acao, obrigatorio: d.obrigatorio, exigencia: d.exigencia }]
  })
  const efetivos = documento.tipo === 'ATA' ? v.conteudo.efetivos : undefined
  const encontro = historica ?? congelada?.dados ?? (!v.congelado_em ? reuniao.data?.dados : undefined)
  const fuso = v.fonte_congelada?.fuso_iana ?? v.evidencias?.fuso_iana ?? (v.congelado_em ? undefined : contexto.fuso_iana)
  const inicio = efetivos?.inicio ?? encontro?.inicio
  const fim = efetivos?.fim ?? encontro?.fim
  return (
    <div className="space-y-4 text-sm">
      {cabecalhoAta && documento.tipo === 'ATA' && <CabecalhoAta documento={documento} versao={v} contexto={contexto} />}
      <div>
        <span className="pill">{estadosDocumento[documento.estado]}</span>
        {(!cabecalhoAta || documento.tipo !== 'ATA') && <h3 className="mt-2 text-lg font-semibold">{v.assunto}</h3>}
        <p>
          {numeroDaVersao(documento, v)} · v{v.numero}
        </p>
      </div>
      <dl className="grid gap-3 rounded-panel bg-muted/50 p-4 sm:grid-cols-2">
        {Object.entries({
          ...(v.conteudo?.redator_ata?.nome && { 'Redator da ata': v.conteudo.redator_ata.nome }),
          'Data do documento': dataCivil(v.data_documento),
          ...(v.congelado_em && { 'Contexto na versão': v.fonte_congelada?.contexto?.nome }),
          ...(encontro?.data && { 'Data da reunião': dataCivil(encontro.data) }),
          ...(inicio && { 'Início efetivo': horarioHistorico(inicio, fuso) }),
          ...(fim && { 'Encerramento efetivo': horarioHistorico(fim, fuso) }),
          Local: efetivos?.local ?? encontro?.local,
          Acesso: documento.restrito ? 'Restrito' : 'Institucional',
        }).map(([k, val]) => (
          <div key={k}>
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd>{val || 'Não informado'}</dd>
          </div>
        ))}
      </dl>
      {documento.restrito && documento.tipo === 'ATA' && <p>{contexto.orgao?.tipo === 'JUNTA'
        ? 'Leitura reservada aos membros em exercício da Junta e do Conselho.'
        : contexto.orgao?.tipo === 'SOCIEDADE_INTERNA' || contexto.orgao?.tipo === 'UNIDADE_MINISTERIAL'
          ? 'Leitura reservada à diretoria em exercício deste órgão e aos membros em exercício do Conselho.'
          : 'Leitura reservada aos membros em exercício do Conselho.'}</p>}
      {contexto.pode_classificar_ata && documento.tipo === 'ATA' && <ClassificacaoAta documento={documento} />}
      {reuniao.isFetching && <p role="status">Carregando reunião…</p>}
      {reuniao.isError && <p role="alert">Dados da reunião indisponíveis.</p>}
      {v.modelo && (
        <p>
          {v.fonte_congelada?.titulo_modelo ?? 'Modelo'} · v{v.modelo.numero} · {v.modelo.finalidade}
        </p>
      )}
      {v.fonte_congelada?.registro_livro && (
        <p>
          Livro nº {v.fonte_congelada.registro_livro.numero_livro} ·{' '}
          {v.fonte_congelada.registro_livro.serie_livro} · ordem {v.fonte_congelada.registro_livro.ordem}{' '}
          · posições {v.fonte_congelada.registro_livro.posicao_inicio} a{' '}
          {v.fonte_congelada.registro_livro.posicao_fim}
        </p>
      )}
      <PainelCamposDocumento campos={campos} codigos={[...new Set([...Object.keys(v.conteudo.campos ?? {}),
        ...Object.keys(descritores).filter(id => descritores[id].fonte === 'codigo')])].map(codigo => ({
        codigo, tipo: v.modelo?.configuracao.tipos_campos?.[codigo], valor: v.conteudo.campos[codigo] ?? '',
        obrigatorio: !!descritores[codigo]?.obrigatorio, editavel: false, automatico: descritores[codigo]?.procedencia === 'sistema',
      }))}/>
      {documento.tipo === 'ATA' && <ComparecimentoRegistrado registro={v.conteudo.comparecimento} efetivos={efetivos}
        listas={v.modelo?.configuracao.listas_comparecentes}/>}
      <section>
        <h4 className="font-semibold">Pauta</h4>
        {v.congelado_em && !encontro ? <p>Pauta histórica indisponível.</p> :
          <PautaReuniao itens={historica ? undefined : (congelada ?? reuniao.data)?.itens_pauta} texto={encontro?.pauta} />}
      </section>
      <section>
        <h4 className="font-semibold">Decisões e deliberações</h4>
        {!v.resolucoes?.length && !v.deliberacoes.length && <p>Nenhuma decisão registrada.</p>}
        <ul>
          {v.resolucoes?.map((r) => (
            <li key={r.id}>
              {r.ordem}. {r.assunto} · {resultadosResolucao[r.resultado]}
            </li>
          ))}
          {v.deliberacoes.map((r, i) => (
            <li key={i}>
              {dataCivil(r.data)} · {r.resultado} · {r.autoridade} · {r.evidencia}
              {r.mesa && <span> · Mesa {r.mesa.ordem}: {r.mesa.presidente_nome} (presidente) e {r.mesa.secretario_nome} (secretário)</span>}
              {r.revisao_conteudo !== v.revisao_conteudo && ' · Refere-se a conteúdo anterior'}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h4 className="font-semibold">Pessoas arroladas</h4>
        {v.arrolados.length ? (
          <ul>
            {v.arrolados.map((p) => (
              <li key={p.pessoa_id}>
                {p.retrato.nome} · {p.papeis.join(', ')}
              </li>
            ))}
          </ul>
        ) : (
          <p>Nenhuma pessoa arrolada.</p>
        )}
      </section>
    </div>
  )
}

export function TeorDocumento({ texto, linha }: { texto?: string | null; linha?: number }) {
  const destaque = useRef<HTMLParagraphElement>(null)
  useEffect(() => { destaque.current?.focus() }, [texto, linha])
  if (!texto?.trim()) return null
  return (
    <div className="space-y-3 text-justify leading-[1.85]">
      {texto.split('\n').map((p, i) => p.trim() && (
          <p key={i} tabIndex={linha === i + 1 ? -1 : undefined}
            ref={linha === i + 1 ? destaque : undefined}
            className={linha === i + 1 ? 'rounded bg-yellow-100 px-1' : undefined}>{p}</p>
        ))}
    </div>
  )
}

function ClassificacaoAta({ documento }: { documento: DocumentoDetalhe }) {
  const cache = useQueryClient()
  const alterar = useComando<{ restrito: boolean; revisao: number }>((v) => secretariaApi.comando(documento.id, 'sigilo', v), () => {
    for (const chave of ['selecao-documental', 'referencias-ata', 'orgaos', 'oficiais'])
      void cache.invalidateQueries({ queryKey: [chave] })
  }, documento.id)
  return <div className="space-y-2">
    <Button type="button" variant="outline" size="sm" disabled={alterar.isPending}
      onClick={() => alterar.mutate({ restrito: !documento.restrito, revisao: documento.revisao })}>
      {documento.restrito ? 'Retirar restrição da ata' : 'Restringir ata'}
    </Button>
    {alterar.error && <p role="alert">{alterar.error.message}</p>}
    {alterar.isSuccess && <p role="status">Acesso à ata atualizado.</p>}
  </div>
}
