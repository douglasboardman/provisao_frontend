import type { BlocoPagina } from '../../../api/pagina'

const palavras = ('Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer dignissim sapien vitae tincidunt posuere. ' +
  'Sed ut perspiciatis unde omnis iste natus error sit voluptatem. Donec vitae lectus vel nisl consequat fermentum. ' +
  'Praesent commodo cursus magna, vel scelerisque nisl consectetur et.').split(' ')
export function textoDemonstrativo(quantidade: number): BlocoPagina[] {
  return [{ tipo: 'paragrafo', alinhamento: 'justificado', trechos: [{ tipo: 'texto',
    texto: Array.from({ length: quantidade }, (_, i) => palavras[i % palavras.length]).join(' ') }] }]
}

/** Mede conteúdo real; encontra o maior texto que cabe em duas folhas, sem recortar excedentes. */
export function preencherDuasPaginas(medir: (blocos: BlocoPagina[]) => number) {
  let minimo = 1, maximo = 128
  while (medir(textoDemonstrativo(maximo)) <= 2 && maximo < 16384) maximo *= 2
  while (minimo < maximo) {
    const meio = Math.ceil((minimo + maximo) / 2)
    if (medir(textoDemonstrativo(meio)) <= 2) minimo = meio
    else maximo = meio - 1
  }
  const blocos = textoDemonstrativo(minimo)
  if (medir(blocos) !== 2) throw new Error('Não foi possível compor as duas páginas demonstrativas. Revise as medidas.')
  return blocos
}
