// Mede os blocos nas dimensões físicas da folha. A numeração e os cabeçalhos
// repetidos também funcionam nos navegadores sem suporte às margens de @page.
export function paginarRelatorio(fonte: HTMLElement) {
  const impressao = document.createElement('div')
  impressao.className = 'rf-impressao'
  impressao.setAttribute('aria-hidden', 'true')
  document.body.append(impressao)
  const rodapes: HTMLElement[] = []

  function novaFolha() {
    const folha = document.createElement('article')
    folha.className = 'rf-folha rf-pagina'
    const corpo = document.createElement('div')
    corpo.className = 'rf-corpo'
    const rodape = document.createElement('footer')
    const sistema = document.createElement('span')
    sistema.textContent = 'ProVisão · Gestão eclesiástica'
    const numero = document.createElement('span')
    rodape.append(sistema, numero)
    folha.append(corpo, rodape)
    impressao.append(folha)
    if (rodapes.length) {
      const cabecalho = document.createElement('div')
      cabecalho.className = 'rf-continuacao'
      cabecalho.textContent = [fonte.querySelector('.rf-identidade strong'), fonte.querySelector('h2'), fonte.querySelector('.rf-titulo p')]
        .map(el => el?.textContent).join(' · ')
      corpo.append(cabecalho)
    }
    rodapes.push(numero)
    return corpo
  }

  let corpo = novaFolha()
  const excedeu = () => corpo.scrollHeight > corpo.clientHeight + 1

  function adicionarBloco(original: Element) {
    const bloco = original.cloneNode(true)
    corpo.append(bloco)
    if (excedeu()) {
      corpo = novaFolha()
      corpo.append(bloco)
    }
  }

  function adicionarTabela(secao: Element, original: HTMLTableElement) {
    function novoTrecho() {
      const trecho = secao.cloneNode(false) as HTMLElement
      const tabela = original.cloneNode(false) as HTMLTableElement
      const titulo = secao.querySelector('h3')!
      trecho.append(titulo.cloneNode(true), tabela)
      tabela.append(original.tHead!.cloneNode(true))
      corpo.append(trecho)
      return { trecho, linhas: tabela.createTBody() }
    }

    const grupos: HTMLTableRowElement[][] = []
    for (const linha of Array.from(original.tBodies).flatMap(b => Array.from(b.rows))) {
      const anterior = grupos[grupos.length - 1]
      const primeiroDetalhe = linha.classList.contains('rf-detalhe') && linha.previousElementSibling?.classList.contains('rf-subtotal')
      if (anterior && (primeiroDetalhe || linha.classList.contains('rf-total'))) anterior.push(linha)
      else grupos.push([linha])
    }

    let trecho = novoTrecho()
    for (const grupo of grupos) {
      const linhas = grupo.map(l => l.cloneNode(true) as HTMLTableRowElement)
      trecho.linhas.append(...linhas)
      if (!excedeu()) continue
      linhas.forEach(l => l.remove())
      if (!trecho.linhas.rows.length) trecho.trecho.remove()
      corpo = novaFolha()
      trecho = novoTrecho()
      trecho.linhas.append(...linhas)
    }
  }

  for (const bloco of Array.from(fonte.children)) {
    const tabela = bloco.querySelector('table')
    if (tabela) adicionarTabela(bloco, tabela)
    else if (bloco.tagName !== 'FOOTER') adicionarBloco(bloco)
  }
  rodapes.forEach((rodape, i) => { rodape.textContent = `Pág. ${i + 1} de ${rodapes.length}` })
  return impressao
}
