'use client'

import { useEffect, useMemo, useState, useCallback, useRef } from 'react'
import { Upload, Search, Trash2, Copy, Check } from 'lucide-react'
import { MEDIA_BUCKETS, listAllMedia, uploadImageFile, deleteMediaFile } from '@/lib/media-client'

/** Página de gestão da biblioteca de imagens do admin. */
export default function MediaLibraryPage() {
  const [images, setImages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [bucketFilter, setBucketFilter] = useState('all')
  const [uploading, setUploading] = useState(false)
  const [copiedId, setCopiedId] = useState(null)
  const fileRef = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setImages(await listAllMedia())
    } catch {
      setError('Não foi possível carregar a biblioteca.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return images.filter((img) => {
      if (bucketFilter !== 'all' && img.bucket !== bucketFilter) return false
      if (q && !(img.name || '').toLowerCase().includes(q)) return false
      return true
    })
  }, [images, query, bucketFilter])

  const handleUpload = useCallback(async (file) => {
    if (!file) return
    setError('')
    setUploading(true)
    const target = MEDIA_BUCKETS.find((b) => b.id === bucketFilter)
    try {
      const folder = target?.folders?.[0] || ''
      const result = await uploadImageFile(file, {
        bucket: target?.id || 'article-images',
        folder,
      })
      if (result.error) {
        setError(result.error)
      } else {
        await load()
      }
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }, [bucketFilter, load])

  const handleDelete = useCallback(async (img) => {
    if (!confirm(`Eliminar "${img.name}"? As páginas que usam esta imagem ficam sem imagem.`)) return
    const result = await deleteMediaFile(img.bucket, img.path)
    if (result.error) alert(result.error)
    else load()
  }, [load])

  const handleCopy = useCallback(async (img) => {
    try {
      await navigator.clipboard.writeText(img.url)
      setCopiedId(img.id)
      setTimeout(() => setCopiedId(null), 1500)
    } catch {}
  }, [])

  return (
    <>
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Conteúdo</span>
          <h1 className="admin-page-title">Biblioteca de imagens</h1>
          <p className="admin-page-subtitle">
            Imagens já carregadas para artigos, eventos e lives. Reutilize-as nos formulários sem repetir o upload.
          </p>
        </div>
        <button
          type="button"
          className="admin-btn admin-btn-primary"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
        >
          <Upload size={16} /> {uploading ? 'A carregar...' : 'Carregar imagem'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          style={{ display: 'none' }}
          onChange={(e) => handleUpload(e.target.files?.[0])}
        />
      </div>

      <div className="admin-card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 6 }} role="tablist" aria-label="Filtrar por pasta">
            <button
              type="button"
              className={`admin-btn admin-btn-sm${bucketFilter === 'all' ? ' admin-btn-primary' : ''}`}
              onClick={() => setBucketFilter('all')}
            >
              Todas
            </button>
            {MEDIA_BUCKETS.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`admin-btn admin-btn-sm${bucketFilter === b.id ? ' admin-btn-primary' : ''}`}
                onClick={() => setBucketFilter(b.id)}
              >
                {b.label}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 200 }}>
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="admin-input"
              placeholder="Pesquisar por nome..."
              aria-label="Pesquisar imagens"
            />
          </div>
        </div>

        {error && <p style={{ color: 'var(--admin-danger, #dc2626)', fontSize: 13, marginBottom: 12 }}>{error}</p>}

        {loading ? (
          <p style={{ color: 'var(--admin-text-muted)', fontSize: 14 }}>A carregar imagens...</p>
        ) : filtered.length === 0 ? (
          <p style={{ color: 'var(--admin-text-muted)', fontSize: 14 }}>Nenhuma imagem encontrada.</p>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
              gap: 14,
            }}
          >
            {filtered.map((img) => (
              <div
                key={img.id}
                style={{
                  border: '1px solid var(--admin-border)',
                  borderRadius: 10,
                  overflow: 'hidden',
                  background: 'var(--admin-surface, #fff)',
                }}
              >
                <img
                  src={img.url}
                  alt={img.name}
                  loading="lazy"
                  style={{ width: '100%', height: 130, objectFit: 'cover', display: 'block' }}
                />
                <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={img.name}>
                    {img.name}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--admin-text-muted)' }}>{img.bucketLabel}</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="admin-btn admin-btn-sm" onClick={() => handleCopy(img)} title="Copiar endereço da imagem">
                      {copiedId === img.id ? <Check size={13} /> : <Copy size={13} />}
                      {copiedId === img.id ? 'Copiado' : 'Copiar link'}
                    </button>
                    <button type="button" className="admin-btn admin-btn-sm admin-btn-danger" onClick={() => handleDelete(img)} title="Eliminar imagem" aria-label={`Eliminar ${img.name}`}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
