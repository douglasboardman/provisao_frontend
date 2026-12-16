import { numeroDaVersao, type ContextoSecretaria, type DocumentoDetalhe, type DocumentoVersao } from '../../api/secretaria'
import { dataCivil } from '../../components/shared/Workspace'

function identificacaoAta(documento: DocumentoDetalhe, versao: DocumentoVersao, assembleia: boolean) {
  const original = numeroDaVersao(documento, versao).trim()
  if (['Sem número reservado', 'Sem número no original', 'Número histórico indisponível'].includes(original)) {
    return 'Ata - ' + original
  }
  // A numeração oficial pode incluir o livro ou a sigla do órgão.
  const numero = original.replace(/^Ata\s+n[º°.]?\s*/i, '').split(' · Livro nº ')[0]
  const partes = /^(\d+)(?:\/(\d{4})(?:\/[^/]+)?)?$/.exec(numero)
  if (!partes) return 'Ata nº ' + numero
  const ano = partes[2] ?? versao.data_documento.slice(0, 4)
  return 'Ata nº ' + partes[1].padStart(3, '0') + (assembleia ? '/' + ano : '')
}

export function CabecalhoAta({ documento, versao, contexto }: {
  documento: DocumentoDetalhe
  versao: DocumentoVersao
  contexto: ContextoSecretaria
}) {
  const nomeContexto = versao.fonte_congelada?.contexto?.nome || contexto.nome
  const assembleia = contexto.tipo === 'ASSEMBLEIA_GERAL' || contexto.orgao?.tipo === 'ASSEMBLEIA_GERAL'
  return <header className="space-y-2">
    <h3 className="-mx-4 rounded-panel bg-black px-4 py-2 text-xl font-semibold leading-snug text-white">
      {identificacaoAta(documento, versao, assembleia)} - <time dateTime={versao.data_documento.slice(0, 10)}>{dataCivil(versao.data_documento)}</time> - {nomeContexto}
    </h3>
    <h4 className="text-lg font-semibold">{versao.assunto}</h4>
    {versao.fonte_congelada?.igreja?.nome && <p>{versao.fonte_congelada.igreja.nome}</p>}
  </header>
}
