import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { createClient } from '@supabase/supabase-js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

function loadEnv() {
  const envPath = path.join(__dirname, '../.env.local')
  if (!fs.existsSync(envPath)) {
    console.warn('.env.local not found. Using default environment variables.')
    return {}
  }
  const content = fs.readFileSync(envPath, 'utf8')
  const env = {}
  content.split('\n').forEach((line) => {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/)
    if (match) {
      let value = match[2] ? match[2].trim() : ''
      if (value.startsWith('"') && value.endsWith('"')) {
        value = value.substring(1, value.length - 1)
      }
      env[match[1]] = value
    }
  })
  return env
}

const env = loadEnv()
const supabaseUrl = env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL
const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
const SITE_URL = 'https://alra-deals.com'

async function generate() {
  if (!supabaseUrl || !supabaseAnonKey) {
    console.error('Missing Supabase credentials. Sitemap generation skipped.')
    return
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey)

  console.log('Generating sitemap...')

  // 1. Fetch Categories
  const { data: categories, error: catError } = await supabase
    .from('categories')
    .select('slug, parent_id, id')
    .eq('is_active', true)

  if (catError) {
    console.error('Error fetching categories for sitemap:', catError.message)
  }

  // 2. Fetch Deals
  const { data: deals, error: dealError } = await supabase
    .from('deals')
    .select('id, created_at')
    .eq('deal_status', 'active')

  if (dealError) {
    console.error('Error fetching deals for sitemap:', dealError.message)
  }

  const urls = []

  // Add Static Pages
  urls.push({ loc: `${SITE_URL}/`, changefreq: 'daily', priority: '1.0' })
  urls.push({ loc: `${SITE_URL}/search`, changefreq: 'daily', priority: '0.8' })

  // Add Categories
  if (categories) {
    const catMap = new Map(categories.map((c) => [c.id, c]))

    categories.forEach((cat) => {
      let loc = `${SITE_URL}/category/${cat.slug}`
      if (cat.parent_id && catMap.has(cat.parent_id)) {
        const parent = catMap.get(cat.parent_id)
        if (parent) {
          loc = `${SITE_URL}/category/${parent.slug}/${cat.slug}`
        }
      }
      urls.push({
        loc,
        changefreq: 'weekly',
        priority: '0.7',
      })
    })
  }

  // Add Deals
  if (deals) {
    deals.forEach((deal) => {
      urls.push({
        loc: `${SITE_URL}/deal/${deal.id}`,
        lastmod: new Date(deal.created_at).toISOString().slice(0, 10),
        changefreq: 'weekly',
        priority: '0.6',
      })
    })
  }

  // Build XML
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>`

  const outputPath = path.join(__dirname, '../public/sitemap.xml')
  fs.writeFileSync(outputPath, xml, 'utf8')
  console.log(`Sitemap generated successfully at ${outputPath}`)
}

generate().catch(console.error)
