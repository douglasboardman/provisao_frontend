export function percentualMandato(posse: string, termino: string, referencia: string) {
  const inicio = Date.parse(posse.slice(0, 10))
  const duracao = Date.parse(termino.slice(0, 10)) - inicio
  return duracao <= 0 ? 100 : Math.min(100, Math.max(0, Math.round((Date.parse(referencia) - inicio) * 100 / duracao)))
}
