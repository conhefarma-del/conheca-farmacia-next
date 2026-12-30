'use client'

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin } from 'lucide-react'
import { LangContext } from '@/lib/contexts'
import { getSectionHref } from '@/lib/i18n-routes'
import { formatEventType } from '@/lib/utils/event-type'
import HeroAnimated from '@/components/home/HeroAnimated'

const AUTOPLAY_MS = 5000

function formatEventDate(dateStr, lang) {
  if (!dateStr) return ''
  const d = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString(lang === 'en' ? 'en-GB' : 'pt-PT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function dateBadgeParts(dateStr, lang) {
  if (!dateStr) return null
  const d = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(d.getTime())) return null
  return {
    day: String(d.getDate()).padStart(2, '0'),
    month: d
      .toLocaleDateString(lang === 'en' ? 'en-GB' : 'pt-PT', { month: 'short' })
      .replace('.', '')
      .toUpperCase(),
    year: d.getFullYear(),
  }
}

/**
 * Hero da homepage com evento(s) em destaque — variante B (carrossel).
 *
 * Slide 1..N: eventos com `hero_featured_langs` (ordem por `hero_order`).
 * Último slide: Hero institucional atual (título, subtítulo, CTA, HeroAnimated).
 *
 * Regras (fechadas com o utilizador 2026-12-23):
 *   - auto-avanço a cada 5 s, mesmo com o rato por cima;
 *   - repete em ciclo;
 *   - botões: "Inscrever-me" quando `registrationEnabled`; senão
 *     "Inscrições em breve" (não clicável) — muda quando o admin abre as inscrições;
 *   - "Ver detalhes" leva à página do evento;
 *   - mostra a capacidade total, não as vagas em tempo real;
 *   - imagem acima do texto em ecrãs pequenos; setas + dots mantidos.
 */
export default function HeroShowcase({ events = [], lang = 'pt' }) {
  const { t } = useContext(LangContext)
  const reduceMotion = useReducedMotion()
  const total = events.length + 1
  const [index, setIndex] = useState(0)
  const rootRef = useRef(null)
  const inViewRef = useRef(true)

  const goTo = useCallback(
    (i) => setIndex(((i % total) + total) % total),
    [total]
  )
  const prev = useCallback(() => goTo(index - 1), [goTo, index])
  const next = useCallback(() => goTo(index + 1), [goTo, index])

  // Pausa o auto-avanço quando o Hero sai do ecrã (o intervalo continua
  // mas não muda de slide). Não pausa com o rato por cima (regra 3).
  useEffect(() => {
    const el = rootRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) inViewRef.current = entry.isIntersecting
      },
      { threshold: 0 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (reduceMotion || total < 2) return
    const id = setInterval(() => {
      if (document.hidden || !inViewRef.current) return
      setIndex((i) => (i + 1) % total)
    }, AUTOPLAY_MS)
    return () => clearInterval(id)
    // `index` reinicia o temporizador após cada mudança manual ou automática.
  }, [reduceMotion, total, index])

  const slides = useMemo(
    () => [
      ...events.map((event) => ({ kind: 'event', event })),
      { kind: 'institutional' },
    ],
    [events]
  )

  const labelFor = (i) => {
    if (i < events.length) {
      const base = t('hero.tab_featured') || 'Evento em destaque'
      return events.length > 1 ? `${base} ${i + 1}` : base
    }
    return t('hero.tab_institutional') || 'Conheça Farmácia'
  }

  const trackTransition = reduceMotion
    ? { duration: 0 }
    : { type: 'spring', stiffness: 240, damping: 30, mass: 0.9 }

  return (
    <div
      ref={rootRef}
      className="hf-carousel"
      id="inicio"
      role="group"
      aria-roledescription="carousel"
      aria-label={t('hero.carousel_label') || 'Destaques da página inicial'}
    >
      <div className="hf-tag" role="tablist" aria-label={t('hero.carousel_label') || 'Destaques da página inicial'}>
        {slides.map((slide, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-current={i === index ? 'true' : undefined}
            onClick={() => goTo(i)}
          >
            {labelFor(i)}
          </button>
        ))}
      </div>

      <div className="hf-viewport">
        <motion.div
          className="hf-track"
          animate={{ x: `${-index * 100}%` }}
          transition={trackTransition}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.12}
          onDragEnd={(_, info) => {
            const power = info.offset.x + info.velocity.x * 0.2
            if (power < -60) next()
            else if (power > 60) prev()
          }}
        >
          {slides.map((slide, i) => {
            const active = i === index
            if (slide.kind === 'institutional') {
              return (
                <div
                  key="institutional"
                  className="hf-slide"
                  role="tabpanel"
                  aria-roledescription="slide"
                  aria-label={`${i + 1} / ${total}`}
                  inert={!active}
                >
                  <section className="hero" aria-label={t('hero.animated_label') || 'Serviços principais'}>
                    <div className="hero-container">
                      <div className="hero-content">
                        {events.length > 0 ? (
                          <h2 className="hero-title">{t('hero.title')}</h2>
                        ) : (
                          <h1 className="hero-title">{t('hero.title')}</h1>
                        )}
                        <p className="hero-subtitle">{t('hero.subtitle')}</p>
                        <div className="hero-actions">
                          <a
                            href="https://wa.me/244925696002?text=Olá,%20Conheça%20Farmácia"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-primary"
                          >
                            {t('hero.cta')}
                          </a>
                        </div>
                      </div>
                      <HeroAnimated />
                    </div>
                  </section>
                </div>
              )
            }

            const { event } = slide
            const detailHref = `${getSectionHref(lang, 'eventos')}/${event.slug}`
            const registerHref = `${getSectionHref(lang, 'inscricao')}?eventoId=${event.id}`
            const registrationOpen = event.registrationEnabled !== false
            const { icon: TypeIcon, label: typeLabel } = formatEventType(event.type, t)
            const dateLabel = formatEventDate(event.date, lang)
            const badge = dateBadgeParts(event.date, lang)
            const timeLabel = event.time
              ? event.endTime
                ? `${event.time} — ${event.endTime}`
                : event.time
              : null
            const TitleTag = i === 0 ? 'h1' : 'h2'

            return (
              <div
                key={event.id || event.slug}
                className="hf-slide"
                role="tabpanel"
                aria-roledescription="slide"
                aria-label={`${i + 1} / ${total}`}
                inert={!active}
              >
                <section className="hero" aria-label={event.title}>
                  <div className="hero-container">
                    <div className="hero-content hf-content">
                      <span className="hf-eyebrow">
                        <span className="hf-dot" aria-hidden="true" />
                        {t('hero.eyebrow') || 'Evento em destaque'}
                      </span>
                      <TitleTag className="hf-title">{event.title}</TitleTag>
                      {event.excerpt && <p className="hf-excerpt">{event.excerpt}</p>}

                      <div className="hf-meta">
                        <span className="hf-chip hf-chip--type">
                          {TypeIcon && <TypeIcon size={16} aria-hidden="true" />}
                          {typeLabel}
                        </span>
                        {dateLabel && (
                          <span className="hf-chip">
                            <CalendarDays size={16} aria-hidden="true" />
                            {dateLabel}
                          </span>
                        )}
                        {timeLabel && (
                          <span className="hf-chip hf-chip--time">
                            <Clock size={16} aria-hidden="true" />
                            {timeLabel}
                          </span>
                        )}
                        {event.location && (
                          <span className="hf-chip">
                            <MapPin size={16} aria-hidden="true" />
                            {event.location}
                          </span>
                        )}
                      </div>

                      <div className="hf-actions">
                        {registrationOpen ? (
                          <Link href={registerHref} className="btn btn-primary btn-lg">
                            {t('evento_detail.register_btn') || 'Inscrever-me'}
                          </Link>
                        ) : (
                          <span className="btn btn-primary btn-lg hf-btn-soon" aria-disabled="true">
                            {t('hero.register_soon') || 'Inscrições em breve'}
                          </span>
                        )}
                        <Link href={detailHref} className="btn btn-lg hf-btn-outline">
                          {t('hero.view_details') || 'Ver detalhes do evento'}
                        </Link>
                      </div>

                      {event.capacity ? (
                        <p className="hf-note">
                          {t('hero.capacity') || 'Capacidade'}: {event.capacity}
                        </p>
                      ) : null}
                    </div>

                    {event.image && (
                      <div className="hf-visual">
                        <div className="hf-frame">
                          <Image
                            src={event.image}
                            alt={event.title}
                            width={1200}
                            height={676}
                            sizes="(max-width: 1023px) 100vw, 640px"
                            className="hf-image"
                            priority={i === 0}
                          />
                        </div>
                        {badge && (
                          <div className="hf-datebadge" aria-hidden="true">
                            <span className="hf-datebadge-day">{badge.day}</span>
                            <span className="hf-datebadge-month">
                              {badge.month} {badge.year}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )
          })}
        </motion.div>
      </div>

      <div className="hf-controls">
        <div className="hf-pill">
          <button type="button" className="hf-arrow" onClick={prev} aria-label={t('hero.prev') || 'Slide anterior'}>
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <div className="hf-dots" role="tablist" aria-label={t('hero.carousel_label') || 'Destaques da página inicial'}>
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-current={i === index ? 'true' : undefined}
                aria-label={labelFor(i)}
                onClick={() => goTo(i)}
              />
            ))}
          </div>
          <button type="button" className="hf-arrow" onClick={next} aria-label={t('hero.next') || 'Próximo slide'}>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}
