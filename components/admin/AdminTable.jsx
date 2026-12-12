/**
 * AdminTable — peças do padrão único de tabela do painel.
 *
 * Sem estado e sem `'use client'`: pode ser usado em Server ou Client
 * Components. O estado (pesquisa, separador, página) continua na página.
 *
 * Estrutura:
 *   <Sheet>
 *     <SheetHead title subtitle> <SheetTools><SheetSearch /></SheetTools> </SheetHead>
 *     <SheetTabs items value onChange />
 *     <SheetBar count> <SheetSort /> </SheetBar>
 *     <table className="admin-dt" style={{ '--dt-cols': '…' }}> … </table>
 *     <SheetFoot count> <AdminPagination /> </SheetFoot>
 *   </Sheet>
 *
 * No telemóvel cada linha vira ficha. O rótulo de cada célula vem do
 * atributo `data-label` do <td> (ver `.admin-dt-cell::before`).
 */

/** A caixa única: cabeçalho, filtros, linhas e rodapé. */
export function Sheet({ children, className = '' }) {
  return <section className={`admin-sheet${className ? ' ' + className : ''}`}>{children}</section>
}

export function SheetHead({ title, subtitle, children }) {
  return (
    <div className="admin-sheet-head">
      <div>
        {title ? <h2 className="admin-sheet-title">{title}</h2> : null}
        {subtitle ? <p className="admin-sheet-sub">{subtitle}</p> : null}
      </div>
      {children ? <div className="admin-sheet-tools">{children}</div> : null}
    </div>
  )
}

/** Pesquisa com lupa. O ícone é decorativo. */
export function SheetSearch({ value, onChange, placeholder, label, onEnter }) {
  return (
    <label className="admin-sheet-search">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m21 21-4.3-4.3" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onEnter) {
            e.preventDefault()
            onEnter()
          }
        }}
        placeholder={placeholder}
        aria-label={label || placeholder}
      />
    </label>
  )
}

/**
 * Separadores com contagem.
 * `items`: [{ value, label, count }]. `count` opcional — se não houver
 * número real, não se inventa: fica sem contagem.
 */
export function SheetTabs({ label, items = [], value, onChange }) {
  return (
    <div className="admin-sheet-tabs" role="group" aria-label={label}>
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            type="button"
            className={`admin-sheet-tab${active ? ' is-active' : ''}`}
            aria-pressed={active}
            onClick={() => onChange(item.value)}
          >
            {item.label}
            {item.count !== undefined && item.count !== null ? <i>{item.count}</i> : null}
          </button>
        )
      })}
    </div>
  )
}

/** Linha secundária: contagem à esquerda, controlos à direita. */
export function SheetBar({ count, children }) {
  return (
    <div className="admin-sheet-bar">
      {count ? <span className="admin-sheet-count">{count}</span> : null}
      {children}
    </div>
  )
}

/** Select discreto da barra (ordenação, tempo). */
export function SheetSort({ value, onChange, label, options = [] }) {
  return (
    <label className="admin-sheet-sort">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Rodapé: contagem e paginação. */
export function SheetFoot({ count, children }) {
  return (
    <div className="admin-sheet-foot">
      {count ? <p className="admin-sheet-foot-count">{count}</p> : null}
      {children}
    </div>
  )
}

/** Lista sem resultados. */
export function SheetEmpty({ children }) {
  return <p className="admin-sheet-empty">{children}</p>
}

/**
 * Estado em ponto + palavra. `tone`: ok | draft | off | danger | warning.
 */
export function StatusDot({ tone = 'off', children }) {
  return (
    <span className={`admin-st admin-st-${tone}`}>
      <i aria-hidden="true" />
      {children}
    </span>
  )
}

/**
 * Barra de lotação — a coluna «Inscrições».
 * Sem capacidade definida mostra só as inscrições, sem barra.
 */
export function Lotacao({ inscritos = 0, capacidade, label }) {
  const total = Number(inscritos) || 0
  const cap = Number(capacidade) || 0
  const temCapacidade = cap > 0
  const pct = temCapacidade ? Math.min(100, Math.round((total / cap) * 100)) : 0
  // Quase cheio (90 %) fica âmbar; cheio ou acima também.
  const cheio = temCapacidade && pct >= 90

  return (
    <span
      className="admin-lotacao"
      title={label || (temCapacidade ? `${total} inscritos de ${cap}` : `${total} inscritos`)}
    >
      {temCapacidade ? (
        <span className="admin-lotacao-bar" aria-hidden="true">
          <span className={cheio ? 'is-cheio' : ''} style={{ width: `${pct}%` }} />
        </span>
      ) : null}
      <span className="admin-lotacao-num">
        {temCapacidade ? `${total}/${cap}` : total}
      </span>
    </span>
  )
}
