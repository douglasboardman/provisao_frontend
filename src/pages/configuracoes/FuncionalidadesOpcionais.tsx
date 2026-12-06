import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Navegacao } from '../../api/autorizacao'
import { igrejaApi } from '../../api/igreja'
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

  return <section className="surface space-y-2">
    <label className="flex items-start gap-2 text-sm font-medium">
      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-purple"
        checked={data?.exibir_data_referencia === true} disabled={!podeEditar || atualizar.isPending}
        aria-describedby="descricao-data-referencia"
        onChange={e => atualizar.mutate(e.target.checked)} />
      Exibir controle de data referência de dados.
    </label>
    <p id="descricao-data-referencia" className="text-sm text-muted-foreground">
      Permite consultar dados de Órgãos internos e de Oficiais e Pastores em outras datas. A opção vale para as contas da igreja.
    </p>
    {atualizar.isPending && <p role="status" className="text-sm">Salvando…</p>}
    {atualizar.isError && <p role="alert" className="text-sm text-destructive">Não foi possível salvar a opção. Tente novamente.</p>}
  </section>
}
