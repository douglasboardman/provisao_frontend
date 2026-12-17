import { useState } from 'react'
import { Link } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Mail } from 'lucide-react'
import { authApi } from '../../api/auth'
import { AuthCard } from '../../components/layout/AuthCard'
import { IgrejaSelect } from '../../components/shared/IgrejaSelect'

const schema = z.object({
  email_login: z.string().trim().email('Informe um e-mail válido.'),
  igreja_id: z.string().uuid('Selecione uma igreja.'),
})

type FormData = z.infer<typeof schema>

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState(false)

  const {
    register,
    handleSubmit,
    watch, setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema), defaultValues: { email_login: '', igreja_id: '' } })

  async function onSubmit(data: FormData) {
    setError(false)
    try { await authApi.forgotPassword(data); setSent(true) } catch { setError(true) }
  }

  if (sent) {
    return (
      <AuthCard title="E-mail Enviado">
        <p className="text-sm text-muted-foreground">
          Se o e-mail informado estiver cadastrado, você receberá um link para
          redefinir sua senha.
        </p>
        <div className="mt-6 text-center">
          <Link to="/login" className="text-sm text-primary hover:underline">
            Voltar ao login
          </Link>
        </div>
      </AuthCard>
    )
  }

  return (
    <AuthCard title="Esqueceu sua senha?">
      <p className="mb-6 text-sm text-muted-foreground">
        Informe seu e-mail para receber o link de redefinição.
      </p>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <IgrejaSelect value={watch('igreja_id')} onChange={(value) => setValue('igreja_id', value, { shouldValidate: true })} />
        {errors.igreja_id && <p className="text-xs text-destructive">{errors.igreja_id.message}</p>}
        {error && <p role="alert" className="text-sm text-foreground">Não foi possível enviar a solicitação. Tente novamente.</p>}
        <div>
          <div className="relative">
            <Mail
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              {...register('email_login')}
              placeholder="seu@email.com"
              className="w-full py-2 pl-10 pr-4 text-foreground"
            />
          </div>
          {errors.email_login && (
            <p className="mt-1 text-xs text-destructive">{errors.email_login.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="acesso-enviar mt-2 disabled:opacity-60"
        >
          {isSubmitting ? 'Enviando...' : 'Enviar link'}
        </button>

        <div className="text-center">
          <Link to="/login" className="text-sm text-primary hover:underline">
            Voltar ao login
          </Link>
        </div>
      </form>
    </AuthCard>
  )
}
