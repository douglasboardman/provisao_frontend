import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Lock, Eye, EyeOff } from 'lucide-react'
import { authApi } from '../../api/auth'
import { ApiRequestError } from '../../api/client'
import { AuthCard } from '../../components/layout/AuthCard'

const schema = z
  .object({
    nova_senha: z.string().min(8, 'A senha deve ter no mínimo 8 caracteres.'),
    confirmar_senha: z.string().min(1, 'Confirme sua senha.'),
  })
  .refine((d) => d.nova_senha === d.confirmar_senha, {
    message: 'As senhas não coincidem.',
    path: ['confirmar_senha'],
  })

type FormData = z.infer<typeof schema>

function PasswordInput({
  label,
  show,
  onToggle,
  ...inputProps
}: {
  label: string
  show: boolean
  onToggle: () => void
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative">
      <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <input
        {...inputProps}
        type={show ? 'text' : 'password'}
        aria-label={label} placeholder={label}
        className="w-full py-2 pl-10 pr-10 text-foreground"
      />
      <button
        type="button"
        aria-label={(show ? 'Ocultar ' : 'Mostrar ') + label}
        onClick={onToggle}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary"
      >
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  )
}

export function SetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showNova, setShowNova] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) })

  async function onSubmit(data: FormData) {
    setError(null)
    try {
      await authApi.setPassword({ token, nova_senha: data.nova_senha })
      setDone(true)
    } catch (err) {
      if (err instanceof ApiRequestError) setError(err.messages[0])
      else setError('Erro ao definir a senha.')
    }
  }

  if (!token) {
    return (
      <AuthCard title="Link Inválido">
        <p className="text-sm text-muted-foreground">
          Link inválido. Solicite um novo link de redefinição.
        </p>
        <div className="mt-6 text-center">
          <Link to="/forgot-password" className="text-sm text-primary hover:underline">
            Solicitar novo link
          </Link>
        </div>
      </AuthCard>
    )
  }

  if (done) {
    return (
      <AuthCard title="Senha Definida!">
        <p className="mb-6 text-sm text-muted-foreground">Sua senha foi definida com sucesso.</p>
        <div className="text-center">
          <Link to="/login" className="text-sm text-primary hover:underline">
            Ir para o login
          </Link>
        </div>
      </AuthCard>
    )
  }

  return (
    <AuthCard title="Defina sua senha">
      <p className="mb-6 text-sm text-muted-foreground">
        Escolha uma senha segura com no mínimo 8 caracteres.
      </p>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        {error && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-destructive">{error}</div>
        )}

        <div>
          <PasswordInput
            label="Nova senha"
            show={showNova}
            onToggle={() => setShowNova((v) => !v)}
            {...register('nova_senha')}
          />
          {errors.nova_senha && (
            <p className="mt-1 text-xs text-destructive">{errors.nova_senha.message}</p>
          )}
        </div>

        <div>
          <PasswordInput
            label="Confirmar senha"
            show={showConfirm}
            onToggle={() => setShowConfirm((v) => !v)}
            {...register('confirmar_senha')}
          />
          {errors.confirmar_senha && (
            <p className="mt-1 text-xs text-destructive">{errors.confirmar_senha.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="acesso-enviar mt-2 disabled:opacity-60"
        >
          {isSubmitting ? 'Salvando...' : 'Definir senha'}
        </button>
      </form>
    </AuthCard>
  )
}
