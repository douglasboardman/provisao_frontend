import type { OficialResumo } from '../api/oficiais'

export const rotulosOficio: Record<OficialResumo['tipo'], string> = {
  DIACONO: 'Diácono',
  PRESBITERO_REGENTE: 'Presbítero regente',
  PRESBITERO_DOCENTE: 'Presbítero docente',
}
