export interface URLDetectionResult {
  isUrl: boolean
  platform: 'amazon' | 'temu' | 'aliexpress' | 'walmart' | 'ebay' | 'generic'
  adapter: string
}

export function detectPlatform(urlStr: string): URLDetectionResult {
  const trimmed = urlStr.trim()
  
  // Quick check for URL pattern
  const isUrl = /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([\/\w .-]*)*\/?/i.test(trimmed)
  
  if (!isUrl) {
    return {
      isUrl: false,
      platform: 'generic',
      adapter: 'genericAdapter',
    }
  }

  try {
    // Ensure URL has protocol for URL parser
    const validUrl = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`
    const hostname = new URL(validUrl).hostname.toLowerCase()

    if (hostname.includes('amazon.') || hostname.includes('amzn.to')) {
      return { isUrl: true, platform: 'amazon', adapter: 'amazonAdapter' }
    }
    if (hostname.includes('temu.') || hostname.includes('temu.to')) {
      return { isUrl: true, platform: 'temu', adapter: 'temuAdapter' }
    }
    if (hostname.includes('aliexpress.')) {
      return { isUrl: true, platform: 'aliexpress', adapter: 'aliexpressAdapter' }
    }
    if (hostname.includes('walmart.')) {
      return { isUrl: true, platform: 'walmart', adapter: 'walmartAdapter' }
    }
    if (hostname.includes('ebay.')) {
      return { isUrl: true, platform: 'ebay', adapter: 'ebayAdapter' }
    }
  } catch {
    // If URL parsing fails, fallback to generic
  }

  return {
    isUrl: true,
    platform: 'generic',
    adapter: 'genericAdapter',
  }
}
