"use client";

import { useContext, useMemo } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Pill } from "lucide-react";
import { LangContext } from "@/lib/contexts";
import SaveWithNotes from "@/components/ui/SaveWithNotes";
import { getAtcGroupName } from "@/lib/atc-groups";

export default function ClassDetailClient({ lang, cls }) {
  const { t } = useContext(LangContext);
  const basePath = `/${lang}/classes`;
  const medsBase = `/${lang}/${lang === "pt" ? "medicamento" : "medicine"}`;

  // Agrupar fármacos pelos 4 primeiros caracteres do código ATC
  const groups = useMemo(() => {
    const map = new Map();
    (cls.drugs || []).forEach((drug) => {
      const code = (drug.atcCode || "").slice(0, 4);
      const key = code || "SEM";
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(drug);
    });
    return [...map.entries()].sort(([a], [b]) => {
      if (a === "SEM") return 1;
      if (b === "SEM") return -1;
      return a.localeCompare(b);
    });
  }, [cls.drugs]);

  const groupLabel = (code) => {
    if (code === "SEM") return t("classes_page.sem_atc");
    return getAtcGroupName(code, lang) || t("classes_page.atc_group_fallback", { code });
  };

  const section = (cls.atcPrefix || "").slice(0, 1);
  const related = cls.related || [];
  const hasPager = cls.prev || cls.next;

  return (
    <div className="medicamentos-page">
      {/* Hero — mantém dimensão e fonte atuais */}
      <section className="events-hero">
        <div className="container-center">
          <div className="text-center py-12 md:py-16">
            <p className="text-center mb-4">
              <Link href={basePath} className="medicamento-back-link">
                <ArrowLeft size={14} aria-hidden="true" />
                {t("classes_page.voltar")}
              </Link>
            </p>
            <div className="flex items-center justify-center gap-3 mb-4">
              <h1 className="text-5xl md:text-7xl font-bold text-brand-deep break-words">
                {cls.name}
              </h1>
            </div>

            <div className="save-title-row save-title-row--center">
              <SaveWithNotes
                itemType="drug_class"
                itemId={cls.id}
                itemSlug={cls.slug || ""}
                itemName={cls.name}
                itemSubtitle={cls.atcPrefix || ""}
                lang={lang}
              />
            </div>
            {cls.atcPrefix && (
              <p className="text-center text-sm text-gray-500 dark:text-gray-400 mb-2 font-mono">
                ATC: {cls.atcPrefix}
              </p>
            )}
            <p className="hero-subtitle text-center">
              {t("classes_page.drug_count", { count: cls.drugs.length })}
            </p>
          </div>
        </div>
      </section>

      <div className="container-center class-detail-body">
        {/* Descrição: O que são */}
        {cls.description && (
          <section className="medicamento-section">
            <h2 className="medicamento-section-title">
              <Pill size={18} aria-hidden="true" />
              {t("classes_page.o_que_sao")}
            </h2>
            <p className="medicamento-text">{cls.description}</p>
          </section>
        )}

        {/* Lista de fármacos agrupada por ATC */}
        {cls.drugs.length > 0 && (
          <section className="medicamento-section">
            <div className="class-section-head">
              <h2>{t("classes_page.farmacos_da_classe")}</h2>
              <span className="class-section-note">{t("classes_page.farmacos_nota")}</span>
            </div>
            {groups.map(([code, list]) => (
              <div key={code} className="class-atc-group">
                <div className="class-atc-head">
                  {code !== "SEM" && <span className="class-atc-code">{code}</span>}
                  <span className="class-atc-name">{groupLabel(code)}</span>
                  <span className="class-atc-count">
                    {t("classes_page.drug_count", { count: list.length })}
                  </span>
                </div>
                <div className="class-drug-grid">
                  {list.map((drug) => (
                    <Link
                      key={drug.slug}
                      href={`${medsBase}/${drug.slug}`}
                      className="class-drug-card"
                    >
                      <span className="class-drug-name">{drug.name}</span>
                      {drug.atcCode && (
                        <span className="class-drug-atc">{drug.atcCode}</span>
                      )}
                      <span className="class-drug-go" aria-hidden="true">
                        <ArrowUpRight size={14} />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}

        {cls.drugs.length === 0 && (
          <div className="results-empty">
            <p>{t("classes_page.sem_farmacos")}</p>
          </div>
        )}

        {/* Outras classes da mesma secção ATC */}
        {related.length > 0 && (
          <section className="medicamento-section">
            <div className="class-section-head">
              <h2>{t("classes_page.related_title")}</h2>
              <span className="class-section-note">{t("classes_page.related_note")}</span>
            </div>
            <div className="class-related-grid">
              {related.map((rel) => (
                <Link
                  key={rel.slug}
                  href={`${basePath}/${rel.slug}`}
                  className="class-related-card"
                >
                  {rel.atcPrefix && <span className="class-related-atc">{rel.atcPrefix}</span>}
                  <span className="class-related-name">{rel.name}</span>
                  <span className="class-related-count">
                    {t("classes_page.drug_count", { count: rel.drugCount })}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Atalhos de estudo */}
        <section className="class-study-strip" aria-label={t("classes_page.study_title")}>
          <div className="class-study-copy">
            <h2>{t("classes_page.study_title")}</h2>
            <p>{t("classes_page.study_desc")}</p>
          </div>
          <div className="class-study-actions">
            <Link href={`/${lang}/quiz/nivel-facil`} className="class-study-btn">
              {t("classes_page.study_quiz")}
            </Link>
            <Link href={`/${lang}/comparar`} className="class-study-btn">
              {t("classes_page.study_compare")}
            </Link>
          </div>
        </section>

        {/* Navegação entre classes */}
        {hasPager && (
          <nav className="class-pager" aria-label={t("classes_page.related_note")}>
            {cls.prev ? (
              <Link href={`${basePath}/${cls.prev.slug}`}>
                <span className="class-pager-dir">← {t("classes_page.pager_prev")}</span>
                <span className="class-pager-name">{cls.prev.name}</span>
              </Link>
            ) : (
              <span />
            )}
            {cls.next ? (
              <Link href={`${basePath}/${cls.next.slug}`} className="next">
                <span className="class-pager-dir">{t("classes_page.pager_next")} →</span>
                <span className="class-pager-name">{cls.next.name}</span>
              </Link>
            ) : null}
          </nav>
        )}
      </div>
    </div>
  );
}
