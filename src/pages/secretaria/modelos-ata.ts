import type { ContextoSecretaria, ModeloDocumento } from '../../api/secretaria'

export function modelosDeAtaParaReuniao(modelos: ModeloDocumento[], contexto: ContextoSecretaria) {
  return modelos.flatMap(modelo => {
    if (modelo.estado === 'EM_EDICAO' || (modelo.permissoes && !modelo.permissoes.criar && !modelo.permissoes.preparar)) return []
    const numero = Math.max(...modelo.versoes.map(versao => versao.numero))
    const vigente = modelo.versoes.find(v => v.numero === numero)
    if (vigente?.tipo !== 'ATA' || (contexto.editor_pagina === false && vigente.configuracao.composicao_padrao)) return []
    return [{ ...vigente, nome: modelo.nome }]
  })
}
