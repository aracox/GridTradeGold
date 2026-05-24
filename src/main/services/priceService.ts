// NOTE: The HSH API (apicheckpricev3.huasengheng.com) returns JSON, not XML.
// fast-xml-parser is kept as a dependency in case a fallback XML endpoint is needed,
// but the primary parser here is JSON.
import type { GoldPriceSnapshot } from '../db/schema'

type HshApiItem = {
  GoldType: string
  GoldCode: string
  Buy: string
  Sell: string
  BuyChange?: number | null
  SellChange?: number | null
  TimeUpdate: string
  [key: string]: unknown
}

function parsePrice(value: unknown): number {
  if (value === null || value === undefined) throw new Error('Price value is null/undefined')
  const str = String(value).replace(/,/g, '').trim()
  const num = parseFloat(str)
  if (isNaN(num)) throw new Error(`Invalid price: ${value}`)
  return num
}

export async function fetchHshGoldPrice(apiUrl: string): Promise<GoldPriceSnapshot> {
  const response = await fetch(apiUrl)
  if (!response.ok) throw new Error(`API HTTP error: ${response.status}`)

  const contentType = response.headers.get('content-type') ?? ''
  const body = await response.text()

  let items: HshApiItem[] = []

  if (contentType.includes('json') || body.trimStart().startsWith('[') || body.trimStart().startsWith('{')) {
    // JSON response (current API format)
    const parsed = JSON.parse(body)
    items = Array.isArray(parsed) ? parsed : [parsed]
  } else {
    // XML fallback — try parsing with fast-xml-parser
    const { XMLParser } = await import('fast-xml-parser')
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      removeNSPrefix: true,
      isArray: (name: string) => name === 'GoldPriceStruct'
    })
    const parsed = parser.parse(body)
    items = parsed?.ArrayOfGoldPriceStruct?.GoldPriceStruct ?? []
  }

  const hshItem = items.find(
    (item) => item.GoldType === 'HSH' && String(item.GoldCode) === '96.50'
  )

  if (!hshItem) throw new Error('HSH 96.50 gold price not found in API response')

  const fetchedAt = new Date().toISOString()

  return {
    id: crypto.randomUUID(),
    goldType: 'HSH',
    goldCode: '96.50',
    shopBuyPrice: parsePrice(hshItem.Buy),
    shopSellPrice: parsePrice(hshItem.Sell),
    buyChange: hshItem.BuyChange != null ? Number(hshItem.BuyChange) : undefined,
    sellChange: hshItem.SellChange != null ? Number(hshItem.SellChange) : undefined,
    timeUpdate: String(hshItem.TimeUpdate ?? fetchedAt),
    fetchedAt
  }
}

export function isStalePrice(
  timeUpdate: string,
  stalePriceThresholdMinutes: number
): boolean {
  const updateTime = new Date(timeUpdate).getTime()
  const now = Date.now()
  return now - updateTime > stalePriceThresholdMinutes * 60 * 1000
}
