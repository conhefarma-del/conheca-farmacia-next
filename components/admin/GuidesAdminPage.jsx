'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Pencil, Trash2, RotateCcw, FolderOpen, XCircle, FolderTree } from 'lucide-react'
import {
  getAllGuideCourses,
  getGuideCourseDetail,
  archiveGuideCourse,
  restoreGuideCourse,
  deleteGuideCourse,
  deleteGuideDiscipline,
  deleteGuideUniversity,
} from '@/lib/actions/guides'
import GuideCursoForm from './GuideCursoForm'
import GuideDisciplinaForm from './GuideDisciplinaForm'
import GuideUniversidadeForm from './GuideUniversidadeForm'
import RowMenu from '@/components/admin/RowMenu'
import {
  Sheet,
  SheetHead,
  SheetTabs,
  SheetBar,
  SheetEmpty,
  SheetFoot,
  StatusDot,
} from '@/components/admin/AdminTable'

/**
 * Gestão hierárquica dos Guias de Estudo:
 * Cursos → Disciplinas → Livros/Recursos, numa caixa com separadores.
 * Cursos usam archive/restore; disciplinas/livros/recursos usam delete (CASCADE).
 */

function estadoDe(status, isArchived) {
  if (isArchived) return { tone: 'off', label: 'Arquivado' }
  if (status === 'published') return { tone: 'ok', label: 'Publicado' }
  return { tone: 'draft', label: 'Rascunho' }
}

export default function GuidesAdminPage({ lang, initialCourses, currentUserRole }) {
  const router = useRouter()
  const [courses, setCourses] = useState(initialCourses || [])
  const [tab, setTab] = useState('cursos')
  const [selectedCourse, setSelectedCourse] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [message, setMessage] = useState(null)

  // Course slide panel
  const [coursePanelOpen, setCoursePanelOpen] = useState(false)
  const [coursePanelRendered, setCoursePanelRendered] = useState(false)
  const [editingCourse, setEditingCourse] = useState(null)

  // Discipline slide panel
  const [discPanelOpen, setDiscPanelOpen] = useState(false)
  const [discPanelRendered, setDiscPanelRendered] = useState(false)
  const [editingDiscipline, setEditingDiscipline] = useState(null)

  // University slide panel
  const [univPanelOpen, setUnivPanelOpen] = useState(false)
  const [univPanelRendered, setUnivPanelRendered] = useState(false)
  const [editingUniversity, setEditingUniversity] = useState(null)

  const isSuper = currentUserRole === 'superadmin'

  const reloadCourses = useCallback(async () => {
    const list = await getAllGuideCourses()
    setCourses(list)
  }, [])

  const selectCourse = useCallback(async (course) => {
    setLoadingDetail(true)
    const detail = await getGuideCourseDetail(course.id)
    setSelectedCourse(detail)
    setLoadingDetail(false)
  }, [])

  const abrirCurso = useCallback(async (course) => {
    await selectCourse(course)
    setTab('disciplinas')
  }, [selectCourse])

  // --- Course panel open/close ---
  const openCoursePanel = useCallback((course = null) => {
    setEditingCourse(course)
    setCoursePanelRendered(true)
    requestAnimationFrame(() => setCoursePanelOpen(true))
  }, [])

  const closeCoursePanel = useCallback(() => {
    setCoursePanelOpen(false)
    setTimeout(() => {
      setCoursePanelRendered(false)
      setEditingCourse(null)
    }, 250)
  }, [])

  // --- Discipline panel open/close ---
  const openDiscPanel = useCallback((discipline = null) => {
    setEditingDiscipline(discipline)
    setDiscPanelRendered(true)
    requestAnimationFrame(() => setDiscPanelOpen(true))
  }, [])

  const closeDiscPanel = useCallback(() => {
    setDiscPanelOpen(false)
    setTimeout(() => {
      setDiscPanelRendered(false)
      setEditingDiscipline(null)
    }, 250)
  }, [])

  // --- University panel open/close ---
  const openUnivPanel = useCallback((universidade = null) => {
    setEditingUniversity(universidade)
    setUnivPanelRendered(true)
    requestAnimationFrame(() => setUnivPanelOpen(true))
  }, [])

  const closeUnivPanel = useCallback(() => {
    setUnivPanelOpen(false)
    setTimeout(() => {
      setUnivPanelRendered(false)
      setEditingUniversity(null)
    }, 250)
  }, [])

  // --- Course actions ---
  const handleCourseSaved = useCallback(async (result) => {
    if (result?.success) {
      setMessage(editingCourse ? 'Curso atualizado com sucesso!' : 'Curso criado com sucesso!')
      closeCoursePanel()
      await reloadCourses()
      router.refresh()
    }
  }, [editingCourse, closeCoursePanel, reloadCourses, router])

  const handleArchiveCourse = useCallback(async (course) => {
    const result = await archiveGuideCourse(course.id)
    setMessage(result.success ? `Curso "${course.name_pt}" arquivado.` : `Erro: ${result.error}`)
    await reloadCourses()
  }, [reloadCourses])

  const handleRestoreCourse = useCallback(async (course) => {
    const result = await restoreGuideCourse(course.id)
    setMessage(result.success ? `Curso "${course.name_pt}" restaurado.` : `Erro: ${result.error}`)
    await reloadCourses()
  }, [reloadCourses])

  const handleDeleteCourse = useCallback(async (course) => {
    if (!window.confirm(`Eliminar o curso "${course.name_pt}" e todas as suas disciplinas, livros e recursos? Esta ação é definitiva.`)) return
    const result = await deleteGuideCourse(course.id)
    setMessage(result.success ? `Curso "${course.name_pt}" eliminado.` : `Erro: ${result.error}`)
    if (selectedCourse?.id === course.id) setSelectedCourse(null)
    await reloadCourses()
  }, [selectedCourse, reloadCourses])

  // --- Discipline actions ---
  const handleDiscSaved = useCallback(async (result) => {
    if (result?.success) {
      setMessage(editingDiscipline ? 'Disciplina atualizada com sucesso!' : 'Disciplina criada com sucesso!')
      closeDiscPanel()
      if (selectedCourse) await selectCourse(selectedCourse)
      await reloadCourses()
    }
  }, [editingDiscipline, closeDiscPanel, selectedCourse, selectCourse, reloadCourses])

  const handleDeleteDiscipline = useCallback(async (discipline) => {
    if (!window.confirm(`Eliminar a disciplina "${discipline.name_pt}" e os seus livros/recursos? Esta ação é definitiva.`)) return
    const result = await deleteGuideDiscipline(discipline.id)
    setMessage(result.success ? `Disciplina "${discipline.name_pt}" eliminada.` : `Erro: ${result.error}`)
    if (selectedCourse) await selectCourse(selectedCourse)
    await reloadCourses()
  }, [selectedCourse, selectCourse, reloadCourses])

  // --- University actions ---
  const handleUnivSaved = useCallback(async (result) => {
    if (result?.success) {
      setMessage(editingUniversity ? 'Universidade atualizada com sucesso!' : 'Universidade adicionada com sucesso!')
      closeUnivPanel()
      if (selectedCourse) await selectCourse(selectedCourse)
    }
  }, [editingUniversity, closeUnivPanel, selectedCourse, selectCourse])

  const handleDeleteUniversity = useCallback(async (universidade) => {
    if (!window.confirm(`Remover a universidade "${universidade.name}" deste curso? Esta ação é definitiva.`)) return
    const result = await deleteGuideUniversity(universidade.id)
    setMessage(result.success ? `Universidade "${universidade.name}" removida.` : `Erro: ${result.error}`)
    if (selectedCourse) await selectCourse(selectedCourse)
  }, [selectedCourse, selectCourse])

  const disciplines = selectedCourse?.disciplines || []
  const universities = selectedCourse?.universities || []

  return (
    <div className="admin-guides">
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Guias de estudo</span>
          <h1 className="admin-page-title">Guias de Estudo</h1>
          <p className="admin-page-subtitle">
            Cursos de saúde com disciplinas, livros essenciais e recursos gratuitos.
          </p>
          <p className="admin-page-facts">
            <b>{courses.length}</b> cursos · {courses.reduce((s, c) => s + (c.disciplineCount || 0), 0)} disciplinas
            {selectedCourse ? ` · ${selectedCourse.name_pt} selecionado` : ''}
          </p>
        </div>
        <div className="admin-page-actions">
          {tab === 'cursos' && (
            <button type="button" className="admin-btn admin-btn-primary" onClick={() => openCoursePanel()}>
              <Plus size={16} />
              Novo curso
            </button>
          )}
          {tab === 'disciplinas' && (
            <button
              type="button"
              className="admin-btn admin-btn-primary"
              onClick={() => openDiscPanel()}
              disabled={!selectedCourse}
            >
              <Plus size={16} />
              Nova disciplina
            </button>
          )}
          {tab === 'universidades' && (
            <button
              type="button"
              className="admin-btn admin-btn-primary"
              onClick={() => openUnivPanel()}
              disabled={!selectedCourse}
            >
              <Plus size={16} />
              Adicionar universidade
            </button>
          )}
        </div>
      </div>

      {message && (
        <div className={`admin-message ${message.startsWith('Erro') ? 'admin-error-message' : 'admin-success-message'}`}>
          {message}
          <button type="button" onClick={() => setMessage(null)} style={{ marginLeft: 12, background: 'none', border: 'none', cursor: 'pointer' }}>×</button>
        </div>
      )}

      <Sheet>
        <SheetHead
          title="Guias de estudo"
          subtitle={
            tab === 'cursos'
              ? 'Escolhe um curso para ver disciplinas e universidades.'
              : selectedCourse
                ? `Curso: ${selectedCourse.name_pt}`
                : 'Ainda sem curso escolhido.'
          }
        />

        <SheetTabs
          label="Escolher a tabela dos guias"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'cursos', label: 'Cursos', count: courses.length },
            { value: 'disciplinas', label: 'Disciplinas', count: selectedCourse ? disciplines.length : null },
            { value: 'universidades', label: 'Universidades', count: selectedCourse ? universities.length : null },
          ]}
        />

        {/* ===== Cursos ===== */}
        {tab === 'cursos' && (
          <>
            <SheetBar count={`${courses.length} ${courses.length === 1 ? 'curso' : 'cursos'}`} />
            {courses.length === 0 ? (
              <SheetEmpty>Nenhum curso encontrado.</SheetEmpty>
            ) : (
              <div className="admin-sheet-scroll">
                <table className="admin-dt" style={{ '--dt-cols': '2.4fr 1fr .8fr 1fr 120px' }}>
                  <thead>
                    <tr>
                      <th>Nome</th>
                      <th>Disciplinas</th>
                      <th>Ordem</th>
                      <th>Estado</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {courses.map((course) => {
                      const estado = estadoDe(course.status, course.is_archived)
                      return (
                        <tr key={course.id}>
                          <td className="admin-dt-main">
                            <span className="admin-dt-title">{course.name_pt}</span>
                            <span className="admin-dt-meta">{course.slug}</span>
                          </td>
                          <td className="admin-dt-cell admin-dt-num" data-label="Disciplinas">
                            {course.disciplineCount}
                          </td>
                          <td className="admin-dt-cell admin-dt-num" data-label="Ordem">
                            {course.sort_order}
                          </td>
                          <td className="admin-dt-cell" data-label="Estado">
                            <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                          </td>
                          <td className="admin-dt-actions">
                            <button
                              type="button"
                              className="admin-act admin-act-primary"
                              onClick={() => abrirCurso(course)}
                            >
                              <FolderOpen />
                              Gerir
                            </button>
                            <RowMenu>
                              <button type="button" onClick={() => openCoursePanel(course)}>
                                <Pencil />
                                Editar
                              </button>
                              {!course.is_archived ? (
                                <button type="button" onClick={() => handleArchiveCourse(course)}>
                                  <FolderTree />
                                  Arquivar
                                </button>
                              ) : (
                                isSuper && (
                                  <button type="button" onClick={() => handleRestoreCourse(course)}>
                                    <RotateCcw />
                                    Restaurar
                                  </button>
                                )
                              )}
                              {isSuper && (
                                <button type="button" className="is-danger" onClick={() => handleDeleteCourse(course)}>
                                  <XCircle />
                                  Eliminar
                                </button>
                              )}
                            </RowMenu>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* ===== Disciplinas ===== */}
        {tab === 'disciplinas' && (
          <>
            <SheetBar
              count={selectedCourse ? `${disciplines.length} do curso escolhido` : 'Escolhe um curso na lista'}
            />
            {!selectedCourse ? (
              <SheetEmpty>Vai ao separador Cursos e usa «Gerir» para escolher um curso.</SheetEmpty>
            ) : loadingDetail ? (
              <SheetEmpty>A carregar disciplinas…</SheetEmpty>
            ) : disciplines.length === 0 ? (
              <SheetEmpty>Nenhuma disciplina neste curso.</SheetEmpty>
            ) : (
              <div className="admin-sheet-scroll">
                <table className="admin-dt" style={{ '--dt-cols': '2.2fr 1fr .6fr .6fr 1fr 54px' }}>
                  <thead>
                    <tr>
                      <th>Nome</th>
                      <th>Fase</th>
                      <th>Livros</th>
                      <th>Recursos</th>
                      <th>Estado</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {disciplines.map((d) => {
                      const estado = estadoDe(d.status, d.is_archived)
                      return (
                        <tr key={d.id}>
                          <td className="admin-dt-main">
                            <span className="admin-dt-title">{d.name_pt}</span>
                            <span className="admin-dt-meta">{d.slug}</span>
                          </td>
                          <td className="admin-dt-cell admin-dt-muted" data-label="Fase">
                            {d.phase_pt || '—'}
                          </td>
                          <td className="admin-dt-cell admin-dt-num" data-label="Livros">
                            {(d.guide_books || []).length}
                          </td>
                          <td className="admin-dt-cell admin-dt-num" data-label="Recursos">
                            {(d.guide_resources || []).length}
                          </td>
                          <td className="admin-dt-cell" data-label="Estado">
                            <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                          </td>
                          <td className="admin-dt-actions">
                            <button
                              type="button"
                              className="admin-act admin-act-primary"
                              onClick={() => openDiscPanel(d)}
                            >
                              <Pencil />
                              Editar
                            </button>
                            <RowMenu>
                              <button
                                type="button"
                                className="is-danger"
                                onClick={() => handleDeleteDiscipline(d)}
                              >
                                <Trash2 />
                                Eliminar
                              </button>
                            </RowMenu>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* ===== Universidades ===== */}
        {tab === 'universidades' && (
          <>
            <SheetBar count={selectedCourse ? `${universities.length} do curso escolhido` : 'Escolhe um curso na lista'} />
            {!selectedCourse ? (
              <SheetEmpty>Vai ao separador Cursos e usa «Gerir» para escolher um curso.</SheetEmpty>
            ) : loadingDetail ? (
              <SheetEmpty>A carregar universidades…</SheetEmpty>
            ) : universities.length === 0 ? (
              <SheetEmpty>Nenhuma universidade associada a este curso.</SheetEmpty>
            ) : (
              <div className="admin-sheet-scroll">
                <table className="admin-dt" style={{ '--dt-cols': '2.4fr .8fr 1fr 1fr 54px' }}>
                  <thead>
                    <tr>
                      <th>Nome</th>
                      <th>Tipo</th>
                      <th>Links</th>
                      <th>Estado</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {universities.map((u) => {
                      const estado = estadoDe(u.status, u.is_archived)
                      const links = [
                        u.website_url ? 'Site' : null,
                        u.course_url ? 'Curso' : null,
                      ].filter(Boolean)
                      return (
                        <tr key={u.id}>
                          <td className="admin-dt-main">
                            <span className="admin-dt-title">{u.name}</span>
                            <span className="admin-dt-meta">{u.city || '—'}</span>
                          </td>
                          <td className="admin-dt-cell admin-dt-muted" data-label="Tipo">
                            {u.is_public ? 'Pública' : 'Privada'}
                          </td>
                          <td className="admin-dt-cell admin-dt-muted" data-label="Links">
                            {links.length > 0 ? links.join(' · ') : '—'}
                          </td>
                          <td className="admin-dt-cell" data-label="Estado">
                            <StatusDot tone={estado.tone}>{estado.label}</StatusDot>
                          </td>
                          <td className="admin-dt-actions">
                            <button
                              type="button"
                              className="admin-act admin-act-primary"
                              onClick={() => openUnivPanel(u)}
                            >
                              <Pencil />
                              Editar
                            </button>
                            <RowMenu>
                              <button
                                type="button"
                                className="is-danger"
                                onClick={() => handleDeleteUniversity(u)}
                              >
                                <Trash2 />
                                Remover
                              </button>
                            </RowMenu>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        <SheetFoot
          count={
            tab === 'cursos'
              ? `${courses.length} ${courses.length === 1 ? 'curso' : 'cursos'}`
              : tab === 'disciplinas'
                ? `${disciplines.length} ${disciplines.length === 1 ? 'disciplina' : 'disciplinas'}`
                : `${universities.length} ${universities.length === 1 ? 'universidade' : 'universidades'}`
          }
        />
      </Sheet>

      {/* ===== Slide panels ===== */}
      {coursePanelRendered && (
        <GuideCursoForm
          course={editingCourse}
          panelOpen={coursePanelOpen}
          onClose={closeCoursePanel}
          onSaved={handleCourseSaved}
        />
      )}

      {discPanelRendered && selectedCourse && (
        <GuideDisciplinaForm
          courseId={selectedCourse.id}
          discipline={editingDiscipline}
          panelOpen={discPanelOpen}
          onClose={closeDiscPanel}
          onSaved={handleDiscSaved}
        />
      )}

      {univPanelRendered && selectedCourse && (
        <GuideUniversidadeForm
          courseId={selectedCourse.id}
          universidade={editingUniversity}
          panelOpen={univPanelOpen}
          onClose={closeUnivPanel}
          onSaved={handleUnivSaved}
        />
      )}
    </div>
  )
}
