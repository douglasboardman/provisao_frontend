import { useRef, useEffect } from 'react'
import { paginarRelatorio } from './impressao'
import type { Classificacao, RelatorioFinanceiro } from '../../api/relatorios-financeiros'
import { formatCep, formatCnpj } from '../../lib/formatters'
import { formatarDataCivil } from '../../lib/membresia-temporal'

export const modelos = {
  anual: { titulo: 'Relatório Financeiro Anual', descricao: 'Fechamento do exercício e evolução mensal.' },
  periodo: { titulo: 'Demonstrativo por Período', descricao: 'Movimentação entre duas datas de sua escolha.' },
  mensal: { titulo: 'Balancete Mensal', descricao: 'Apuração do mês e saldos para o mês seguinte.' },
}
export type Modelo = keyof typeof modelos
export const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const dinheiro = (centavos: number) => moeda.format(centavos / 100)

function Categorias({ titulo, grupo, detalhado }: { titulo: string; grupo: Classificacao; detalhado: boolean }) {
  return <section><h3>{titulo} por categoria</h3>
    <table aria-label={titulo + ' por categoria'}><thead><tr><th>{detalhado ? 'Categoria / subcategoria' : 'Categoria'}</th><th>Valor</th></tr></thead>
      {grupo.categorias.map(c => <tbody key={JSON.stringify(c.nome)}>
        <tr className="rf-subtotal"><th scope="row">{c.nome ?? 'Sem categoria'}</th><td>{dinheiro(c.subtotal)}</td></tr>
        {detalhado && c.itens.map(i => <tr className="rf-detalhe" key={JSON.stringify(i.nome)}><td>{i.nome ?? 'Sem subcategoria'}</td><td>{dinheiro(i.valor)}</td></tr>)}
      </tbody>)}
      {!grupo.categorias.length && <tbody><tr><td colSpan={2}>Sem movimentação no período.</td></tr></tbody>}
      <tbody><tr className="rf-total"><th scope="row">Total de {titulo.toLowerCase()}</th><td>{dinheiro(grupo.total)}</td></tr></tbody>
    </table>
  </section>
}

function EvolucaoAnual({ dados }: { dados: RelatorioFinanceiro }) {
  const valores = meses.map((_, i) => dados.mensal[dados.inicio.slice(0, 4) + '-' + String(i + 1).padStart(2, '0')] ?? { receitas: 0, despesas: 0 })
  const max = Math.max(1, ...valores.flatMap(m => [m.receitas, m.despesas]))
  return <section className="rf-evolucao"><div className="rf-legenda"><h3>Evolução mensal</h3>
    <span><i className="rf-entrada" />Receitas</span><span><i className="rf-saida" />Despesas</span></div>
    <div className="rf-grafico">{valores.map((v, i) => {
      const texto = meses[i] + ' · Receitas ' + dinheiro(v.receitas) + ' · Despesas ' + dinheiro(v.despesas)
      return <div key={meses[i]} title={texto} aria-label={texto} role="img">
        <div className="rf-par" aria-hidden><i className="rf-entrada" style={{ height: (100 * v.receitas / max) + '%' }} /><i className="rf-saida" style={{ height: (100 * v.despesas / max) + '%' }} /></div>
        <span>{meses[i].slice(0, 3)}</span>
      </div>
    })}</div>
  </section>
}

export function FolhaFinanceira({ modelo, dados: d, detalhado }: { modelo: Modelo; dados: RelatorioFinanceiro; detalhado: boolean }) {
  const folha = useRef<HTMLElement>(null)
  useEffect(() => {
    let impressao: HTMLElement | undefined
    function limpar() { impressao?.remove(); impressao = undefined }
    function preparar() {
      limpar()
      if (folha.current) impressao = paginarRelatorio(folha.current)
    }
    window.addEventListener('beforeprint', preparar)
    window.addEventListener('afterprint', limpar)
    return () => {
      window.removeEventListener('beforeprint', preparar)
      window.removeEventListener('afterprint', limpar)
      limpar()
    }
  }, [])
  const { igreja, responsaveis } = d
  const mensal = modelo === 'mensal'
  const abertura = mensal ? 'Saldo do mês anterior' : 'Saldo inicial'
  const fechamento = mensal ? 'Saldo para o mês seguinte' : 'Saldo final'
  const tituloResultado = modelo === 'anual' ? 'Resultado do ano' : mensal ? 'Resultado do mês' : 'Resultado do período'
  const resumo: [string, number][] = [['Receitas', d.receitas.total], ['Despesas', d.despesas.total], [tituloResultado, d.resultado]]
  const endereco = [igreja.logradouro, igreja.numero, igreja.complemento, igreja.bairro,
    [igreja.cidade, igreja.estado].filter(Boolean).join(' / '), igreja.cep && 'CEP ' + formatCep(igreja.cep)].filter(Boolean).join(', ')
  const logo = igreja.url_logo?.startsWith('/uploads/') ? (import.meta.env.VITE_API_URL || 'http://localhost:3000') + igreja.url_logo : igreja.url_logo
  const referencia = formatarDataCivil(d.inicio) + ' a ' + formatarDataCivil(d.fim)
  return <article ref={folha} className="rf-folha" aria-label="Prévia do relatório financeiro">
    <header className="rf-identidade">
      {logo && <img src={logo} alt={'Logo da ' + igreja.nome} />}
      <div><strong>{igreja.nome}</strong>{igreja.cnpj && <p>CNPJ {formatCnpj(igreja.cnpj)}</p>}{endereco && <p>{endereco}</p>}</div>
    </header>
    <div className="rf-titulo"><h2>{modelos[modelo].titulo}</h2><p>{referencia}</p></div>
    <dl className="rf-resumo">{resumo.map(([label, v]) =>
      <div key={label}><dt>{label}</dt><dd>{dinheiro(v)}</dd></div>)}</dl>
    {modelo === 'anual' && <EvolucaoAnual dados={d} />}
    <Categorias titulo="Receitas" grupo={d.receitas} detalhado={detalhado} />
    <Categorias titulo="Despesas" grupo={d.despesas} detalhado={detalhado} />
    <section><h3>Transferências entre contas</h3>
      <table aria-label="Transferências entre contas"><thead><tr><th>Origem</th><th>Destino</th><th>Qtd.</th><th>Valor</th></tr></thead>
        <tbody>{d.transferencias.map((t, i) => <tr key={i}><td>{t.origem}</td><td>{t.destino}</td><td>{t.quantidade}</td><td>{dinheiro(t.valor)}</td></tr>)}
          {!d.transferencias.length && <tr><td colSpan={4}>Sem transferências no período.</td></tr>}
          <tr className="rf-total"><th colSpan={3} scope="row">Total transferido</th><td>{dinheiro(d.total_transferencias)}</td></tr>
        </tbody></table>
    </section>
    <section><h3>Saldos das contas</h3>
      <table className="rf-contas" aria-label="Saldos das contas"><thead><tr><th>Conta</th><th>{abertura}</th><th>{fechamento}</th></tr></thead>
        <tbody>{d.contas.map(c => <tr key={c.id}><td>{c.nome}</td><td>{dinheiro(c.anterior)}</td><td>{dinheiro(c.final)}</td></tr>)}
          {!d.contas.length && <tr><td colSpan={3}>Nenhuma conta cadastrada.</td></tr>}
          <tr className="rf-total"><th scope="row">Total em contas</th><td>{dinheiro(d.saldo_anterior)}</td><td>{dinheiro(d.saldo_final)}</td></tr>
        </tbody></table>
    </section>
    <div className="rf-responsaveis">
      <h3>Identificação dos responsáveis</h3>
      <dl>{[['Presidente da Igreja', responsaveis.presidente], ['Tesoureiro', responsaveis.tesoureiro]].map(([cargo, nome]) =>
        <div key={cargo}><dt>{cargo}</dt><dd>{nome ?? 'Titular não identificado'}</dd></div>)}</dl>
      <p>Mandatos em {formatarDataCivil(responsaveis.referencia)} · Emitido em {new Date(d.emitido).toLocaleDateString('pt-BR')}</p>
    </div>
    <footer><span>ProVisão · Gestão eclesiástica</span></footer>
  </article>
}
