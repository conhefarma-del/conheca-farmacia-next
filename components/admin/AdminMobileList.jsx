/**
 * AdminMobileList — peças partilhadas para listas em telemóvel.
 *
 * Padrão (design/cartoes-mobile, variante híbrida):
 *  - até 6 colunas → ficha aberta com os números no corpo;
 *  - mais de 6 → identidade e estado no cabeçalho, detalhe em <details>.
 *
 * A tabela continua a ser a única apresentação no desktop; estes
 * componentes só aparecem abaixo de 768 px (CSS em admin.css).
 * Nenhum deles tem estado: são markup, para poderem ser usados tanto em
 * Client como em Server Components.
 */

export function MobileCards({ label, children }) {
  return (
    <ul className="admin-mobile-list" aria-label={label}>
      {children}
    </ul>
  )
}

export function MobileCard({ children }) {
  return <li className="admin-mcard">{children}</li>
}

/** Cabeçalho: título + meta à esquerda, estado (chips) à direita. */
export function MobileCardHead({ title, meta, status }) {
  return (
    <div className="admin-mcard-head">
      <div style={{ minWidth: 0 }}>
        <h3 className="admin-mcard-title">{title}</h3>
        {meta ? <span className="admin-mcard-meta">{meta}</span> : null}
      </div>
      {status ? <div className="admin-mcard-chips">{status}</div> : null}
    </div>
  )
}

/** Até quatro números, na ordem da pergunta que se faz primeiro. */
export function MobileStats({ items = [] }) {
  if (items.length === 0) return null
  return (
    <dl className="admin-mcard-stats">
      {items.map((item) => (
        <div className="admin-mstat" key={item.label}>
          <dt>{item.label}</dt>
          <dd>{item.value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Detalhe que abre no lugar — as restantes colunas da tabela. */
export function MobileDetails({ label, children, defaultOpen = false }) {
  return (
    <details className="admin-mcard-details" open={defaultOpen}>
      <summary>{label}</summary>
      {children}
    </details>
  )
}

/** Acções secundárias e destrutivas, atrás do botão «…». */
export function MobileMenu({ children, label = 'Mais acções' }) {
  return (
    <details className="admin-mmenu">
      <summary aria-label={label} title={label}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="19" cy="12" r="1.7" />
        </svg>
      </summary>
      <div className="admin-mmenu-panel">{children}</div>
    </details>
  )
}
