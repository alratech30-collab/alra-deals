import { supabase } from '@/lib/supabase'

export interface ImageProcessingResult {
  url: string
  storagePath?: string
  storageUrl?: string
  success: boolean
  error?: string
}

export async function processProductImages(
  productId: string,
  images: string[]
): Promise<ImageProcessingResult[]> {
  if (!images || images.length === 0) return []
  
  const { data, error } = await supabase.functions.invoke('import-deal', {
    body: {
      action: 'download-images',
      productId,
      images,
    },
  })
  
  if (error) {
    console.error('Image Processing Error:', error.message)
    throw new Error(error.message || 'Failed to download and store product images.')
  }
  
  if (data?.error) {
    throw new Error(data.error)
  }
  
  return data.results as ImageProcessingResult[]
}
