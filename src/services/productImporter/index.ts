import { detectPlatform } from './urlDetector'
import { extractProductFromUrl } from './extractorManager'
import { checkCompliance } from './complianceAgent'
import { enhanceProduct } from './aiEnhancer'
import type { EnhancedProduct } from './aiEnhancer'
import type { ExtractedProduct } from './productNormalizer'

export interface ImportProgressUpdate {
  step: 'detection' | 'extraction' | 'compliance' | 'enhancement'
  status: 'loading' | 'success' | 'error' | 'pending'
  message: string
}

export type ProgressListener = (update: ImportProgressUpdate) => void

export interface ImportResult {
  success: boolean
  product?: ExtractedProduct
  enhanced?: EnhancedProduct
  platform: string
  error?: string
}

export async function runUniversalImport(
  input: string,
  onProgress?: ProgressListener
): Promise<ImportResult> {
  const trimmed = input.trim()
  if (!trimmed) throw new Error('Input is empty.')

  // 1. Detection
  onProgress?.({
    step: 'detection',
    status: 'loading',
    message: 'Analyzing input type and platform...',
  })
  
  const detection = detectPlatform(trimmed)
  
  onProgress?.({
    step: 'detection',
    status: 'success',
    message: detection.isUrl
      ? `Website detected: ${detection.platform.toUpperCase()}`
      : 'Raw text import method detected.',
  })

  if (!detection.isUrl) {
    // Return indicating raw text which will go through legacy edge function flow
    return {
      success: true,
      platform: 'text',
    }
  }

  // 2. Extraction
  onProgress?.({
    step: 'extraction',
    status: 'loading',
    message: `Connecting to ${detection.platform.toUpperCase()} and extracting product details...`,
  })

  let product: ExtractedProduct
  try {
    product = await extractProductFromUrl(trimmed)
    onProgress?.({
      step: 'extraction',
      status: 'success',
      message: `Extracted: "${product.title.slice(0, 30)}..." with ${product.images.length} images.`,
    })
  } catch (err) {
    onProgress?.({
      step: 'extraction',
      status: 'error',
      message: `Extraction failed: ${err instanceof Error ? err.message : String(err)}`,
    })
    return {
      success: false,
      platform: detection.platform,
      error: err instanceof Error ? err.message : String(err),
    }
  }

  // 3. Compliance Check
  onProgress?.({
    step: 'compliance',
    status: 'loading',
    message: 'Scanning content for prohibited products and invalid values...',
  })

  const compliance = checkCompliance(product)
  if (!compliance.passed) {
    const error = `Compliance warning: ${compliance.reasons.join(' ')}`
    onProgress?.({
      step: 'compliance',
      status: 'error',
      message: error,
    })
    return {
      success: false,
      platform: detection.platform,
      product,
      error,
    }
  }

  onProgress?.({
    step: 'compliance',
    status: 'success',
    message: 'Compliance verification passed.',
  })

  // 4. AI Enhancement
  onProgress?.({
    step: 'enhancement',
    status: 'loading',
    message: 'Optimizing product content with DeepSeek AI Agent...',
  })

  try {
    const enhanced = await enhanceProduct(product)
    onProgress?.({
      step: 'enhancement',
      status: 'success',
      message: 'AI optimization completed successfully.',
    })
    return {
      success: true,
      platform: detection.platform,
      product,
      enhanced,
    }
  } catch (err) {
    onProgress?.({
      step: 'enhancement',
      status: 'error',
      message: `AI optimization unavailable: ${err instanceof Error ? err.message : String(err)}`,
    })
    // AI enhancement failed, but we still return the extracted product as fallback
    return {
      success: true,
      platform: detection.platform,
      product,
      error: err instanceof Error ? err.message : String(err),
    }
  }
}
export type { ExtractedProduct, EnhancedProduct }
