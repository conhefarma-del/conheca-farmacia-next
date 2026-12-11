'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { Bookmark, CalendarCheck2, FileCheck2, UserPlus, X, ArrowRight } from 'lucide-react'

/**
 * Recomendação de conta na página de inscrição (visitantes sem sessão).
 *
 * Não bloqueia a inscrição: quem quiser continua sem conta e pode criá-la
 * mais tarde com o mesmo email — `signupHref` leva `?next=` de volta a esta
 * página, para o regresso acontecer logo a seguir à criação da conta.
 */
export default function InscricaoContaNudge({ open, onClose, signupHref, t }) {
  useEffect(() => {
    if (!open) return
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', handleKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = previousOverflow
    }
  }, [open, onClose])

  if (!open) return null

  const benefits = [
    { icon: CalendarCheck2, title: t('inscricao.nudge_manage_title'), text: t('inscricao.nudge_manage_text') },
    { icon: FileCheck2, title: t('inscricao.nudge_receipt_title'), text: t('inscricao.nudge_receipt_text') },
    { icon: Bookmark, title: t('inscricao.nudge_saved_title'), text: t('inscricao.nudge_saved_text') },
  ]

  return (
    <div
      data-pdf-hide
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4 bg-brand-deep/50 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose?.() }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="conta-nudge-title"
        className="w-full max-w-lg rounded-2xl bg-brand-card border border-brand-divider shadow-2xl overflow-hidden"
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-accent/10 text-brand-accent">
              <UserPlus size={22} />
            </div>
            <h2 id="conta-nudge-title" className="text-lg sm:text-xl font-bold leading-snug text-brand-deep">
              {t('inscricao.nudge_title')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('inscricao.nudge_close')}
            className="shrink-0 text-brand-deep/40 transition-colors hover:text-brand-deep"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-6 pb-6 pt-4">
          <p className="mb-5 text-sm leading-relaxed text-brand-deep/60">
            {t('inscricao.nudge_intro')}
          </p>

          <ul className="mb-6 space-y-3">
            {benefits.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3">
                <Icon size={18} className="mt-0.5 shrink-0 text-brand-accent" />
                <p className="text-sm leading-relaxed text-brand-deep/70">
                  <span className="font-semibold text-brand-deep">{title}</span> — {text}
                </p>
              </li>
            ))}
          </ul>

          <Link href={signupHref} className="btn btn-primary inline-flex w-full items-center justify-center gap-2">
            {t('inscricao.nudge_create')}
            <ArrowRight size={17} />
          </Link>

          <button
            type="button"
            onClick={onClose}
            className="mt-2 w-full py-2 text-sm font-medium text-brand-deep/60 transition-colors hover:text-brand-deep"
          >
            {t('inscricao.nudge_continue')}
          </button>

          <p className="mt-2 text-center text-xs leading-relaxed text-brand-deep/45">
            {t('inscricao.nudge_note')}
          </p>
        </div>
      </div>
    </div>
  )
}
