import { useState } from 'react'
import type { ExigenciaCampo } from '../../api/secretaria'
import { tiposCampo, type DefinicaoCampo } from '../../api/campos'
import { SeletorPessoa as SeletorPorNome } from '../../components/shared/SeletorPessoa'
import { Button } from '../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog'
import { CadastroCampo, useBiblioteca } from './BibliotecaCampos'
import { TabelaSecretaria } from './TabelaSecretaria'
import { nomesDeCadastro, type Procedencias } from './procedenciaCampos'

interface Props {
  definirRedacao: (id: string, usar: boolean) => void
  usados: string[]; noTexto: string[]; definirExigencia: (id: string, regra: ExigenciaCampo) => void
  procedencias?: Procedencias
  ids: string[]
  codigosAntigos: string[]
  definicoes: Record<string, DefinicaoCampo>
  incluir: (id: string) => void
  remover: (id: string) => void
  removerCodigo: (codigo: string) => void
}

export function CamposObrigatoriosModelo({ definirRedacao, usados, noTexto, definirExigencia, procedencias = {}, ids, codigosAntigos, definicoes, incluir, remover, removerCodigo }: Props) {
  const biblioteca = useBiblioteca()
  const [escolha, escolher] = useState('')
  const [novo, abrirNovo] = useState(false)
  const nomes = nomesDeCadastro(definicoes, id => procedencias[id]?.detalhe)
  const rotulo = (id: string) => [nomes[id], procedencias[id]?.detalhe].filter(Boolean).join(' · ')
  const opcoes = (biblioteca.data ?? []).filter(c => c.ativo && !usados.includes(c.id) && !ids.includes(c.id) && !(c.codigo && codigosAntigos.includes(c.codigo)))
  const linhas = ids.filter(id => !usados.includes(id)).map(id => ({ chave: id, nome: rotulo(id) || 'Campo indisponível',
    tipo: definicoes[id] ? tiposCampo[definicoes[id].tipo] : '—', remover: () => remover(id) }))
  for (const codigo of codigosAntigos) {
    const campo = biblioteca.data?.find(c => c.codigo === codigo)
    linhas.push({ chave: codigo, nome: campo?.nome ?? codigo, tipo: campo ? tiposCampo[campo.tipo] : 'Por código', remover: () => removerCodigo(codigo) })
  }
  const preenchimentoEditavel = [...new Set([...ids, ...usados])].filter(id =>
    definicoes[id]?.origem === 'manual' && !definicoes[id].manual_do_modelo && procedencias[id]?.tipo !== 'aguardando_origem')
  const cheio = ids.length >= 100
  return <section className="space-y-2" aria-label="Campos obrigatórios">
    <h4 className="font-medium">Exigência e preenchimento dos campos</h4>
    <p className="text-sm">Inclua metadados obrigatórios mesmo quando o campo estiver fora do texto.</p>
    <div className="flex flex-wrap items-start gap-2">
      <SeletorPorNome rotulo="Pesquisar campo da biblioteca" placeholder="Pesquisar campo da biblioteca" opcoes={opcoes.map(c => ({ id: c.id, nome: rotulo(c.id) || c.nome }))} value={escolha} onChange={escolher} carregando={biblioteca.isLoading} disabled={cheio}/>
      <Button type="button" variant="outline" disabled={cheio || !opcoes.some(c => c.id === escolha)} onClick={() => { incluir(escolha); escolher('') }}>Incluir</Button>
      {biblioteca.podeCriar && <Button type="button" variant="outline" disabled={cheio} onClick={() => abrirNovo(true)}>Novo</Button>}
    </div>
    {biblioteca.error && <p role="alert">{biblioteca.error.message}</p>}
    <TabelaSecretaria nome="Metadados obrigatórios fora do texto e campos por código" colunas={['Campo', 'Tipo', 'Ação']}>
      {linhas.map(linha => <tr key={linha.chave}><td>{linha.nome}</td><td>{linha.tipo}</td><td><Button type="button" size="sm" variant="ghost" aria-label={'Remover ' + linha.nome} onClick={linha.remover}>Remover</Button></td></tr>)}
      {!linhas.length && <tr><td colSpan={3} className="text-muted-foreground">Nenhum metadado adicional obrigatório.</td></tr>}
    </TabelaSecretaria>
    {!!usados.length && <details className="space-y-2"><summary>Exigência dos campos usados no texto</summary>
      <p className="text-sm text-muted-foreground">A exigência vale para todas as ocorrências do campo nesta versão, inclusive nas notas.</p>
      {usados.map(id => <label key={id} className="grid gap-1 text-sm">{rotulo(id)}
        <select className="rounded border p-2" value={ids.includes(id) ? 'documento' : noTexto.includes(id) ? 'no_texto' : 'opcional'}
          onChange={e => definirExigencia(id, e.target.value as ExigenciaCampo)}>
          <option value="opcional">Opcional</option><option value="documento">Obrigatório no documento</option>
          <option value="no_texto">Obrigatório enquanto constar no texto</option>
        </select>
      </label>)}
    </details>}
    {preenchimentoEditavel.length > 0 &&
      <details className="space-y-2"><summary>Preenchimento dos campos da biblioteca</summary>
        <p className="text-sm text-muted-foreground">Escolha onde o redator informa o valor em toda esta versão do modelo.</p>
        {preenchimentoEditavel.map(id =>
          <label key={id} className="grid gap-1 text-sm">{rotulo(id)}
            <select className="rounded border p-2" value={definicoes[id].preenchimento_manual ? 'redacao' : 'metadados'}
              onChange={e => definirRedacao(id, e.target.value === 'redacao')}>
              <option value="redacao">Na redação do documento</option><option value="metadados">Nos metadados do documento</option>
            </select>
          </label>)}
      </details>}
    {novo && <Dialog open onOpenChange={abrirNovo}><DialogContent><DialogTitle>Novo campo</DialogTitle>
      <DialogDescription>O campo será cadastrado na biblioteca da igreja e incluído neste modelo.</DialogDescription>
      <CadastroCampo concluir={campo => { incluir(campo.id); escolher(''); abrirNovo(false) }} cancelar={() => abrirNovo(false)}/>
    </DialogContent></Dialog>}
  </section>
}
