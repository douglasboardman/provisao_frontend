import { useQuery } from '@tanstack/react-query'
import { secretariaApi, type DadosReuniao, type ReuniaoSecretaria, type ConfigModeloReuniao } from '../../api/secretaria'
import { Input } from '../../components/ui/input'
import { useAuthStore } from '../../stores/auth'

type Dados = Omit<DadosReuniao, 'pauta'>

export function useQuorumReuniao(reuniao: ReuniaoSecretaria | undefined, dados: Dados, automatico: boolean) {
  const usuario = useAuthStore(s => s.user)
  const { data, modelo_reuniao_id, convocacao, primeira_reuniao_id, formato, carater, horario_previsto, situacao, quorum_minimo } = dados
  const presentes = dados.participantes.filter(p => p.presente).map(p => p.pessoa_id)
  const realizada = !situacao || situacao === 'EM_ANDAMENTO' || situacao === 'ENCERRADA' || situacao === 'NAO_INSTALADA'
  const calcular = !!reuniao && realizada && automatico
  const entrada = { revisao: reuniao?.revisao ?? 0, data, modelo_reuniao_id, convocacao, primeira_reuniao_id,
    formato, carater, horario_previsto, situacao, quorum_minimo, presentes }
  const consulta = useQuery({
    queryKey: ['secretaria', usuario?.sub, usuario?.igreja_id, reuniao?.id, 'previa-quorum', entrada],
    queryFn: () => secretariaApi.previaQuorumReuniao(reuniao!.id, entrada),
    enabled: calcular && !!data, retry: false, gcTime: 0,
  })
  const previa = calcular && consulta.isSuccess ? consulta.data : undefined
  const total = calcular || dados.total_presentes == null ? presentes.length : dados.total_presentes
  const universo = calcular ? previa?.universo : dados.universo_informado
  const minimo = previa?.quorum?.minimo ?? dados.quorum_minimo
  const inconsistente = universo !== undefined && minimo > universo
  const insuficiente = total < presentes.length
  const bloqueado = realizada && (inconsistente || insuficiente || (calcular && !previa))
  const valores = reuniao && realizada
    ? { total_presentes: total, universo_informado: universo ?? dados.universo_informado, quorum_minimo: minimo, quorum_automatico: calcular }
    : { quorum_automatico: undefined }
  return { realizada, calcular, total, universo, minimo, previa, bloqueado, valores, inconsistente, insuficiente,
    erro: consulta.error, atualizar: consulta.refetch }
}

export function QuorumReuniao({ apuracao, dados, config, definirAutomatico, editar }: {
  apuracao: ReturnType<typeof useQuorumReuniao>; dados: Dados; config?: ConfigModeloReuniao
  definirAutomatico: (ativo: boolean) => void
  editar: <K extends keyof DadosReuniao>(k: K, valor: DadosReuniao[K]) => void
}) {
  const { calcular, total, universo, minimo, previa, erro, atualizar } = apuracao
  const regra = config?.[dados.convocacao === 'Segunda' ? 'segunda' : 'primeira']
  const minimoAutomatico = calcular && !!regra && regra !== 'Pendente'
  return <section className="min-w-0 space-y-3" aria-label="Presença e quórum">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h4 className="font-semibold">Presença e quórum</h4>
      <label className="flex items-center gap-2 text-sm"><input className="size-4 accent-purple" type="checkbox" checked={calcular}
        onChange={e => definirAutomatico(e.target.checked)}/>Calcular pela lista de presença</label>
    </div>
    <div className="grid items-start gap-3 @2xl:grid-cols-3">
      <label className="grid min-w-0 gap-1 text-sm">Total de presentes
        <Input type="number" min={0} readOnly={calcular} className="read-only:bg-muted/50" value={total}
          onChange={e => editar('total_presentes', e.target.value === '' ? null : Number(e.target.value))}/>
      </label>
      <label className="grid min-w-0 gap-1 text-sm">Universo de habilitados
        <Input type="number" min={0} readOnly={calcular} className="read-only:bg-muted/50" value={universo ?? ''} placeholder="A apurar"
          onChange={e => editar('universo_informado', Number(e.target.value))}/>
      </label>
      <label className="grid min-w-0 gap-1 text-sm">Quórum mínimo
        <Input type="number" min={0} readOnly={minimoAutomatico} className="read-only:bg-muted/50"
          value={minimoAutomatico ? previa?.quorum?.minimo ?? '' : minimo} placeholder="A apurar"
          onChange={e => editar('quorum_minimo', Number(e.target.value))}/>
      </label>
    </div>
    <div className="space-y-1 text-sm text-muted-foreground">
      {regra && <p>{dados.convocacao} convocação · {regra} · {config?.referencia}</p>}
      {calcular && (erro ? <p role="alert" className="text-destructive">{erro.message}{' '}
        <button className="underline" type="button" onClick={() => void atualizar()}>Tentar novamente</button></p>
        : <p role="status">{!dados.data ? 'Informe a data da reunião.' : !previa ? 'Apurando o quórum…' : <>
          <span>Presentes habilitados <strong className="text-foreground">{previa.habilitados_presentes}</strong></span>
          {previa.quorum && <span className="block font-medium text-foreground @lg:ml-3 @lg:inline">Quórum {previa.quorum.atingido ? 'atingido' : 'não atingido'}</span>}
        </>}</p>)}
      {calcular && !minimoAutomatico && <p>O modelo não define o mínimo. Informe o quórum para esta reunião.</p>}
      {apuracao.inconsistente && <p role="alert" className="text-destructive">O mínimo excede o universo de habilitados. Confira a composição ou informe as contagens manualmente.</p>}
      {apuracao.insuficiente && <p role="alert" className="text-destructive">O total deve incluir todos os participantes marcados como presentes.</p>}
    </div>
  </section>
}
