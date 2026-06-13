import { useEffect } from 'react'

interface SeoTagsProps {
  title: string
  description: string
  canonicalUrl?: string
  ogImage?: string
  ogType?: 'website' | 'product'
  breadcrumbs?: { name: string; url: string }[]
  productJsonLd?: {
    name: string
    image: string
    description: string
    sku?: string
    offers?: {
      price: number
      priceCurrency: string
      availability: string
      url: string
    }
  }
}

export function SeoTags({
  title,
  description,
  canonicalUrl,
  ogImage,
  ogType = 'website',
  breadcrumbs,
  productJsonLd,
}: SeoTagsProps) {
  useEffect(() => {
    document.title = `${title} | Alra Deals`

    const updateMeta = (nameOrProperty: string, content: string, isProperty = false) => {
      const selector = isProperty ? `meta[property="${nameOrProperty}"]` : `meta[name="${nameOrProperty}"]`
      let el = document.querySelector(selector)
      if (!el) {
        el = document.createElement('meta')
        if (isProperty) {
          el.setAttribute('property', nameOrProperty)
        } else {
          el.setAttribute('name', nameOrProperty)
        }
        document.head.appendChild(el)
      }
      el.setAttribute('content', content)
    }

    updateMeta('description', description)
    updateMeta('og:title', title, true)
    updateMeta('og:description', description, true)
    updateMeta('og:type', ogType, true)
    if (ogImage) {
      updateMeta('og:image', ogImage, true)
    }
    updateMeta('twitter:card', 'summary_large_image')
    updateMeta('twitter:title', title)
    updateMeta('twitter:description', description)

    // Handle Canonical Link
    const url = canonicalUrl || window.location.href
    let linkEl = document.querySelector('link[rel="canonical"]')
    if (!linkEl) {
      linkEl = document.createElement('link')
      linkEl.setAttribute('rel', 'canonical')
      document.head.appendChild(linkEl)
    }
    linkEl.setAttribute('href', url)

    // Handle JSON-LD script tags
    const cleanScripts = () => {
      const scripts = document.querySelectorAll('script[type="application/ld+json"].seo-jsonld')
      scripts.forEach((s) => s.remove())
    }

    cleanScripts()

    const injectJsonLd = (data: object) => {
      const script = document.createElement('script')
      script.type = 'application/ld+json'
      script.className = 'seo-jsonld'
      script.text = JSON.stringify(data)
      document.head.appendChild(script)
    }

    // Breadcrumbs JSON-LD
    if (breadcrumbs && breadcrumbs.length > 0) {
      const breadcrumbList = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map((b, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: b.name,
          item: b.url,
        })),
      }
      injectJsonLd(breadcrumbList)
    }

    // Product JSON-LD
    if (productJsonLd) {
      const productSchema = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: productJsonLd.name,
        image: productJsonLd.image,
        description: productJsonLd.description,
        sku: productJsonLd.sku || productJsonLd.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        offers: productJsonLd.offers
          ? {
              '@type': 'Offer',
              price: productJsonLd.offers.price,
              priceCurrency: productJsonLd.offers.priceCurrency || 'USD',
              availability:
                productJsonLd.offers.availability === 'in_stock'
                  ? 'https://schema.org/InStock'
                  : 'https://schema.org/OutOfStock',
              url: productJsonLd.offers.url,
            }
          : undefined,
      }
      injectJsonLd(productSchema)
    }

    return () => {
      cleanScripts()
    }
  }, [title, description, canonicalUrl, ogImage, ogType, breadcrumbs, productJsonLd])

  return null
}
