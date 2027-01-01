export default function Loading() {
  return (
    <div className="cmp-page" aria-busy="true" aria-live="polite">
      {/* Hero — mesma estrutura do comparador */}
      <section className="events-hero">
        <div className="container-center">
          <div className="text-center py-12 md:py-16">
            <div className="cmp-skel cmp-skel-title mx-auto mb-6" />
            <div className="cmp-skel cmp-skel-subtitle mx-auto" />
          </div>
        </div>
      </section>

      <div className="container-center cmp-body">
        {/* Tabs de modo */}
        <div className="cmp-mode-tabs-wrap">
          <div className="cmp-skel cmp-skel-tabs" />
        </div>

        {/* Picker + classes disponíveis */}
        <section className="cmp-picker">
          <div className="cmp-picker-row">
            <div className="cmp-skel cmp-skel-chips" />
            <div className="cmp-skel cmp-skel-search" />
          </div>

          <div className="cmp-classes">
            <div className="cmp-skel cmp-skel-label" />
            <div className="cmp-class-chips">
              {[150, 120, 170, 135, 160, 125].map((w, i) => (
                <div
                  key={i}
                  className="cmp-skel cmp-skel-chip"
                  style={{ width: w }}
                />
              ))}
            </div>
          </div>

          <div className="cmp-skel cmp-skel-hint" />
        </section>

        {/* Toolbar: legenda + só diferenças */}
        <div className="cmp-toolbar">
          <div className="cmp-legend">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="cmp-skel cmp-skel-badge" />
            ))}
          </div>
          <div className="cmp-skel cmp-skel-toggle" />
        </div>

        {/* Estado vazio / cartões */}
        <div className="cmp-empty-state cmp-skel-empty">
          <div className="cmp-skel cmp-skel-empty-line" />
        </div>

        {/* Fontes */}
        <div className="cmp-skel cmp-skel-sources" />

        {/* Aviso */}
        <div className="cmp-disclaimer">
          <div className="cmp-skel cmp-skel-disclaimer-line" />
        </div>
      </div>
    </div>
  )
}
