import { expect, it } from 'vitest'
import { dataHoraCivil, instantesNoFuso } from '../pages/secretaria/DataHoraIgreja'

it('preserva o dia civil da igreja antes e depois da meia-noite', () => {
  for (const civil of ['2026-12-04T23:30', '2026-12-05T00:30']) {
    const [iso] = instantesNoFuso(civil, 'America/Sao_Paulo')
    expect(dataHoraCivil(iso, 'America/Sao_Paulo')).toBe(civil)
    expect(iso.startsWith('2026-12-05')).toBe(true)
  }
})

it('distingue as duas ocorrências e rejeita um horário inexistente', () => {
  expect(instantesNoFuso('2026-03-08T02:30', 'America/New_York')).toEqual([])
  expect(instantesNoFuso('2026-11-01T01:30', 'America/New_York')).toEqual(['2026-11-01T05:30:00.000Z','2026-11-01T06:30:00.000Z'])
})
