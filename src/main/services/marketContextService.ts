import Parser from 'rss-parser'
import * as cheerio from 'cheerio'
import crypto from 'crypto'
import { getDb, getSettings } from '../db/database'
import type {
  AppSettings,
  MarketSourceStatus,
  MarketNewsTag,
  MarketNewsImpact,
  MarketNewsItem,
  MarketAnalysisReport
} from '../db/schema'
import { MARKET_SOURCE_URLS } from './marketSources'

// Initialize rss-parser
const parser = new Parser()

// Helper to filter out noise links from generic HTML parsing
const IGNORE_KEYWORDS = [
  'privacy', 'terms', 'cookies', 'contact', 'about', 'subscribe', 'advertise', 'careers',
  'newsletter', 'sign in', 'login', 'register', 'home', 'search', 'menu', 'facebook', 'twitter',
  'linkedin', 'youtube', 'rss', 'sitemap', 'help', 'feedback', 'disclaimer', 'privacy-policy'
]

function isNoiseLink(title: string): boolean {
  const lower = title.toLowerCase()
  if (title.length < 15) return true
  if (IGNORE_KEYWORDS.some((kw) => lower.includes(kw))) return true
  return false
}

// Map configuration categories to user settings toggles
function isSourceEnabled(category: string, settings: AppSettings): boolean {
  const ext = settings.externalMarketData
  if (!ext.enableExternalMarketContext) return false

  switch (category) {
    case 'THAI_GOLD_PRICE':
      return ext.enableThaiHistoricalPriceContext
    case 'GOLD_XAUUSD':
    case 'COMMODITIES':
    case 'MACRO':
    case 'USD_FX':
    case 'BROAD_MARKET':
      return ext.enableMacroNews
    case 'OIL_GEOPOLITICAL':
    case 'OIL_PRICE':
    case 'ENERGY_MARKET':
    case 'METALS_CONTEXT':
      return ext.enableOilAndEnergyNews
    case 'FED_POLICY':
      return ext.enableFedAndRatesNews
    case 'CENTRAL_BANK_GOLD':
    case 'GOLD_DEMAND':
    case 'GOLD_COMMENTARY':
      return ext.enableGoldDemandNews
    default:
      return true
  }
}

// Scrape helper with timeout
async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController()
  const id = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    })
    clearTimeout(id)
    return response
  } catch (err) {
    clearTimeout(id)
    throw err
  }
}

// Classify tags based on keywords
function classifyTags(text: string): MarketNewsTag[] {
  const lower = text.toLowerCase()
  const tags: MarketNewsTag[] = []

  if (lower.includes('war') || lower.includes('invasion') || lower.includes('conflict') || lower.includes('missile') || lower.includes('attack') || lower.includes('combat') || lower.includes('military') || lower.includes('strike')) {
    tags.push('WAR')
  }
  if (lower.includes('geopolit') || lower.includes('tension') || lower.includes('escalat') || lower.includes('sanction') || lower.includes('crisis') || lower.includes('iran') || lower.includes('ukraine') || lower.includes('russia') || lower.includes('middle east')) {
    tags.push('GEOPOLITICAL_RISK')
  }
  if (lower.includes('oil') || lower.includes('crude') || lower.includes('brent') || lower.includes('wti')) {
    tags.push('OIL_PRICE')
  }
  if (lower.includes('energy') || lower.includes('gas price') || lower.includes('lng') || lower.includes('hormuz') || lower.includes('power crisis')) {
    tags.push('ENERGY_SHOCK')
  }
  if (lower.includes('inflation') || lower.includes('cpi') || lower.includes('ppi') || lower.includes('disinflation') || lower.includes('consumer price')) {
    tags.push('INFLATION')
  }
  if (lower.includes('fed ') || lower.includes('fed\'') || lower.includes('federal reserve') || lower.includes('rate cut') || lower.includes('rate hike') || lower.includes('fomc') || lower.includes('powell') || lower.includes('hawkish') || lower.includes('dovish')) {
    tags.push('FED_POLICY')
  }
  if (lower.includes('usd') || lower.includes('dollar') || lower.includes('greenback') || lower.includes('dxy')) {
    tags.push('USD')
  }
  if (lower.includes('yield') || lower.includes('treasury') || lower.includes('bond')) {
    tags.push('TREASURY_YIELD')
  }
  if (lower.includes('central bank') || lower.includes('reserves') || lower.includes('gold buying') || lower.includes('gold reserve')) {
    tags.push('CENTRAL_BANK_GOLD')
  }
  if (lower.includes('gold demand') || lower.includes('jewelry') || lower.includes('demand')) {
    tags.push('GOLD_DEMAND')
  }
  if (lower.includes('recession') || lower.includes('soft landing') || lower.includes('hard landing') || lower.includes('growth slowing')) {
    tags.push('RECESSION_RISK')
  }
  if (lower.includes('bank stress') || lower.includes('financial crisis') || lower.includes('liquidity') || lower.includes('default') || lower.includes('banking crisis')) {
    tags.push('FINANCIAL_STRESS')
  }
  if (lower.includes('safe haven') || lower.includes('risk aversion') || lower.includes('flight to safety') || lower.includes('safe-haven')) {
    tags.push('SAFE_HAVEN')
  }
  if (lower.includes('commodity') || lower.includes('commodities')) {
    tags.push('COMMODITY_SHOCK')
  }
  if (lower.includes('xau') || lower.includes('gold spot') || lower.includes('spot gold') || lower.includes('gold price') || lower.includes('gold rise') || lower.includes('gold fall')) {
    tags.push('XAUUSD')
  }
  if (lower.includes('thai gold') || lower.includes('ราคาทอง') || lower.includes('สมาคมค้าทองคำ')) {
    tags.push('THAI_GOLD_PRICE')
  }
  if (lower.includes('local market') || lower.includes('huasengheng') || lower.includes('เยาวราช')) {
    tags.push('LOCAL_MARKET')
  }
  if (lower.includes('regulation') || lower.includes('reporting rule') || lower.includes('tax') || lower.includes('กฎหมาย') || lower.includes('ปปง.')) {
    tags.push('THAI_REGULATION')
  }

  if (tags.length === 0) {
    tags.push('OTHER')
  }
  return Array.from(new Set(tags))
}

// Evaluate market impact of a headline
function evaluateImpact(text: string, tags: MarketNewsTag[]): { impact: MarketNewsImpact; score: number } {
  const lower = text.toLowerCase()
  let score = 0

  // High-priority Bullish keywords (+2)
  const highPriorityBullish = [
    'war', 'conflict', 'geopolitical tension', 'missile', 'attack', 'invasion', 'crisis', 'escalation',
    'oil spike', 'oil price spike', 'crude rises', 'brent rises', 'wti rises', 'strait of hormuz', 'red sea',
    'iran', 'ukraine', 'russia', 'middle east', 'inflation higher', 'sticky inflation', 'rate cut', 'dovish fed',
    'weak dollar', 'dollar falls', 'treasury yields fall', 'yields drop', 'central bank gold buying',
    'gold reserves', 'recession fears', 'banking stress', 'safe haven', 'risk aversion', 'financial crisis'
  ]

  // High-priority Bearish keywords (-2)
  const highPriorityBearish = [
    'ceasefire', 'peace deal', 'de-escalation', 'geopolitical easing', 'fed rate hike', 'hawkish fed',
    'strong dollar', 'dollar rises', 'treasury yields rise', 'yields spike', 'equities rally',
    'oil prices fall', 'oil plunges', 'crude falls', 'brent falls', 'lower inflation', 'disinflation',
    'risk-on', 'profit taking', 'gold falls', 'gold slips', 'gold declines'
  ]

  // Normal Bullish keywords (+1)
  const normalBullish = [
    'gold buying', 'gold demand', 'commodity rises', 'gold hub', 'buying gold'
  ]

  // Normal Bearish keywords (-1)
  const normalBearish = [
    'commodity falls', 'gold demand drops', 'selling gold'
  ]

  let matchedBullish = false
  let matchedBearish = false

  for (const kw of highPriorityBullish) {
    if (lower.includes(kw)) {
      score += 2
      matchedBullish = true
    }
  }

  for (const kw of highPriorityBearish) {
    if (lower.includes(kw)) {
      score -= 2
      matchedBearish = true
    }
  }

  for (const kw of normalBullish) {
    if (lower.includes(kw) && !matchedBullish) {
      score += 1
    }
  }

  for (const kw of normalBearish) {
    if (lower.includes(kw) && !matchedBearish) {
      score -= 1
    }
  }

  let impact: MarketNewsImpact = 'UNKNOWN'
  if (score > 0) {
    impact = 'BULLISH_GOLD'
  } else if (score < 0) {
    impact = 'BEARISH_GOLD'
  } else {
    const hasRelevantTags = tags.some((t) => t !== 'OTHER')
    impact = hasRelevantTags ? 'NEUTRAL' : 'UNKNOWN'
  }

  return { impact, score }
}

// Main function to refresh context from static URLs
export async function refreshMarketContext(force = false): Promise<{ success: boolean; warnings: string[] }> {
  const db = getDb()
  const settings = getSettings()
  const ext = settings.externalMarketData

  const cacheMs = ext.cacheMinutes * 60 * 1000
  const nowStr = new Date().toISOString()
  const nowMs = Date.now()

  // Check cache unless forced
  if (!force && db.data.marketSourceStatuses.length > 0) {
    const lastFetch = Math.max(...db.data.marketSourceStatuses.map((s) => new Date(s.fetchedAt).getTime()))
    if (nowMs - lastFetch < cacheMs) {
      return { success: true, warnings: ['Reused cached news context (within cache window)'] }
    }
  }

  const warnings: string[] = []
  const fetchedNewsItems: MarketNewsItem[] = []
  const newStatuses: MarketSourceStatus[] = []

  // Build list of flat sources
  const flatSources = [
    ...MARKET_SOURCE_URLS.thaiGoldHistorical,
    ...MARKET_SOURCE_URLS.goldAndCommodityNews,
    ...MARKET_SOURCE_URLS.oilAndEnergyNews,
    ...MARKET_SOURCE_URLS.fedAndRatesNews,
    ...MARKET_SOURCE_URLS.cmeMarketContext,
    ...MARKET_SOURCE_URLS.goldDemandAndCentralBank,
    ...MARKET_SOURCE_URLS.optionalBroadMarketNews
  ]

  for (const source of flatSources) {
    if (!isSourceEnabled(source.category, settings)) {
      newStatuses.push({
        sourceId: source.id,
        label: source.label,
        url: source.url,
        type: source.type,
        category: source.category,
        priority: source.priority,
        status: 'SKIPPED',
        fetchedAt: nowStr,
        itemCount: 0,
        error: null
      })
      continue
    }

    try {
      const response = await fetchWithTimeout(source.url, ext.sourceTimeoutMs)
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`)
      }

      let itemCount = 0

      if (source.type === 'RSS') {
        const xmlText = await response.text()
        const feed = await parser.parseString(xmlText)
        const entries = feed.items.slice(0, ext.maxItemsPerSource)

        for (const item of entries) {
          const title = item.title?.trim()
          if (!title) continue

          const textForAnalysis = `${title} ${item.contentSnippet || ''}`
          const tags = classifyTags(textForAnalysis)
          const { impact, score } = evaluateImpact(textForAnalysis, tags)

          fetchedNewsItems.push({
            id: crypto.randomUUID(),
            sourceId: source.id,
            sourceLabel: source.label,
            sourceUrl: source.url,
            title,
            url: item.link,
            publishedAt: item.isoDate || item.pubDate || nowStr,
            summary: item.contentSnippet?.slice(0, 300) || null,
            fetchedAt: nowStr,
            tags,
            impact,
            impactScore: score
          })
          itemCount++
        }
      } else {
        // HTML Scraper using cheerio
        const htmlText = await response.text()
        const $ = cheerio.load(htmlText)
        const selectors = ['article a', 'h1 a', 'h2 a', 'h3 a', '.title a', '.articleItem a']
        const seenUrls = new Set<string>()

        for (const selector of selectors) {
          if (itemCount >= ext.maxItemsPerSource) break

          $(selector).each((_, el) => {
            if (itemCount >= ext.maxItemsPerSource) return

            const title = $(el).text().trim()
            let href = $(el).attr('href')

            if (!title || !href || isNoiseLink(title)) return

            // Standardize relative links
            try {
              if (href.startsWith('/')) {
                const urlObj = new URL(source.url)
                href = urlObj.origin + href
              } else if (!href.startsWith('http')) {
                const urlObj = new URL(source.url)
                href = urlObj.origin + '/' + href
              }
            } catch {
              return
            }

            if (seenUrls.has(href)) return
            seenUrls.add(href)

            const tags = classifyTags(title)
            const { impact, score } = evaluateImpact(title, tags)

            fetchedNewsItems.push({
              id: crypto.randomUUID(),
              sourceId: source.id,
              sourceLabel: source.label,
              sourceUrl: source.url,
              title,
              url: href,
              publishedAt: nowStr,
              summary: null,
              fetchedAt: nowStr,
              tags,
              impact,
              impactScore: score
            })
            itemCount++
          })
        }
      }

      newStatuses.push({
        sourceId: source.id,
        label: source.label,
        url: source.url,
        type: source.type,
        category: source.category,
        priority: source.priority,
        status: 'SUCCESS',
        fetchedAt: nowStr,
        itemCount,
        error: null
      })

    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err)
      warnings.push(`Source [${source.label}] failed: ${errMsg}`)
      newStatuses.push({
        sourceId: source.id,
        label: source.label,
        url: source.url,
        type: source.type,
        category: source.category,
        priority: source.priority,
        status: 'FAILED',
        fetchedAt: nowStr,
        itemCount: 0,
        error: errMsg
      })
    }
  }

  // Deduplicate and merge news items by URL or title
  const existingItems = db.data.marketNewsItems || []
  const uniqueItemsMap = new Map<string, MarketNewsItem>()

  // Hydrate map with existing items
  for (const item of existingItems) {
    const key = item.url || item.title
    uniqueItemsMap.set(key, item)
  }

  // Overwrite or append with newly fetched ones
  for (const item of fetchedNewsItems) {
    const key = item.url || item.title
    uniqueItemsMap.set(key, item)
  }

  // Sort and filter recent
  const cutoffTime = nowMs - ext.marketNewsLookbackDays * 24 * 60 * 60 * 1000
  let allItems = Array.from(uniqueItemsMap.values())
    .filter((item) => {
      const pubTime = item.publishedAt ? new Date(item.publishedAt).getTime() : nowMs
      return pubTime >= cutoffTime
    })
    .sort((a, b) => {
      const aTime = a.publishedAt ? new Date(a.publishedAt).getTime() : 0
      const bTime = b.publishedAt ? new Date(b.publishedAt).getTime() : 0
      return bTime - aTime // descending (newest first)
    })

  // Enforce total news items limit
  if (allItems.length > ext.maxTotalNewsItems) {
    allItems = allItems.slice(0, ext.maxTotalNewsItems)
  }

  // Write back to DB
  db.data.marketNewsItems = allItems
  db.data.marketSourceStatuses = newStatuses

  // Limit storage size of items
  if (db.data.marketNewsItems.length > 1000) {
    db.data.marketNewsItems = db.data.marketNewsItems.slice(db.data.marketNewsItems.length - 1000)
  }
  if (db.data.marketSourceStatuses.length > 500) {
    db.data.marketSourceStatuses = db.data.marketSourceStatuses.slice(db.data.marketSourceStatuses.length - 500)
  }

  db.data.metadata.updatedAt = nowStr
  await db.write()

  return { success: true, warnings }
}

// Run Analysis Heuristics and generate Thai report
export async function runMarketAnalysis(): Promise<MarketAnalysisReport> {
  const db = getDb()
  const settings = getSettings()
  const ext = settings.externalMarketData

  const nowStr = new Date().toISOString()
  const nowMs = Date.now()

  // Retrieve current gold prices
  let shopBuyPrice = 0
  let shopSellPrice = 0
  try {
    const response = await fetch(MARKET_SOURCE_URLS.currentPrice.hsh96)
    if (response.ok) {
      const data = await response.json()
      if (data && data.length > 0) {
        const item = data.find((d: { Code: string }) => d.Code === '96.50')
        if (item) {
          shopBuyPrice = item.BuyValue
          shopSellPrice = item.SellValue
        }
      }
    }
  } catch (err) {
    console.error('Failed to fetch latest price in analysis:', err)
  }

  // Fallback to local snapshot price if API fails
  if (shopBuyPrice === 0 && db.data.priceSnapshots.length > 0) {
    const latest = db.data.priceSnapshots[db.data.priceSnapshots.length - 1]
    shopBuyPrice = latest.shopBuyPrice
    shopSellPrice = latest.shopSellPrice
  }

  const currentMidPrice = shopBuyPrice > 0 ? (shopBuyPrice + shopSellPrice) / 2 : undefined
  const currentSpread = shopBuyPrice > 0 ? shopSellPrice - shopBuyPrice : undefined
  const currentSpreadPercent = (currentSpread && currentMidPrice) ? (currentSpread / currentMidPrice) * 100 : undefined

  // Filter historical price points within lookback days
  const cutoffTime = nowMs - ext.marketNewsLookbackDays * 24 * 60 * 60 * 1000
  const localSnapshots = (db.data.priceSnapshots || []).filter(
    (s) => new Date(s.fetchedAt).getTime() >= cutoffTime
  )

  const pricePoints = localSnapshots.map((s) => (s.shopBuyPrice + s.shopSellPrice) / 2)
  if (currentMidPrice !== undefined) {
    pricePoints.push(currentMidPrice)
  }

  const pricePointCount = pricePoints.length
  let startMidPrice = pricePoints[0]
  let endMidPrice = pricePoints[pricePoints.length - 1]
  let priceChange = (startMidPrice !== undefined && endMidPrice !== undefined) ? endMidPrice - startMidPrice : undefined
  let priceChangePercent = (priceChange !== undefined && startMidPrice) ? (priceChange / startMidPrice) * 100 : undefined

  let highMidPrice = pricePoints.length > 0 ? Math.max(...pricePoints) : undefined
  let lowMidPrice = pricePoints.length > 0 ? Math.min(...pricePoints) : undefined
  let rangePercent = (highMidPrice !== undefined && lowMidPrice !== undefined) ? ((highMidPrice - lowMidPrice) / lowMidPrice) * 100 : undefined

  let distanceFromHighPercent = (highMidPrice !== undefined && endMidPrice !== undefined) ? ((highMidPrice - endMidPrice) / highMidPrice) * 100 : undefined
  let distanceFromLowPercent = (endMidPrice !== undefined && lowMidPrice !== undefined) ? ((endMidPrice - lowMidPrice) / lowMidPrice) * 100 : undefined

  let sumDiffs = 0
  for (let i = 1; i < pricePoints.length; i++) {
    const pPrev = pricePoints[i - 1]
    const pCurr = pricePoints[i]
    sumDiffs += Math.abs(pCurr - pPrev) / pPrev * 100
  }
  const averageAbsoluteMovePercent = pricePoints.length > 1 ? sumDiffs / (pricePoints.length - 1) : 0

  // Sentiment Analysis from recent stored news
  const newsItems = (db.data.marketNewsItems || []).filter(
    (n) => new Date(n.fetchedAt).getTime() >= cutoffTime
  )

  let bullishNewsCount = 0
  let bearishNewsCount = 0
  let neutralNewsCount = 0
  let unknownNewsCount = 0

  let bullishScore = 0
  let bearishScore = 0

  for (const news of newsItems) {
    if (news.impact === 'BULLISH_GOLD') bullishNewsCount++
    else if (news.impact === 'BEARISH_GOLD') bearishNewsCount++
    else if (news.impact === 'NEUTRAL') neutralNewsCount++
    else unknownNewsCount++

    // High-priority news items impact scores
    const isHighPriority = news.tags.some(
      (t) => t !== 'OTHER' && t !== 'LOCAL_MARKET' && t !== 'THAI_REGULATION'
    )
    if (isHighPriority) {
      if (news.impactScore > 0) {
        bullishScore += news.impactScore
      } else if (news.impactScore < 0) {
        bearishScore += Math.abs(news.impactScore)
      }
    }
  }

  let macroContext: 'BULLISH_GOLD' | 'BEARISH_GOLD' | 'MIXED_OR_NEUTRAL' = 'MIXED_OR_NEUTRAL'
  if (bullishScore >= bearishScore + 3) {
    macroContext = 'BULLISH_GOLD'
  } else if (bearishScore >= bullishScore + 3) {
    macroContext = 'BEARISH_GOLD'
  }

  // Price regime determination
  let marketRegime: MarketAnalysisReport['marketRegime'] = 'INSUFFICIENT_DATA'
  let suggestedGridMode: MarketAnalysisReport['suggestedGridMode'] = 'NO_SUGGESTION'
  let confidence: MarketAnalysisReport['confidence'] = 'LOW'

  if (pricePointCount < 5) {
    marketRegime = 'INSUFFICIENT_DATA'
    suggestedGridMode = 'NO_SUGGESTION'
    confidence = 'LOW'
  } else {
    if (priceChangePercent !== undefined && distanceFromHighPercent !== undefined && priceChangePercent >= 2 && distanceFromHighPercent <= 1.5) {
      marketRegime = 'UPTREND'
      suggestedGridMode = 'UPSIDE_BREAKOUT'
      confidence = 'MEDIUM'
    } else if (priceChangePercent !== undefined && priceChangePercent <= -2) {
      marketRegime = 'DOWNTREND'
      suggestedGridMode = 'DOWNSIDE_BUY_THE_DIP'
      confidence = 'MEDIUM'
    } else if (priceChangePercent !== undefined && rangePercent !== undefined && Math.abs(priceChangePercent) < 2 && rangePercent >= 2) {
      marketRegime = 'SIDEWAYS'
      suggestedGridMode = 'CENTERED'
      confidence = 'MEDIUM'
    } else {
      marketRegime = 'VOLATILE_UNCLEAR'
      suggestedGridMode = 'CENTERED'
      confidence = 'LOW'
    }
  }

  // Confidence adjustments based on macroContext
  if (marketRegime !== 'INSUFFICIENT_DATA') {
    const supports =
      (marketRegime === 'UPTREND' && macroContext === 'BULLISH_GOLD') ||
      (marketRegime === 'DOWNTREND' && macroContext === 'BEARISH_GOLD') ||
      ((marketRegime === 'SIDEWAYS' || marketRegime === 'VOLATILE_UNCLEAR') && macroContext === 'MIXED_OR_NEUTRAL')

    const conflicts =
      (marketRegime === 'UPTREND' && macroContext === 'BEARISH_GOLD') ||
      (marketRegime === 'DOWNTREND' && macroContext === 'BULLISH_GOLD')

    if (supports) {
      if (confidence === 'LOW') confidence = 'MEDIUM'
      else if (confidence === 'MEDIUM') confidence = 'HIGH'
    } else if (conflicts) {
      if (confidence === 'HIGH') confidence = 'MEDIUM'
      else if (confidence === 'MEDIUM') confidence = 'LOW'
    }
  }

  // Get active source warnings
  const warnings = db.data.marketSourceStatuses
    .filter((s) => s.status === 'FAILED')
    .map((s) => `${s.label}: ${s.error || 'Unknown Error'}`)

  const dataSourcesUsed = db.data.marketSourceStatuses
    .filter((s) => s.status === 'SUCCESS')
    .map((s) => s.label)

  // Top Macro Factors
  const highPriorityBullishCount = newsItems.filter(
    (n) => n.impact === 'BULLISH_GOLD' && n.tags.some((t) => t !== 'OTHER')
  ).length
  const highPriorityBearishCount = newsItems.filter(
    (n) => n.impact === 'BEARISH_GOLD' && n.tags.some((t) => t !== 'OTHER')
  ).length

  // Build Macro context summary Th
  let macroSummaryTh = 'ปัจจัยข่าวมหภาคโดยรวมอยู่ในเกณฑ์เป็นกลางหรือผสมผสาน'
  if (macroContext === 'BULLISH_GOLD') {
    macroSummaryTh = 'ปัจจัยข่าวมหภาคส่วนใหญ่สนับสนุนราคาทองคำในทิศทางเชิงบวก (Bullish) อย่างมีนัยสำคัญ'
  } else if (macroContext === 'BEARISH_GOLD') {
    macroSummaryTh = 'ปัจจัยข่าวมหภาคส่วนใหญ่กดดันราคาทองคำในทิศทางเชิงลบ (Bearish) อย่างมีนัยสำคัญ'
  }

  // Generate Thai report text
  const regimeTh = {
    UPTREND: 'แนวโน้มขาขึ้น (Uptrend)',
    DOWNTREND: 'แนวโน้มขาลง (Downtrend)',
    SIDEWAYS: 'แกว่งตัวออกด้านข้าง (Sideways)',
    VOLATILE_UNCLEAR: 'ผันผวนและทิศทางไม่ชัดเจน (Volatile / Unclear)',
    INSUFFICIENT_DATA: 'ข้อมูลราคาไม่เพียงพอในการวิเคราะห์'
  }[marketRegime]

  const modeTh = {
    DOWNSIDE_BUY_THE_DIP: 'ซื้อเมื่อย่อตัว (Buy the Dip)',
    UPSIDE_BREAKOUT: 'ซื้อเมื่อทะลุแนวต้าน (Breakout)',
    CENTERED: 'วางตารางสมมาตรรอบราคากลาง (Centered)',
    NO_SUGGESTION: 'ไม่มีคำแนะนำ'
  }[suggestedGridMode]

  const confidenceTh = {
    LOW: 'ต่ำ (Low)',
    MEDIUM: 'ปานกลาง (Medium)',
    HIGH: 'สูง (High)'
  }[confidence]

  let reportTextTh = ''
  if (marketRegime === 'INSUFFICIENT_DATA') {
    reportTextTh = `**สรุปภาพรวม:** ข้อมูลดิบไม่เพียงพอในการสร้างบทวิเคราะห์เชิงเทคนิค
เนื่องจากต้องการข้อมูลราคาทองคำอย่างน้อย 5 จุดข้อมูลในฐานระบบ (ปัจจุบันมี ${pricePointCount} จุด) กรุณารอระบบทำเกลียวประวัติราคาหรือใช้งานไประยะหนึ่งก่อนกดประเมินใหม่`
  } else {
    reportTextTh = `### 1. สรุปภาพรวม (Overview)
จากข้อมูลราคาทองคำ 96.5% ที่มีอยู่ร่วมกับข่าวมหภาคจากแหล่งข้อมูลที่กำหนด ระบบประเมินทิศทางตลาดเป็น **${regimeTh}** ด้วยระดับความมั่นใจ **${confidenceTh}** ระบบจึงแนะนำโหมดบอทแบบ **${modeTh}** เป็นแนวทางเบื้องต้น

### 2. ข้อมูลราคาที่ใช้ (Price Metrics)
* ราคากลางล่าสุด: ฿${currentMidPrice ? currentMidPrice.toLocaleString() : '—'} (ซื้อ: ฿${shopSellPrice ? shopSellPrice.toLocaleString() : '—'} / ขายคืน: ฿${shopBuyPrice ? shopBuyPrice.toLocaleString() : '—'})
* การเปลี่ยนแปลงราคากลางในช่วงวิเคราะห์: ${priceChangePercent !== undefined ? priceChangePercent.toFixed(2) : '—'}% (ปรับตัว ${priceChange !== undefined && priceChange >= 0 ? 'เพิ่มขึ้น' : 'ลดลง'} ฿${priceChange ? Math.abs(priceChange).toLocaleString() : '—'})
* ราคากลางสูงสุดในรอบวิเคราะห์: ฿${highMidPrice ? highMidPrice.toLocaleString() : '—'}
* ราคากลางต่ำสุดในรอบวิเคราะห์: ฿${lowMidPrice ? lowMidPrice.toLocaleString() : '—'}
* ความกว้างของช่วงราคา (Range): ${rangePercent !== undefined ? rangePercent.toFixed(2) : '—'}%
* ระยะห่างจากราคาสูงสุด: ${distanceFromHighPercent !== undefined ? distanceFromHighPercent.toFixed(2) : '—'}%
* ระยะห่างจากราคาต่ำสุด: ${distanceFromLowPercent !== undefined ? distanceFromLowPercent.toFixed(2) : '—'}%
* ค่าเฉลี่ยการเคลื่อนไหวรายวัน (Volatility Index): ${averageAbsoluteMovePercent.toFixed(2)}%

### 3. ปัจจัยข่าวและมหภาค (Macro News Context)
* ${macroSummaryTh}
* จำนวนข่าวหนุนทองคำ (Bullish): ${bullishNewsCount} ข่าว (ความเข้มข้นข่าวสำคัญสูง: ${highPriorityBullishCount})
* จำนวนข่าวกดดันทองคำ (Bearish): ${bearishNewsCount} ข่าว (ความเข้มข้นข่าวสำคัญสูง: ${highPriorityBearishCount})
* จำนวนข่าวเป็นกลาง/ทั่วไป (Neutral): ${neutralNewsCount} ข่าว
* ปัจจัยขับเคลื่อนหลัก: ${newsItems.slice(0, 3).map(n => `"${n.title}" (${n.sourceLabel})`).join(', ') || 'ไม่มีข้อมูลข่าวเด่นสำคัญ'}

### 4. สภาวะตลาดและคำแนะนำโหมดกริต (Market Regime & Grid Suggestion)
* **สภาวะตลาดปัจจุบัน:** ${regimeTh}
* **โหมดกริตที่แนะนำ:** ${modeTh}
* **ระดับความเชื่อมั่น:** ${confidenceTh}

**เหตุผลสนับสนุน (Rationale):**
${
  marketRegime === 'UPTREND'
    ? `ราคากำลังมีแรงเฉื่อยขาขึ้น (Momentum) แข็งแกร่งและอยู่ใกล้เคียงระดับสูงสุดของกรอบวิเคราะห์ การใช้ระบบ Breakout จะช่วยเกาะทิศทางตามแนวโน้มเพื่อลดโอกาสพลาดโอกาสทำกำไรกรณีราคาวิ่งต่อเนื่อง`
    : marketRegime === 'DOWNTREND'
    ? `ราคามีทิศทางปรับฐานเป็นแนวโน้มขาลง การเปิดหน้าซื้อในจังหวะดิ่งตัว (Buy the Dip) จึงเป็นแนวทางระมัดระวัง (Conservative) เพื่อรอให้ราคาลงลึกและได้เปรียบต้นทุนก่อนสะสมรอบใหม่`
    : `ราคามีการแกว่งตัวในกรอบกว้างและไม่มีทิศทางแน่ชัด (Sideways) การวางตารางกริตแบบสมมาตรรอบราคากลาง (Centered) จะช่วยเก็บรอบสวิงทำกำไรได้ดีที่สุดทั้งสองฝั่ง`
}

### 5. ข้อควรระวัง (Operational Warnings & Caveats)
* บทวิเคราะห์นี้สร้างขึ้นจาก heuristic ทางสถิติและข่าวสารเพื่อประกอบการพิจารณาเบื้องต้นเท่านั้น **ไม่ใช่คำแนะนำทางการลงทุน**
* แพลตฟอร์ม Gold NOW ของฮั่วเซ่งเฮงและราคาในร้านทองจริงคือราคาอ้างอิงหลัก กรุณาตรวจสอบและอ้างอิงข้อมูลบนหน้าแอปลิเคชันจริงก่อนยืนยันกดบันทึกและส่งคำสั่งซื้อขายกริตเสมอ`
  }

  // Generate report object
  const report: MarketAnalysisReport = {
    id: crypto.randomUUID(),
    createdAt: nowStr,
    lookbackDays: ext.marketNewsLookbackDays,
    dataSourcesUsed,
    sourceStatuses: db.data.marketSourceStatuses,
    warnings,
    pricePointCount,
    newsItemCount: newsItems.length,
    currentShopBuyPrice: shopBuyPrice || undefined,
    currentShopSellPrice: shopSellPrice || undefined,
    currentMidPrice: currentMidPrice || undefined,
    currentSpread: currentSpread || undefined,
    currentSpreadPercent: currentSpreadPercent || undefined,
    startMidPrice: startMidPrice || undefined,
    endMidPrice: endMidPrice || undefined,
    priceChange: priceChange || undefined,
    priceChangePercent: priceChangePercent || undefined,
    highMidPrice: highMidPrice || undefined,
    lowMidPrice: lowMidPrice || undefined,
    rangePercent: rangePercent || undefined,
    distanceFromHighPercent: distanceFromHighPercent || undefined,
    distanceFromLowPercent: distanceFromLowPercent || undefined,
    averageAbsoluteMovePercent,
    bullishNewsCount,
    bearishNewsCount,
    neutralNewsCount,
    unknownNewsCount,
    highPriorityBullishCount,
    highPriorityBearishCount,
    marketRegime,
    suggestedGridMode,
    confidence,
    macroContextSummaryTh: macroSummaryTh,
    reportTextTh
  }

  // Save report to db
  db.data.marketAnalysisReports = db.data.marketAnalysisReports || []
  db.data.marketAnalysisReports.push(report)

  // Enforce report history limit
  if (db.data.marketAnalysisReports.length > 100) {
    db.data.marketAnalysisReports = db.data.marketAnalysisReports.slice(db.data.marketAnalysisReports.length - 100)
  }

  db.data.metadata.updatedAt = nowStr
  await db.write()

  return report
}
