import type { SelecaoDestinatarios, ValorCampo } from '../../api/campos'
import type { OpcoesDestinatarios } from '../../api/secretaria'
import { SeletorPesquisavel } from '../../components/shared/SeletorPesquisavel'
import { Button } from '../../components/ui/button'

type Opcao = OpcoesDestinatarios['pessoas'][number]

function AdicionarDestinatario({ id, rotulo, placeholder, opcoes, valores, alterar }: {
  id: string; rotulo: string; placeholder: string; opcoes: Opcao[]; valores: string[]; alterar: (ids: string[]) => void
}) {
  return <div className="space-y-1">
    <label htmlFor={id} className="text-sm">{rotulo}</label>
    <SeletorPesquisavel id={id} value="" placeholder={placeholder}
      opcoes={opcoes.filter(o => !valores.includes(o.id))} onChange={id => alterar([...valores, id])}/>
    {valores.length > 0 && <ul className="divide-y">
      {valores.map(id => {
        const nome = opcoes.find(o => o.id === id)?.nome ?? 'Seleção indisponível'
        return <li key={id} className="flex items-center justify-between gap-2 py-1 text-sm">
          <span className="min-w-0 break-words">{nome}</span>
          <Button type="button" size="sm" variant="ghost" aria-label={'Remover ' + nome}
            onClick={() => alterar(valores.filter(valor => valor !== id))}>Remover</Button>
        </li>
      })}
    </ul>}
  </div>
}

export function DestinatariosDocumento({ id, nome, valor, opcoes, exigencia, pendente, alterar }: {
  id: string; nome: string; valor?: ValorCampo; opcoes: OpcoesDestinatarios; exigencia: string;
  pendente: boolean; alterar: (valor: ValorCampo) => void
}) {
  const selecao = (valor?.origem.tipo === 'manual' && valor.origem.destinatarios) || {
    pessoas_ids: [], orgaos_ids: [], textos: Array.isArray(valor?.valor) ? valor.valor.filter((v): v is string => typeof v === 'string' && !!v.trim()) : [],
  }
  const editar = (destinatarios: SelecaoDestinatarios) => alterar({
    tipo: 'texto', multiplo: true, origem: { tipo: 'manual', destinatarios }, ajustado_manualmente: true, valor: destinatarios.textos ?? [],
  })
  const titulo = 'rotulo-destinatarios-' + id
  return <fieldset id={'valor-' + id} tabIndex={-1} aria-labelledby={titulo} className="min-w-0 space-y-2">
    <legend id={titulo}>{nome} ({exigencia})</legend>
    {pendente && <p className="text-sm font-semibold">Pendente</p>}
    <AdicionarDestinatario id={'pessoa-' + id} rotulo="Pessoas" placeholder="Pesquisar pessoa"
      opcoes={opcoes.pessoas} valores={selecao.pessoas_ids} alterar={pessoas_ids => editar({ ...selecao, pessoas_ids })}/>
    <AdicionarDestinatario id={'orgao-' + id} rotulo="Todos os integrantes do órgão" placeholder="Pesquisar órgão"
      opcoes={opcoes.orgaos} valores={selecao.orgaos_ids} alterar={orgaos_ids => editar({ ...selecao, orgaos_ids })}/>
    <p className="text-xs text-muted-foreground">Você pode adicionar mais de um órgão. A composição considera a data do documento.</p>
    {!!selecao.textos?.length && <div className="space-y-1">
      <p className="text-sm">Destinatários digitados</p>
      <ul className="divide-y">
        {selecao.textos.map((texto, i) => <li key={i} className="flex items-center justify-between gap-2 py-1 text-sm">
          <span className="min-w-0 break-words">{texto}</span>
          <Button type="button" size="sm" variant="ghost" aria-label={'Remover ' + texto}
            onClick={() => editar({ ...selecao, textos: selecao.textos?.filter((_, indice) => indice !== i) })}>Remover</Button>
        </li>)}
      </ul>
    </div>}
  </fieldset>
}
