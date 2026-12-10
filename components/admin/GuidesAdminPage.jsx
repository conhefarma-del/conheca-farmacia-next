'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Edit3, Trash2, RotateCcw, FolderOpen, CheckCircle, XCircle, GraduationCap } from 'lucide-react'
import {
  getAllGuideCourses,
  getGuideCourseDetail,
  createGuideCourse,
  updateGuideCourse,
  archiveGuideCourse,
  restoreGuideCourse,
  deleteGuideCourse,
  deleteGuideDiscipline,
  deleteGuideUniversity,
} from '@/lib/actions/guides'
import GuideCursoForm from './GuideCursoForm'
import GuideDisciplinaForm from './GuideDisciplinaForm'
import GuideUniversidadeForm from './GuideUniversidadeForm'
import { MobileCards, MobileCard, MobileCardHead, MobileStats, MobileMenu } from '@/components/admin/AdminMobileList'

/**
 * Gestão hierárquica dos Guias de Estudo:
 * Cursos → Disciplinas → Livros/Recursos.
 * Cursos usam archive/restore; disciplinas/livros/recursos usam delete (CASCADE).
 */
export default function GuidesAdminPage({ lang, initialCourses, currentUserRole }) {
  const router = useRouter()
  const [courses, setCourses] = useState(initialCourses || [])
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

  const statusBadge = (status, isArchived) => {
    if (isArchived) return <span className="admin-badge">Arquivado</span>
    return status === 'published'
      ? <span className="admin-badge admin-badge-success">Publicado</span>
      : <span className="admin-badge admin-badge-warning">Rascunho</span>
  }

  return (
    <div className="admin-guides">
      <div className="admin-page-header">
        <h1>Gerir Guias de Estudo</h1>
        <p className="admin-page-subtitle">Cursos de saúde com disciplinas, livros essenciais e recursos gratuitos.</p>
      </div>

      {message && (
        <div className={`admin-message ${message.startsWith('Erro') ? 'admin-error-message' : 'admin-success-message'}`}>
          {message}
          <button onClick={() => setMessage(null)} style={{ marginLeft: 12, background: 'none', border: 'none', cursor: 'pointer' }}>×</button>
        </div>
      )}

      {/* ===== Cursos ===== */}
      <div className="admin-card" style={{ marginBottom: 24 }}>
        <div className="admin-card-header">
          <h2>Cursos</h2>
          <button className="admin-btn admin-btn-primary" onClick={() => openCoursePanel()}>
            <Plus size={16} /> Novo Curso
          </button>
        </div>
        <div className="admin-card-body">
          <div className="admin-table-wrapper admin-desktop-only">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Slug</th>
                <th>Estado</th>
                <th>Disciplinas</th>
                <th>Ordem</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {courses.length === 0 ? (
                <tr><td colSpan={6} className="admin-table-empty">Nenhum curso encontrado.</td></tr>
              ) : courses.map((course) => (
                <tr key={course.id} className={course.is_archived ? 'admin-table-row-archived' : ''}>
                  <td>{course.name_pt}</td>
                  <td>{course.slug}</td>
                  <td>{statusBadge(course.status, course.is_archived)}</td>
                  <td>{course.disciplineCount}</td>
                  <td>{course.sort_order}</td>
                  <td>
                    <div className="admin-table-actions">
                      <button className="admin-btn admin-btn-sm" onClick={() => openCoursePanel(course)} title="Editar curso">
                        <Edit3 size={14} /> Editar
                      </button>
                      <button
                        className="admin-btn admin-btn-sm"
                        onClick={() => selectCourse(course)}
                        title="Gerir disciplinas"
                      >
                        <FolderOpen size={14} /> Gerir
                      </button>
                      {currentUserRole === 'superadmin' && course.is_archived && (
                        <button className="admin-btn admin-btn-sm" onClick={() => handleRestoreCourse(course)} title="Restaurar">
                          <RotateCcw size={14} /> Restaurar
                        </button>
                      )}
                      {!course.is_archived && (
                        <>
                          <button className="admin-btn admin-btn-sm" onClick={() => handleArchiveCourse(course)} title="Arquivar">
                            <Trash2 size={14} /> Arquivar
                          </button>
                          {currentUserRole === 'superadmin' && (
                            <button className="admin-btn admin-btn-sm admin-btn-danger" onClick={() => handleDeleteCourse(course)} title="Eliminar definitivamente">
                              <XCircle size={14} /> Eliminar
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>

          {courses.length === 0 && (
            <p className="admin-table-empty admin-mobile-only">Nenhum curso encontrado.</p>
          )}

          {courses.length > 0 && (
            <MobileCards label="Lista de cursos">
              {courses.map((course) => (
                <MobileCard key={course.id}>
                  <MobileCardHead
                    title={course.name_pt}
                    meta={course.slug}
                    status={statusBadge(course.status, course.is_archived)}
                  />
                  <MobileStats
                    items={[
                      { label: 'Disciplinas', value: course.disciplineCount },
                      { label: 'Ordem', value: course.sort_order },
                    ]}
                  />
                  <div className="admin-mcard-actions">
                    <button type="button" className="admin-mbtn admin-mbtn-primary" onClick={() => openCoursePanel(course)}>
                      <Edit3 size={14} /> Editar
                    </button>
                    <MobileMenu>
                      <button type="button" onClick={() => selectCourse(course)}>
                        <FolderOpen size={14} /> Gerir disciplinas
                      </button>
                      {currentUserRole === 'superadmin' && course.is_archived && (
                        <button type="button" onClick={() => handleRestoreCourse(course)}>
                          <RotateCcw size={14} /> Restaurar
                        </button>
                      )}
                      {!course.is_archived && (
                        <>
                          <button type="button" onClick={() => handleArchiveCourse(course)}>
                            <Trash2 size={14} /> Arquivar
                          </button>
                          {currentUserRole === 'superadmin' && (
                            <button type="button" className="admin-mmenu-danger" onClick={() => handleDeleteCourse(course)}>
                              <XCircle size={14} /> Eliminar
                            </button>
                          )}
                        </>
                      )}
                    </MobileMenu>
                  </div>
                </MobileCard>
              ))}
            </MobileCards>
          )}
        </div>
      </div>

      {/* ===== Disciplinas do curso selecionado ===== */}
      <div className="admin-card">
        <div className="admin-card-header">
          <h2>Disciplinas {selectedCourse ? `— ${selectedCourse.name_pt}` : ''}</h2>
          {selectedCourse && (
            <button className="admin-btn admin-btn-primary" onClick={() => openDiscPanel()}>
              <Plus size={16} /> Nova Disciplina
            </button>
          )}
        </div>
        <div className="admin-card-body">
          {!selectedCourse ? (
            <p className="admin-table-empty">Selecione um curso (botão &quot;Gerir&quot;) para gerir as suas disciplinas.</p>
          ) : loadingDetail ? (
            <p className="admin-table-empty">A carregar disciplinas...</p>
          ) : selectedCourse.disciplines.length === 0 ? (
            <p className="admin-table-empty">Nenhuma disciplina neste curso.</p>
          ) : (
            <div className="admin-table-wrapper admin-desktop-only">
          <table className="admin-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Slug</th>
                  <th>Fase</th>
                  <th>Estado</th>
                  <th>Livros</th>
                  <th>Recursos</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {selectedCourse.disciplines.map((d) => (
                  <tr key={d.id}>
                    <td>{d.name_pt}</td>
                    <td>{d.slug}</td>
                    <td>{d.phase_pt || '-'}</td>
                    <td>{statusBadge(d.status, d.is_archived)}</td>
                    <td>{(d.guide_books || []).length}</td>
                    <td>{(d.guide_resources || []).length}</td>
                    <td>
                      <div className="admin-table-actions">
                        <button className="admin-btn admin-btn-sm" onClick={() => openDiscPanel(d)} title="Editar disciplina">
                          <Edit3 size={14} /> Editar
                        </button>
                        <button className="admin-btn admin-btn-sm admin-btn-danger" onClick={() => handleDeleteDiscipline(d)} title="Eliminar disciplina">
                          <XCircle size={14} /> Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}

          {selectedCourse && !loadingDetail && selectedCourse.disciplines.length > 0 && (
            <MobileCards label="Lista de disciplinas">
              {selectedCourse.disciplines.map((d) => (
                <MobileCard key={d.id}>
                  <MobileCardHead
                    title={d.name_pt}
                    meta={d.slug}
                    status={statusBadge(d.status, d.is_archived)}
                  />
                  <MobileStats
                    items={[
                      { label: 'Fase', value: d.phase_pt || '—' },
                      { label: 'Livros', value: (d.guide_books || []).length },
                      { label: 'Recursos', value: (d.guide_resources || []).length },
                    ]}
                  />
                  <div className="admin-mcard-actions">
                    <button type="button" className="admin-mbtn admin-mbtn-primary" onClick={() => openDiscPanel(d)}>
                      <Edit3 size={14} /> Editar
                    </button>
                    <MobileMenu>
                      <button type="button" className="admin-mmenu-danger" onClick={() => handleDeleteDiscipline(d)}>
                        <XCircle size={14} /> Eliminar
                      </button>
                    </MobileMenu>
                  </div>
                </MobileCard>
              ))}
            </MobileCards>
          )}
        </div>
      </div>

      {/* ===== Universidades do curso selecionado ===== */}
      <div className="admin-card" style={{ marginTop: 24 }}>
        <div className="admin-card-header">
          <h2><GraduationCap size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} />Universidades {selectedCourse ? `— ${selectedCourse.name_pt}` : ''}</h2>
          {selectedCourse && (
            <button className="admin-btn admin-btn-primary" onClick={() => openUnivPanel()}>
              <Plus size={16} /> Adicionar Universidade
            </button>
          )}
        </div>
        <div className="admin-card-body">
          {!selectedCourse ? (
            <p className="admin-table-empty">Selecione um curso (botão &quot;Gerir&quot;) para gerir as universidades que o lecionam.</p>
          ) : loadingDetail ? (
            <p className="admin-table-empty">A carregar universidades...</p>
          ) : (selectedCourse.universities || []).length === 0 ? (
            <p className="admin-table-empty">Nenhuma universidade associada a este curso. Adicione as que o lecionam em Angola.</p>
          ) : (
            <div className="admin-table-wrapper admin-desktop-only">
          <table className="admin-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Cidade</th>
                  <th>Tipo</th>
                  <th>Estado</th>
                  <th>Links</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {selectedCourse.universities.map((u) => (
                  <tr key={u.id}>
                    <td>{u.name}</td>
                    <td>{u.city || '-'}</td>
                    <td>
                      <span className="admin-badge admin-badge-success">{u.is_public ? 'Pública' : 'Privada'}</span>
                    </td>
                    <td>{statusBadge(u.status, u.is_archived)}</td>
                    <td style={{ fontSize: 12 }}>
                      {u.website_url && <div>Site</div>}
                      {u.course_url && <div>Curso</div>}
                      {!u.website_url && !u.course_url && '-'}
                    </td>
                    <td>
                      <div className="admin-table-actions">
                        <button className="admin-btn admin-btn-sm" onClick={() => openUnivPanel(u)} title="Editar universidade">
                          <Edit3 size={14} /> Editar
                        </button>
                        <button className="admin-btn admin-btn-sm admin-btn-danger" onClick={() => handleDeleteUniversity(u)} title="Remover universidade">
                          <XCircle size={14} /> Remover
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}

          {selectedCourse && !loadingDetail && (selectedCourse.universities || []).length > 0 && (
            <MobileCards label="Lista de universidades">
              {selectedCourse.universities.map((u) => (
                <MobileCard key={u.id}>
                  <MobileCardHead
                    title={u.name}
                    meta={u.city || null}
                    status={
                      <>
                        <span className="admin-badge admin-badge-success">{u.is_public ? 'Pública' : 'Privada'}</span>
                        {statusBadge(u.status, u.is_archived)}
                      </>
                    }
                  />
                  <MobileStats
                    items={[
                      {
                        label: 'Links',
                        value: [u.website_url ? 'Site' : null, u.course_url ? 'Curso' : null].filter(Boolean).join(' · ') || '—',
                      },
                    ]}
                  />
                  <div className="admin-mcard-actions">
                    <button type="button" className="admin-mbtn admin-mbtn-primary" onClick={() => openUnivPanel(u)}>
                      <Edit3 size={14} /> Editar
                    </button>
                    <MobileMenu>
                      <button type="button" className="admin-mmenu-danger" onClick={() => handleDeleteUniversity(u)}>
                        <XCircle size={14} /> Remover
                      </button>
                    </MobileMenu>
                  </div>
                </MobileCard>
              ))}
            </MobileCards>
          )}
        </div>
      </div>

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
