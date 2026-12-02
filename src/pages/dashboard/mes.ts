const formatarMes = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' })
export const mesCurto = (mes: string) => formatarMes.format(new Date(mes + '-01T00:00:00Z')).replace('. de ', '/')
