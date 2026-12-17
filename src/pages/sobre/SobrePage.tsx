import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Mail, ExternalLink, ArrowLeft } from 'lucide-react'
import { apiClient } from '../../api/client'
import { AuthCard } from '../../components/layout/AuthCard'

export function SobrePage() {
  const [version, setVersion] = useState<string | null>(null)

  useEffect(() => {
    apiClient
      .get<{ version: string }>('version')
      .then((data) => setVersion(data.version))
      .catch(() => setVersion(null))
  }, [])

  return (
    <AuthCard title="Sobre o ProVisão">
      <div
        className="flex flex-col gap-4 overflow-y-auto text-sm text-muted-foreground"
        style={{ maxHeight: '65vh' }}
      >
        <p className="font-semibold text-foreground">
          ProVisão — Gestão Eclesiástica Especializada para Igrejas Presbiterianas.
        </p>
        <p>
          Aplicação para Gestão Administrativa e Financeira de Igrejas que fornece
          módulos de Secretaria, para gestão completa de rol de membros normatizado
          a partir da Constituição da IPB; módulo financeiro, para controle e registro
          de lançamentos financeiros mensais da igreja com atribuição de comprovantes
          e emissão de balancetes e relatórios diversos; Módulo de auditoria, para
          Comissão de Exame de Contas e outras ferramentas relacionadas a Administração
          de igrejas Presbiterianas do Brasil.
        </p>

        <hr className="border-border" />

        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Desenvolvedor
          </p>
          <p className="mb-2 font-semibold text-foreground">
            Douglas Ricardo Boardman dos Reis
          </p>
          <div className="flex flex-col gap-2">
            <a
              href="mailto:douglas.boardman@gmail.com"
              className="flex items-center gap-2 text-muted-foreground transition-colors hover:text-primary"
            >
              <Mail size={14} />
              douglas.boardman@gmail.com
            </a>
            <a
              href="https://github.com/douglasboardman"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-muted-foreground transition-colors hover:text-primary"
            >
              <ExternalLink size={14} />
              github.com/douglasboardman
            </a>
          </div>
        </div>

        <hr className="border-border" />

        <p className="text-xs text-muted-foreground">
          Versão {version ? `v${version}` : '—'}
        </p>

        <Link
          to="/login"
          className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft size={14} />
          Voltar ao login
        </Link>
      </div>
    </AuthCard>
  )
}
