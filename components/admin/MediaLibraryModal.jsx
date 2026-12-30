'use client'

import { useEffect, useMemo, useState, useCallback, useRef } from 'react'
import { X, Upload, Search } from 'lucide-react'
import { MEDIA_BUCKETS, listBucketImages, uploadImageFile } from '@/lib/media-client'

/**
 * Biblioteca de imagens reutilizável (modal).
 * Lista as imagens já guardadas nos buckets do admin e permite escolher uma
 * ou carregar uma nova — evita repetir uploads em cada formulário.
 */
export default function MediaLibraryModal({
  open,
  onClose,
  onSelect,
  bucket = 'article-images',
  folder = 'articles',
}) {
  const [activeBucket, setActiveBucket] = useState(bucket)
  const [images, setImages] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef(null)

  const loadImages = useCallback(async (bucketId) => {
    setLoading(true)
    setError('')
    try {
      const config = MEDIA_BUCKETS.find((b) => b.id === bucketId)
      const folders = config?.folders || ['']
      setImages(await listBucketImages(bucketId, folders))
    } catch {
      setError('Não foi possível carregar a biblioteca.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setError('')
    setActiveBucket(bucket)
    loadImages(bucket)
  }, [open, bucket, loadImages])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return images
    return images.filter((img) => (img.name || '').toLowerCase().includes(q))
  }, [images, query])

  const handlePick = useCallback((img) => {
    onSelect?.(img.url)
    onClose?.()
  }, [onSelect, onClose])

  const handleUpload = useCallback(async (file) => {
    if (!file) return
    setError('')
    setUploading(true)
    try {
      const targetConfig = MEDIA_BUCKETS.find((b) => b.id === activeBucket)
      const targetFolder = activeBucket === bucket ? folder : (targetConfig?.folders?.[0] || '')
      const result = await uploadImageFile(file, { bucket: activeBucket, folder: targetFolder })
      if (result.error) {
        setError(result.error)
      } else {
        await loadImages(activeBucket)
        if (result.url) {
          onSelect?.(result.url)
          onClose?.()
        }
      }
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }, [activeBucket, folder, loadImages, onSelect, onClose])

  if (!open) return null

  return (
    <div
      className="admin-editor-overlay active"
      onClick={(e) => { if (e.target === e.currentTarget) onClose?.() }}
      onKeyDown={(e) => { if (e.key === 'Escape') onClose?.() }}
      role="dialog"
      aria-modal="true"
      aria-label="Biblioteca de imagens"
    >
      <div className="admin-preview-content media-library-modal" style={{ maxWidth: 920 }}>
        <div className="admin-preview-header">
          <span className="admin-preview-title">Biblioteca de imagens</span>
          <button type="button" className="admin-editor-close" onClick={onClose} aria-label="Fechar biblioteca">
            <X size={20} />
          </button>
        </div>

        <div style={{ padding: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 12 }}>
            <div style={{ display: 'flex', gap: 6 }} role="tablist" aria-label="Pastas de imagens">
              {MEDIA_BUCKETS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`admin-btn admin-btn-sm${activeBucket === b.id ? ' admin-btn-primary' : ''}`}
                  onClick={() => {
                    setActiveBucket(b.id)
                    loadImages(b.id)
                  }}
                >
                  {b.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 180 }}>
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="admin-input"
                placeholder="Pesquisar imagem..."
                aria-label="Pesquisar imagem"
              />
            </div>
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
            >
              <Upload size={15} /> {uploading ? 'A carregar...' : 'Carregar nova'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              style={{ display: 'none' }}
              onChange={(e) => handleUpload(e.target.files?.[0])}
            />
          </div>

          {error && <p style={{ color: 'var(--admin-danger, #dc2626)', fontSize: 13, marginBottom: 10 }}>{error}</p>}

          {loading ? (
            <p style={{ color: 'var(--admin-text-muted)', fontSize: 13 }}>A carregar imagens...</p>
          ) : filtered.length === 0 ? (
            <p style={{ color: 'var(--admin-text-muted)', fontSize: 13 }}>
              Nenhuma imagem nesta pasta. Carregue uma nova imagem.
            </p>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
                gap: 10,
                maxHeight: '55vh',
                overflowY: 'auto',
              }}
            >
              {filtered.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => handlePick(img)}
                  title={img.name}
                  style={{
                    border: '1px solid var(--admin-border)',
                    borderRadius: 8,
                    padding: 4,
                    background: 'var(--admin-surface, #fff)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    textAlign: 'left',
                  }}
                >
                  <img
                    src={img.url}
                    alt={img.name}
                    loading="lazy"
                    style={{ width: '100%', height: 90, objectFit: 'cover', borderRadius: 6, display: 'block' }}
                  />
                  <span style={{ fontSize: 11, color: 'var(--admin-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {img.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
