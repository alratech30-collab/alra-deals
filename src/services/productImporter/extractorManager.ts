import { supabase } from '@/lib/supabase'
import { detectPlatform } from './urlDetector'
import { normalizeProduct } from './productNormalizer'
import type { ExtractedProduct } from './productNormalizer'
import { amazonAdapter } from './adapters/amazonAdapter'
import { temuAdapter } from './adapters/temuAdapter'
import { aliexpressAdapter } from './adapters/aliexpressAdapter'
import { walmartAdapter } from './adapters/walmartAdapter'
import { ebayAdapter } from './adapters/ebayAdapter'
import { genericAdapter } from './adapters/genericAdapter'

export async function fetchHtmlProxy(url: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('import-deal', {
    body: {
      action: 'fetch-html',
      url,
    },
  })
  
  if (error) {
    const msg = error.message ?? String(error)
    if (msg.includes('Failed to send') || msg.includes('FetchError') || msg.includes('TypeError')) {
      throw new Error(
        'Unable to contact proxy service. Please check your internet connection.'
      )
    }
    throw new Error(msg)
  }
  
  if (data?.error) {
    throw new Error(data.error)
  }
  
  return data.html as string
}

export async function extractProductFromUrl(url: string): Promise<ExtractedProduct> {
  const { platform } = detectPlatform(url)
  
  const html = await fetchHtmlProxy(url)
  
  let rawParsed: Partial<ExtractedProduct> = {}
  
  switch (platform) {
    case 'amazon':
      rawParsed = amazonAdapter(html, url)
      break
    case 'temu':
      rawParsed = temuAdapter(html, url)
      break
    case 'aliexpress':
      rawParsed = aliexpressAdapter(html, url)
      break
    case 'walmart':
      rawParsed = walmartAdapter(html, url)
      break
    case 'ebay':
      rawParsed = ebayAdapter(html, url)
      break
    case 'generic':
    default:
      rawParsed = genericAdapter(html, url)
      break
  }
  
  return normalizeProduct(rawParsed)
}
