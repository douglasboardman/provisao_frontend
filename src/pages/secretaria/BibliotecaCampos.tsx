import { usePermissions } from '../../hooks/use-permissions'
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../../stores/auth'
import { secretariaApi } from '../../api/secretaria'
import { origensCampo, tiposCampo, tiposCampoBiblioteca, type CampoIgreja, type DefinicaoCampo } from '../../api/campos'
import { Button } from '../../components/ui/button'
import { DialogFooter } from '../../components/ui/dialog'
import { Campo, Check, Escolha, useComando } from './formulario'

export function useBiblioteca() {
  const permissoes = usePermissions('campos-secretaria')
  const user = useAuthStore(s => s.user)
  const chave = ['secretaria', 'biblioteca', user?.igreja_id, user?.sub]
  const consulta = useQuery({ queryKey: chave, queryFn: secretariaApi.camposBiblioteca, enabled: !!user })
  return { ...consulta, chave, podeCriar: permissoes.canCreate, podeEditar: permissoes.canEdit }
}

export function CadastroCampo({ campo, nome = '', concluir, cancelar }: { campo?: CampoIgreja; nome?: string; concluir: (c: CampoIgreja) => void; cancelar: () => void }) {
  const [d, set] = useState<DefinicaoCampo>({ nome: campo?.nome ?? nome, tipo: campo?.tipo ?? 'texto', multiplo: campo?.multiplo ?? false, origem: campo?.origem ?? 'manual' })
  const [ativo, setAtivo] = useState(campo?.ativo ?? true)
  const { chave } = useBiblioteca()
  const client = useQueryClient()
  const enviar = useComando((v: DefinicaoCampo) => campo ? secretariaApi.editarCampo(campo.id, { ...v, revisao: campo.revisao, ativo }) : secretariaApi.criarCampo(v), r => {
    const novo = r as CampoIgreja
    client.setQueryData<CampoIgreja[]>(chave, atuais => [...(atuais ?? []).filter(c => c.id !== novo.id), novo].sort((a,b) => a.nome.localeCompare(b.nome)))
    concluir(novo)
  }, JSON.stringify([chave, campo?.id, ativo]))
  return <div className="min-w-0 space-y-4 [&_select]:min-w-0 [&_select]:w-full [&_select]:rounded-xl [&_select]:bg-card">
    <Campo label="Nome do campo" required={false} value={d.nome} onChange={nome => set({ ...d, nome })}/>
    <Escolha label="Origem do valor" value={d.origem} onChange={s => {
      const origem = s as DefinicaoCampo['origem']
      set({ ...d, origem, ...(origem === 'manual' ? {} : { multiplo: ['presentes', 'pauta_reuniao', 'deliberacoes_reuniao'].includes(origem), tipo: ['numero_documento','numero_livro','capacidade_folhas_livro'].includes(origem) ? 'numero' : ['data_documento','data_prevista_reuniao','data_encerramento_reuniao'].includes(origem) ? 'data' : 'texto' }) })
    }}>{Object.entries(origensCampo).map(([k,v]) => <option value={k} key={k}>{v}</option>)}</Escolha>
    {d.origem === 'manual' ? <><Escolha label="Tipo de valor" value={d.tipo} onChange={s => set({ ...d, tipo: s as DefinicaoCampo['tipo'] })}>{Object.entries(tiposCampoBiblioteca).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</Escolha>
      <Check label="Aceita vários valores" checked={d.multiplo} onChange={multiplo => set({ ...d, multiplo })}/></> : <p>{tiposCampo[d.tipo]} · {d.multiplo ? 'Vários valores' : 'Valor único'}</p>}
    {campo && <Check label="Campo ativo" checked={ativo} onChange={setAtivo}/>}
    {enviar.error && <p role="alert">{enviar.error.message}</p>}
    <DialogFooter className="gap-2 sm:space-x-0">
      <Button type="button" variant="outline" onClick={cancelar}>Cancelar cadastro</Button>
      <Button type="button" disabled={enviar.isPending || !d.nome.trim() || d.nome.trim().length > 120} onClick={() => enviar.mutate(d)}>
        {enviar.isPending ? 'Salvando…' : 'Salvar campo'}
      </Button>
    </DialogFooter>
  </div>
}
