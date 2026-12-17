import { useState, type ReactNode } from "react"
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react"
import type { PaginatedResponse } from "../../types/api"
import { cn } from "../../lib/utils"

export interface Column<T> {
  key: string
  header: ReactNode
  render?: (item: T) => ReactNode
  sortable?: boolean
  className?: string
}

interface DataTableProps<T> {
  columns: Column<T>[]
  data: T[]
  onRowClick?: (item: T) => void
  actions?: (item: T) => ReactNode
  keyExtractor: (item: T) => string | number
  pageSize?: number
  pageResetKey?: string
  registrosNoCelular?: boolean
  serverPagination?: {
    meta: PaginatedResponse<T>["meta"]
    onChange: (page: number, pageSize: number) => void
    pending?: boolean
  }
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100]

export function DataTable<T>({
  columns,
  data,
  onRowClick,
  actions,
  keyExtractor,
  pageSize: initialPageSize = 10,
  pageResetKey,
  registrosNoCelular = true,
  serverPagination,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc")
  const [currentPage, setCurrentPage] = useState(1)
  const [previousPageResetKey, setPreviousPageResetKey] = useState(pageResetKey)
  const [localPageSize, setLocalPageSize] = useState(initialPageSize)

  if (previousPageResetKey !== pageResetKey) {
    setPreviousPageResetKey(pageResetKey)
    setCurrentPage(1)
  }

  function handleSort(key: string) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"))
    } else {
      setSortKey(key)
      setSortDir("asc")
    }
  }

  const sorted = sortKey
    ? [...data].sort((a, b) => {
        const aVal = (a as Record<string, unknown>)[sortKey]
        const bVal = (b as Record<string, unknown>)[sortKey]
        const cmp = String(aVal ?? "").localeCompare(String(bVal ?? ""), "pt-BR")
        return sortDir === "asc" ? cmp : -cmp
      })
    : data

  const pageSize = serverPagination?.meta.per_page ?? localPageSize
  const total = serverPagination?.meta.total ?? sorted.length
  const totalPages = Math.max(1, serverPagination?.meta.total_pages ?? Math.ceil(total / pageSize))
  const safePage = serverPagination?.meta.page ?? Math.min(currentPage, totalPages)
  const start = (safePage - 1) * pageSize
  const paginatedData = serverPagination ? sorted : sorted.slice(start, start + pageSize)

  function goToPage(page: number) {
    if (serverPagination) serverPagination.onChange(page, pageSize)
    else setCurrentPage(page)
  }

  function handlePageSizeChange(newSize: number) {
    if (serverPagination) serverPagination.onChange(1, newSize)
    else {
      setLocalPageSize(newSize)
      setCurrentPage(1)
    }
  }

  const ordenaveis = registrosNoCelular ? columns.filter(col => col.sortable) : []

  function botaoOrdenar(col: Column<T>, className?: string) {
    return <button type="button" className={cn("flex items-center gap-1", className)} onClick={() => handleSort(col.key)}>
      {col.header}
      {sortKey === col.key && (sortDir === "asc" ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />)}
    </button>
  }

  return (
    <div className={cn("space-y-2", registrosNoCelular && "data-table-container")} aria-busy={serverPagination?.pending}>
      <div className={cn("tabela overflow-x-auto rounded-panel bg-card shadow-sm", registrosNoCelular && "relative")}>
        {ordenaveis.length > 0 && <div role="group" aria-label="Ordenar registros"
          className="data-table-ordenacao flex-wrap items-center gap-x-3 gap-y-1 border-b bg-muted/50 px-3 py-1 text-xs text-muted-foreground">
          <span>Ordenar por</span>
          {ordenaveis.map(col => <div key={col.key}>{botaoOrdenar(col, "min-h-9 rounded-md px-2 font-medium text-purple hover:bg-muted")}</div>)}
        </div>}
        <table role={registrosNoCelular ? "table" : undefined} className={cn("w-full text-sm", registrosNoCelular && "data-table-registros")}>
          <thead role={registrosNoCelular ? "rowgroup" : undefined}>
            <tr role={registrosNoCelular ? "row" : undefined} className="border-b-2 border-border bg-accent">
              {columns.map((col) => (
                <th
                  key={col.key}
                  role={registrosNoCelular ? "columnheader" : undefined}
                  className={cn("px-4 py-3 text-left font-semibold text-foreground", col.sortable && "cursor-pointer select-none hover:text-foreground", col.className)}
                  scope="col" aria-sort={col.sortable ? (sortKey !== col.key ? 'none' : sortDir === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  {col.sortable ? <>
                    {botaoOrdenar(col, registrosNoCelular ? "data-table-ordenar-coluna" : undefined)}
                    {registrosNoCelular && <span className="data-table-rotulo-coluna">{col.header}</span>}
                  </> : col.header}
                </th>
              ))}
              {actions && <th scope="col" role={registrosNoCelular ? "columnheader" : undefined}
                className="px-4 py-3 text-right font-semibold text-foreground">Ações</th>}
            </tr>
          </thead>
          <tbody role={registrosNoCelular ? "rowgroup" : undefined}>
            {paginatedData.map((item) => (
              <tr
                key={keyExtractor(item)}
                role={registrosNoCelular ? "row" : undefined}
                className={`border-b border-border last:border-0 transition-colors ${onRowClick ? "cursor-pointer hover:bg-accent" : ""}`}
                tabIndex={onRowClick ? 0 : undefined}
                onKeyDown={e => { if (onRowClick && e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onRowClick(item) } }}
                onClick={() => onRowClick?.(item)}
              >
                {columns.map((col) => {
                  const conteudo = col.render ? col.render(item) : String((item as Record<string, unknown>)[col.key] ?? "")
                  return <td key={col.key} role={registrosNoCelular ? "cell" : undefined}
                    data-label={registrosNoCelular && typeof col.header === "string" ? col.header : undefined}
                    className={cn("px-4 py-3", col.className)}>
                    {registrosNoCelular ? <div className="min-w-0 wrap-anywhere">{conteudo}</div> : conteudo}
                  </td>
                })}
                {actions && (
                  <td role={registrosNoCelular ? "cell" : undefined} data-label={registrosNoCelular ? "Ações" : undefined}
                    className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <div className={cn("flex justify-end gap-1", registrosNoCelular && "flex-wrap")}>{actions(item)}</div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data.length > 0 && (
        <div className="flex flex-wrap gap-2 items-center justify-between px-1 text-sm text-muted-foreground">
          <div className="flex flex-wrap items-center gap-2">
            <span>Registros por página:</span>
            <select
              aria-label="Registros por página"
              value={pageSize}
              onChange={(e) => handlePageSizeChange(Number(e.target.value))}
              disabled={serverPagination?.pending}
              className="h-8 rounded-md border border-border bg-background px-2 text-sm"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
            <span className="tabular-nums">
              {Math.min(start + 1, total)}–{Math.min(start + pageSize, total)} de {total}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              aria-label="Primeira página"
              onClick={() => goToPage(1)}
              disabled={serverPagination?.pending || safePage <= 1}
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-border bg-white hover:bg-secondary hover:text-primary disabled:opacity-40 disabled:pointer-events-none"
            >
              <ChevronsLeft size={16} />
            </button>
            <button
              aria-label="Página anterior"
              onClick={() => goToPage(safePage - 1)}
              disabled={serverPagination?.pending || safePage <= 1}
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-border bg-white hover:bg-secondary hover:text-primary disabled:opacity-40 disabled:pointer-events-none"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="px-3 tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              aria-label="Próxima página"
              onClick={() => goToPage(safePage + 1)}
              disabled={serverPagination?.pending || safePage >= totalPages}
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-border bg-white hover:bg-secondary hover:text-primary disabled:opacity-40 disabled:pointer-events-none"
            >
              <ChevronRight size={16} />
            </button>
            <button
              aria-label="Última página"
              onClick={() => goToPage(totalPages)}
              disabled={serverPagination?.pending || safePage >= totalPages}
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-border bg-white hover:bg-secondary hover:text-primary disabled:opacity-40 disabled:pointer-events-none"
            >
              <ChevronsRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
