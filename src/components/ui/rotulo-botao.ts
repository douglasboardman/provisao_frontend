// Em tabelas automáticas a largura da coluna depende de todos os botões.
// Meça o conjunto com os rótulos presentes antes de compactar qualquer linha.
const rotulos = new Map<HTMLElement, () => void>()
const alvos = new Map<Element, number>()
let observador: ResizeObserver | undefined
let quadro = 0

function medir() {
  quadro = 0
  const anteriores = [...rotulos.keys()].filter(item => item.hasAttribute('data-compacto'))
  for (const item of anteriores) item.removeAttribute('data-compacto')
  const compactos = [...rotulos.keys()].filter(item =>
    item.scrollHeight > item.clientHeight || item.scrollWidth > item.clientWidth)
  for (const item of compactos) item.setAttribute('data-compacto', '')
  for (const item of anteriores) {
    if (!item.hasAttribute('data-compacto')) rotulos.get(item)?.()
  }
}

function agendar() {
  if (!quadro) quadro = requestAnimationFrame(medir)
}

export function observarRotulo(rotulo: HTMLSpanElement, fecharDica: () => void) {
  const botao = rotulo.parentElement
  if (!botao?.querySelector(':scope > svg') || typeof ResizeObserver === 'undefined') return
  if (!observador) {
    observador = new ResizeObserver(agendar)
    window.addEventListener('resize', agendar)
    document.fonts?.addEventListener('loadingdone', agendar)
  }

  rotulos.set(rotulo, fecharDica)
  // Uma vez compacto, o próprio botão pode parar de crescer com o contêiner.
  const elementos = new Set([rotulo, botao, botao.parentElement, botao.closest('table')])
  for (const elemento of elementos) {
    if (!elemento) continue
    observador.observe(elemento)
    alvos.set(elemento, (alvos.get(elemento) ?? 0) + 1)
  }
  agendar()

  return () => {
    rotulos.delete(rotulo)
    for (const elemento of elementos) {
      if (!elemento) continue
      const quantidade = alvos.get(elemento)! - 1
      if (quantidade) alvos.set(elemento, quantidade)
      else {
        observador?.unobserve(elemento)
        alvos.delete(elemento)
      }
    }
    if (!rotulos.size) {
      window.removeEventListener('resize', agendar)
      document.fonts?.removeEventListener('loadingdone', agendar)
      observador?.disconnect()
      observador = undefined
      cancelAnimationFrame(quadro)
      quadro = 0
    }
  }
}
