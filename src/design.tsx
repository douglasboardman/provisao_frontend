import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ICONES } from './lib/icones'
import { Button } from './components/ui/button'
import { Badge } from './components/ui/badge'
import { Input } from './components/ui/input'
import { Checkbox } from './components/ui/checkbox'
import { Label } from './components/ui/label'
import { Abas } from './components/ui/abas'
import { AlternarConteudo, CabecalhoPainel } from './components/shared/Workspace'
import { useConfirmacao } from './components/shared/use-confirmacao'
import { DeleteDialog } from './components/shared/DeleteDialog'
import { toast } from './components/ui/use-toast'
import { Toaster } from './components/ui/toaster'
import './app.css'
import '@fontsource/noto-serif/latin-400.css'

const paleta = [
  ['Marca', 'primary'], ['Realce', 'lime'], ['Menu', 'sidebar'], ['Texto', 'foreground'],
  ['Apoio', 'muted-foreground'], ['Fundo', 'page'], ['Faixa', 'accent'], ['Linha', 'border'],
  ['Receita', 'receita'], ['Despesa', 'despesa'], ['Aviso', 'warning'], ['Informação', 'info'],
]

function Amostras() {
  const [aba, selecionar] = useState('cadastro')
  const [modo, alternar] = useState('editar')
  const [excluir, abrir] = useState(false)
  const { confirmar, dialogo } = useConfirmacao()
  const sucesso = () => toast({ title: 'Alterações salvas', description: 'O cadastro foi atualizado.' })
  return <>
    <section className="surface">
      <CabecalhoPainel titulo="Cores da interface"/>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
        {paleta.map(([nome, token]) => <div key={token}>
          <div className="mb-2 h-12 rounded border" style={{ background: 'var(--color-' + token + ')' }}/>
          <p className="text-sm font-medium">{nome}</p><code className="text-xs text-muted-foreground">{token}</code>
        </div>)}
      </div>
    </section>
    <div className="grid items-start gap-5 md:grid-cols-2">
      <section className="surface space-y-5">
        <CabecalhoPainel icone={ICONES.pessoas} titulo="Formulário e ações"/>
        <div className="space-y-2">
          <Label htmlFor="nome">Nome completo</Label>
          <Input id="nome" placeholder="Informe o nome" />
        </div>
        <div className="flex items-center gap-2"><Checkbox id="ativo" defaultChecked/><Label htmlFor="ativo">Cadastro ativo</Label></div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={sucesso}><ICONES.salvar/>Salvar</Button>
          <Button variant="secondary" onClick={async () => { if (await confirmar('Substituir os dados do cadastro?')) sucesso() }}>Atualizar</Button>
          <Button variant="outline" onClick={() => abrir(true)}><ICONES.excluir/>Excluir</Button>
          <Button disabled>Enviando…</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge>Publicado</Badge><Badge variant="secondary">Rascunho</Badge>
          <Badge variant="success">Ativo</Badge><Badge variant="warning">Pendente</Badge><Badge variant="destructive">Erro</Badge>
        </div>
        <progress aria-label="Progresso" value="65" max="100" className="w-full" />
      </section>
      <section className="surface space-y-4">
        <CabecalhoPainel icone={ICONES.documentos} titulo="Navegação e painéis"/>
        <Abas titulo="Exemplo de navegação" ativa={aba} selecionar={selecionar} abas={[
          { id: 'cadastro', nome: 'Documentos', icone: ICONES.documentos, conteudo:
            <div className="space-y-1">
              <details open><summary>Identificação</summary><p className="px-5 py-3 text-sm">Ata da Assembleia Geral</p></details>
              <details><summary>Assinaturas</summary><p className="px-5 py-3 text-sm">Presidência e secretaria</p></details>
            </div> },
          { id: 'livros', nome: 'Livros', icone: ICONES.livros, conteudo: <p>Livro de atas da Assembleia Geral</p> },
        ]}/>
        <AlternarConteudo titulo="Exibição" ativa={modo} selecionar={alternar} opcoes={[{ id: 'editar', nome: 'Editar' },{ id: 'previa', nome: 'Prévia' }]} />
        <p className="text-sm text-muted-foreground">{modo === 'editar' ? 'Edição do documento' : 'Prévia da impressão'}</p>
      </section>
    </div>
    <section className="surface">
      <CabecalhoPainel titulo="Tipografia · Inter"/>
      <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
        <span className="text-2xl font-semibold">Título da página</span><span className="text-lg font-medium">Seção</span>
        <span>Texto e campos</span><span className="text-sm text-muted-foreground">Apoio e navegação</span>
        <span className="text-xs font-semibold uppercase tracking-wider">Grupo</span>
      </div>
    </section>
    <section className="surface">
      <CabecalhoPainel icone={ICONES.documento} titulo="Tipografia dos documentos"/>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <p className="mb-2 text-sm text-muted-foreground">Composição · Noto Serif, 12 pt</p>
          <p style={{ fontFamily: '"Noto Serif", serif', fontSize: '12pt' }}>A assembleia aprovou a prestação de contas do mês.</p>
        </div>
        <div>
          <p className="mb-2 text-sm text-muted-foreground">Leitura de atas · Família serifada do sistema</p>
          <p className="font-serif">A assembleia aprovou a prestação de contas do mês.</p>
        </div>
      </div>
    </section>
    {dialogo}
    <DeleteDialog title="Excluir cadastro?" open={excluir} onOpenChange={abrir} description="Esta ação não pode ser desfeita." onConfirm={() => { abrir(false); toast({ title: 'Cadastro excluído' }) }} />
    <Toaster/>
  </>
}

function Guia() {
  const icones = new URLSearchParams(location.search).has('icones')
  return <main className="mx-auto max-w-7xl p-4 md:p-7">
    <div className="workspace">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">ProVisão · {icones ? 'Iconografia' : 'Sistema de interface'}</h1>
        <Button variant="outline" asChild><a href={icones ? 'design.html' : 'design.html?icones'}>{icones ? 'Componentes' : 'Iconografia'}</a></Button>
      </header>
      {icones ? <div className="surface grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
        {Object.entries(ICONES).map(([chave, Icone]) =>
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm wrap-anywhere" key={chave}>
            <Icone className="size-6 text-primary"/>{chave}
          </div>)}
      </div> : <Amostras/>}
    </div>
  </main>
}

createRoot(document.getElementById('root')!).render(<Guia/>)
