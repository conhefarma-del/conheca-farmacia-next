"use client";

import { useContext, useMemo } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LangContext } from "@/lib/contexts";
import { getFlockhartEvidence } from "@/lib/targets/flockhart-evidence";
import SaveWithNotes from "@/components/ui/SaveWithNotes";

/**
 * splitListCount — conta os itens de uma lista editorial do alvo
 * (substrates_pt/inhibitors_pt/inducers_pt) com a mesma normalização de
 * lib/targets/derive.js, para o contador do título da secção bater certo
 * com os cards da listagem /alvos (getTargetDrugCounts).
 */
const COUNT_RESERVED = new Set([
  "substratos", "substrates", "inibidores", "inhibitors", "indutores", "inducers",
  "lista", "em", "revisão", "revisao", "não", "nao", "aplicável", "aplicavel",
  "aplicável", "nenhum", "nenhuma", "não aplicável", "nao aplicavel",
]);

function splitListCount(text) {
  if (!text) return 0;
  return String(text)
    .replace(/^[^:]*:/, "")
    .split(/[,;]/)
    .map((item) =>
      item
        .replace(/\([^)]*\)/g, " ")
        .replace(/[^a-z0-9\s]/gi, " ")
        .replace(/\s+/g, " ")
        .trim()
    )
    .filter((item) => item && !COUNT_RESERVED.has(item.toLowerCase())).length;
}

/**
 * PillList — lista editorial do alvo como "pill cloud": um chip por fármaco.
 *  - Fármaco existente na BD (match por nome/alias) → chip clicável que
 *    navega para /medicamento/[slug] (match por nome + aliases)
 *  - Restantes nomes → chip não-clicável
 *  - Evidência Flockhart: pontinho colorido por chip — forte (#ff6c23) e
 *    moderada (#006171) — com legenda por secção.
 */
function PillList({ text, drugs = [], lang, targetSlug, role }) {
  const { t } = useContext(LangContext);

  // 1. Dividir a lista em itens (mesma normalização de derive.splitList)
  const items = useMemo(() => {
    if (!text) return [];
    return String(text)
      .replace(/^[^:]*:/, "")
      .split(/[,;]/)
      .map((item) => item.replace(/\s+/g, " ").trim().replace(/\.$/, ""))
      .filter(Boolean);
  }, [text]);

  // 2. Classificar cada item: é fármaco da BD? Tem nota de evidência?
  const classified = useMemo(() => {
    const byLower = new Map();
    (drugs || []).forEach((d) => {
      [d.name, ...(d.aliases || [])].forEach((n) => {
        if (n && !byLower.has(n.toLowerCase())) byLower.set(n.toLowerCase(), d);
      });
    });
    return items.map((raw) => {
      // Notas entre parênteses não impedem o match ("amlodipina (3A5)")
      const core = raw.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
      const drug =
        byLower.get(core.toLowerCase()) ||
        byLower.get(raw.toLowerCase()) ||
        null;
      // Evidência Flockhart (só alvos CYP, papéis substrate/inhibitor):
      // 'strong' | 'moderate' | null — colore o pontinho do chip
      const evidence = getFlockhartEvidence(targetSlug, role, core);
      return { raw, core, drug, evidence };
    });
  }, [items, drugs]);

  if (classified.length === 0) return null;

  const hasEvidence = classified.some((it) => it.evidence);

  return (
    <div>
      <div className="alvo-pill-cloud">
        {classified.map((it, i) => {
          const evClass =
            it.evidence === "strong"
              ? " ev-strong"
              : it.evidence === "moderate"
                ? " ev-moderate"
                : "";
          const dot =
            it.evidence ? (
              <span className={`alvo-ev-dot${evClass}`} aria-hidden="true" />
            ) : null;
          return it.drug ? (
            <Link
              key={i}
              href={`/${lang}/${lang === "pt" ? "medicamento" : "medicine"}/${it.drug.slug}`}
              className={`alvo-pill alvo-pill-link${evClass}`}
              title={
                it.evidence
                  ? t(`alvos_page.evidencia_${it.evidence === "strong" ? "forte" : "moderada"}`)
                  : undefined
              }
            >
              {dot}
              {it.raw}
            </Link>
          ) : (
            <span key={i} className={`alvo-pill${evClass}`} title={
              it.evidence
                ? t(`alvos_page.evidencia_${it.evidence === "strong" ? "forte" : "moderada"}`)
                : undefined
            }>
              {dot}
              {it.raw}
            </span>
          );
        })}
      </div>
      {hasEvidence && (
        <div className="alvo-pill-legend">
          <span>
            <span className="alvo-ev-dot ev-strong" aria-hidden="true" />
            {t("alvos_page.evidencia_forte")}
          </span>
          <span>
            <span className="alvo-ev-dot ev-moderate" aria-hidden="true" />
            {t("alvos_page.evidencia_moderada")}
          </span>
        </div>
      )}
    </div>
  );
}

export default function AlvoDetailClient({ lang, target, drugs = [] }) {
  const { t } = useContext(LangContext);

  const typeLabel = t(`alvos_page.tipo_${target.targetType}`);

  // Explicação em duas colunas (topo da opção B).
  const proseSections = [
    { key: "whatIs", title: t("alvos_page.o_que_e"), text: target.whatIs },
    { key: "role", title: t("alvos_page.papel_interacoes"), text: target.role },
  ].filter((section) => section.text);

  // Painel de papéis em três colunas (opção B).
  const roleCards = [
    {
      key: "substrates",
      title: t("alvos_page.substratos"),
      text: target.substrates,
      count: splitListCount(target.substrates),
      role: "substrate",
    },
    {
      key: "inhibitors",
      title: t("alvos_page.inibidores"),
      text: target.inhibitors,
      count: splitListCount(target.inhibitors),
      role: "inhibitor",
    },
    {
      key: "inducers",
      title: t("alvos_page.indutores"),
      text: target.inducers,
      count: splitListCount(target.inducers),
      role: "inducer",
    },
  ].filter((card) => card.text);

  return (
    <div className="alvo-detail-page">
      <div className="container-center">
        <Link href={`/${lang}/alvos`} className="alvo-detail-back">
          <ArrowLeft size={16} aria-hidden="true" />
          {t("alvos_page.voltar")}
        </Link>

        <header className="alvo-detail-hero">
          <div className="alvo-hero-row">
            <div className="alvo-hero-main">
              <span className={`alvo-badge alvo-badge-${target.targetType}`}>
                {typeLabel}
              </span>
              <h1 className="alvo-detail-title">{target.name}</h1>
              {target.fullName && (
                <p className="alvo-detail-fullname">{target.fullName}</p>
              )}
              {target.aliases && target.aliases.length > 0 && (
                <p className="alvo-detail-aliases">
                  {t("alvos_page.tambem_conhecido")}: {target.aliases.join(", ")}
                </p>
              )}
            </div>
            <div className="alvo-hero-save">
              <SaveWithNotes
                itemType="molecular_target"
                itemId={target.id}
                itemSlug={target.slug || ""}
                itemName={target.name}
                itemSubtitle={target.fullName || ""}
                lang={lang}
              />
            </div>
          </div>
        </header>

        {proseSections.length > 0 && (
          <div className={`alvo-prose-grid${proseSections.length === 1 ? " is-single" : ""}`}>
            {proseSections.map((section) => (
              <section key={section.key} className="alvo-prose-block">
                <h2 className="alvo-prose-title">{section.title}</h2>
                <p>{section.text}</p>
              </section>
            ))}
          </div>
        )}

        {roleCards.length > 0 && (
          <div className="alvo-roles-grid">
            {roleCards.map((card) => (
              <section key={card.key} className="alvo-role-card">
                <div className="alvo-role-head">
                  <h2>{card.title}</h2>
                  {card.count > 0 && (
                    <span className="alvo-list-count">{card.count}</span>
                  )}
                </div>
                <div className="alvo-role-body">
                  <PillList
                    text={card.text}
                    drugs={drugs}
                    lang={lang}
                    targetSlug={target.slug}
                    role={card.role}
                  />
                </div>
              </section>
            ))}
          </div>
        )}

        {target.clinicalNotes && (
          <section className="alvo-notes-card">
            <h2 className="alvo-sub-title">{t("alvos_page.notas_clinicas")}</h2>
            <p>{target.clinicalNotes}</p>
          </section>
        )}

        {target.source && (
          <aside className="alvo-source-block">
            <h2 className="alvo-sub-title">{t("alvos_page.fonte")}</h2>
            <p>{target.source}</p>
          </aside>
        )}
      </div>
    </div>
  );
}
