import { createClient } from '@/lib/supabase/client'

/** Buckets e pastas onde o admin guarda imagens. */
export const MEDIA_BUCKETS = [
  { id: 'article-images', label: 'Artigos', folders: ['articles', ''] },
  { id: 'event-images', label: 'Eventos', folders: ['events', 'organizations', ''] },
  { id: 'live-images', label: 'Lives', folders: ['lives', ''] },
]

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024 // 5MB

/** Comprime a imagem no browser (máx. 1200px de largura, qualidade 0.85). */
export function compressImageFile(file) {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') return resolve(file)
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    const img = new Image()

    img.onload = () => {
      const MAX_WIDTH = 1200
      let { width, height } = img
      if (width > MAX_WIDTH) {
        height = (height * MAX_WIDTH) / width
        width = MAX_WIDTH
      }
      canvas.width = width
      canvas.height = height
      ctx.drawImage(img, 0, 0, width, height)
      canvas.toBlob(
        (blob) => resolve(blob || file),
        file.type === 'image/png' ? 'image/png' : 'image/jpeg',
        0.85
      )
    }
    img.onerror = () => resolve(file)
    img.src = URL.createObjectURL(file)
  })
}

/** Valida e faz upload de uma imagem para o Supabase Storage. */
export async function uploadImageFile(file, { bucket = 'article-images', folder = 'articles' } = {}) {
  if (!file) return { error: 'Nenhum ficheiro selecionado.' }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return { error: 'Tipo de ficheiro não permitido. Use JPEG, PNG, WebP ou GIF.' }
  }
  if (file.size > MAX_IMAGE_SIZE) {
    return { error: `Ficheiro demasiado grande (${(file.size / 1024 / 1024).toFixed(1)}MB). Máximo: 5MB.` }
  }

  try {
    const supabase = createClient()
    const compressed = await compressImageFile(file)
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const fileName = `${folder ? `${folder}/` : ''}${Date.now()}_${safeName}`

    const { data, error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(fileName, compressed, { cacheControl: '3600', upsert: false })

    if (uploadError) return { error: 'Erro ao carregar imagem. Tente novamente.' }

    const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(data.path)
    if (!urlData?.publicUrl) return { error: 'Erro ao obter o endereço da imagem.' }
    return { url: urlData.publicUrl, path: data.path, bucket }
  } catch {
    return { error: 'Erro ao processar imagem.' }
  }
}

/** Lista as imagens de um bucket nas pastas indicadas. */
export async function listBucketImages(bucket, folders = ['']) {
  const supabase = createClient()
  const lists = await Promise.all(
    folders.map((folder) =>
      supabase.storage
        .from(bucket)
        .list(folder, { limit: 100, sortBy: { column: 'created_at', order: 'desc' } })
        .then(({ data }) => ({ folder, data: data || [] }))
    )
  )

  const images = []
  for (const { folder, data } of lists) {
    for (const item of data) {
      // Pastas não têm id; só interessam ficheiros de imagem.
      if (!item?.id) continue
      const isImage =
        String(item.metadata?.mimetype || '').startsWith('image/') ||
        /\.(jpe?g|png|webp|gif)$/i.test(item.name || '')
      if (!isImage) continue
      const path = folder ? `${folder}/${item.name}` : item.name
      const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(path)
      images.push({
        id: `${bucket}/${path}`,
        bucket,
        path,
        name: item.name,
        url: urlData?.publicUrl || '',
        size: item.metadata?.size || null,
        createdAt: item.created_at || null,
      })
    }
  }
  return images
}

/** Lista todas as imagens de todos os buckets de media do admin. */
export async function listAllMedia() {
  const groups = await Promise.all(
    MEDIA_BUCKETS.map(async (bucket) => {
      const images = await listBucketImages(bucket.id, bucket.folders)
      return images.map((img) => ({ ...img, bucketLabel: bucket.label }))
    })
  )
  return groups.flat().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
}

export async function deleteMediaFile(bucket, path) {
  const supabase = createClient()
  const { error } = await supabase.storage.from(bucket).remove([path])
  if (error) return { error: 'Não foi possível eliminar a imagem.' }
  return { success: true }
}
