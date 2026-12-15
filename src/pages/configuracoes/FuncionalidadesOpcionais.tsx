import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Navegacao } from '../../api/autorizacao'
import { igrejaApi } from '../../api/igreja'
import { CabecalhoPainel } from '../../components/shared/Workspace'
import { Checkbox } from '../../components/ui/checkbox'
import { Label } from '../../components/ui/label'
import { ICONES } from '../../lib/icones'
import { useNavegacao } from '../../hooks/use-navegacao'
import { useAuthStore } from '../../stores/auth'

export function FuncionalidadesOpcionais() {
  const user = useAuthStore(s => s.user)
  const { data } = useNavegacao()
  const client = useQueryClient()
  const queryKey = ['navegacao', user?.igreja_id, user?.sub]
  const podeEditar = data?.permissoes.igreja?.includes('edit')
  const atualizar = useMutation({
    mutationFn: (exibir_data_referencia: boolean) => igrejaApi.updateMe({ exibir_data_referencia }),
    onSuccess: async igreja => {
      await client.cancelQueries({ queryKey, exact: true })
      client.setQueryData<Navegacao>(queryKey, anterior => anterior && ({
        ...anterior, exibir_data_referencia: igreja.exibir_data_referencia,
      }))
      void client.invalidateQueries({ queryKey: ['igreja-me'] })
    },
  })

  return <section className="surface space-y-4">
    <CabecalhoPainel icone={ICONES.parametros} titulo="Funcionalidades opcionais" />
    <div className="flex items-start gap-3 border-t pt-4">
      <Checkbox id="data-referencia" className="mt-1" checked={data?.exibir_data_referencia === true}
        disabled={!podeEditar || atualizar.isPending} aria-describedby="descricao-data-referencia"
        onCheckedChange={ativo => atualizar.mutate(ativo === true)} />
      <div className="space-y-1">
        <Label htmlFor="data-referencia">Exibir controle de data de referência</Label>
        <p id="descricao-data-referencia" className="text-sm leading-relaxed text-muted-foreground">
          Permite que as contas da igreja consultem dados de Órgãos internos e de Oficiais e Pastores em outras datas.
        </p>
      </div>
    </div>
    {atualizar.isPending && <p role="status" className="text-sm">Salvando…</p>}
    {atualizar.isError && <p role="alert" className="text-sm text-destructive">Não foi possível salvar a opção. Tente novamente.</p>}
  </section>
}
