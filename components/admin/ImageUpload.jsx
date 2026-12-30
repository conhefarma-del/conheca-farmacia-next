'use client'

import { useState, useRef, useCallback } from 'react'
import { Upload, X, Images } from 'lucide-react'
import { uploadImageFile } from '@/lib/media-client'
import MediaLibraryModal from '@/components/admin/MediaLibraryModal'

/**
 * ImageUpload — Client Component
 *
 * Upload com compressão client-side + validação, e acesso à biblioteca de
 * imagens reutilizável (MediaLibraryModal) para escolher uma imagem já
 * carregada em vez de repetir o upload.
 *
 * SEC-UPL-01: 5MB max, JPEG/PNG/WebP/GIF only.
 *
 * Props:
 *   - value: string (URL da imagem atual)
 *   - onChange: (url: string) => void
 *   - bucket: string (nome do bucket no Supabase Storage)
 *   - folder: string (pasta dentro do bucket)
 *   - label: string
 */

export default function ImageUpload({ value = '', onChange, bucket = 'article-images', folder = 'articles', label = 'Imagem' }) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const inputRef = useRef(null)

  const handleFile = useCallback(async (file) => {
    setError('')
    setUploading(true)
    try {
      const result = await uploadImageFile(file, { bucket, folder })
      if (result.error) setError(result.error)
      else if (result.url) onChange?.(result.url)
    } finally {
      setUploading(false)
    }
  }, [bucket, folder, onChange])

  const handleInputChange = useCallback((e) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
  }, [handleFile])

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer?.files?.[0]
    if (file) handleFile(file)
  }, [handleFile])

  const handleRemove = useCallback(() => {
    onChange?.('')
    if (inputRef.current) inputRef.current.value = ''
  }, [onChange])

  return (
    <div className="admin-form-group">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <label>{label}</label>
        <button
          type="button"
          className="admin-btn admin-btn-sm"
          onClick={() => setLibraryOpen(true)}
        >
          <Images size={14} /> Escolher da biblioteca
        </button>
      </div>

      {/* URL input */}
      <input
        type="text"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        className="admin-input"
        placeholder="/images/exemplo.jpg ou https://..."
      />

      {/* Upload area */}
      <div
        className={`admin-image-upload${dragOver ? ' drag-over' : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        style={{
          cursor: 'pointer',
          opacity: uploading ? 0.6 : 1,
          borderColor: dragOver ? 'var(--admin-primary)' : undefined,
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={handleInputChange}
          style={{ display: 'none' }}
        />
        {uploading ? (
          <p style={{ color: 'var(--admin-text-muted)', fontSize: 13 }}>
            A carregar e comprimir...
          </p>
        ) : (
          <p style={{ color: 'var(--admin-text-muted)', fontSize: 13 }}>
            <Upload size={16} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
            Clique ou arraste uma imagem (JPEG, PNG, WebP, GIF — máx. 5MB)
          </p>
        )}
      </div>

      {/* Preview */}
      {value && (
        <div style={{ position: 'relative', marginTop: 8, display: 'inline-block' }}>
          <img
            src={value}
            alt="Preview"
            className="admin-image-preview"
            style={{ display: 'block' }}
            onError={(e) => { e.target.style.display = 'none' }}
          />
          <button
            type="button"
            onClick={handleRemove}
            aria-label="Remover imagem"
            style={{
              position: 'absolute', top: 8, right: 8,
              background: 'rgba(0,0,0,0.6)', color: 'white',
              border: 'none', borderRadius: '50%', width: 24, height: 24,
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {error && (
        <div style={{ color: 'var(--admin-danger, #dc2626)', fontSize: 13, marginTop: 4 }}>{error}</div>
      )}

      <MediaLibraryModal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onSelect={(url) => onChange?.(url)}
        bucket={bucket}
        folder={folder}
      />
    </div>
  )
}
