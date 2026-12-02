import { useQuery } from '@tanstack/react-query'
import { secretariaApi } from '../api/secretaria'
import { useAuthStore } from '../stores/auth'

export function useLocaisReuniao() {
  const usuario = useAuthStore(s => s.user)
  return useQuery({
    queryKey: ['secretaria', usuario?.igreja_id, usuario?.sub, 'locais'],
    queryFn: secretariaApi.locais,
    enabled: !!usuario,
  })
}
