export const MARKET_SOURCE_URLS = {
  currentPrice: {
    hsh96: "https://apicheckpricev3.huasengheng.com/api/Values/GetPrice"
  },

  thaiGoldHistorical: [
    {
      id: "goldtraders_current",
      label: "Gold Traders Association Current Price",
      type: "HTML" as const,
      priority: 1,
      category: "THAI_GOLD_PRICE",
      url: "https://classic.goldtraders.or.th/"
    },
    {
      id: "thai_gold_historical",
      label: "Thai Gold Historical Price",
      type: "HTML" as const,
      priority: 1,
      category: "THAI_GOLD_PRICE",
      url: "https://xn--42cah7d0cxcvbbb9x.com/ราคาทองย้อนหลัง/"
    }
  ],

  goldAndCommodityNews: [
    {
      id: "investing_xauusd_news",
      label: "Investing.com XAU/USD News",
      type: "HTML" as const,
      priority: 1,
      category: "GOLD_XAUUSD",
      url: "https://www.investing.com/currencies/xau-usd-news"
    },
    {
      id: "investing_commodities_news",
      label: "Investing.com Commodities News",
      type: "HTML" as const,
      priority: 1,
      category: "COMMODITIES",
      url: "https://www.investing.com/news/commodities-news"
    },
    {
      id: "investing_economic_indicators",
      label: "Investing.com Economic Indicators",
      type: "HTML" as const,
      priority: 2,
      category: "MACRO",
      url: "https://www.investing.com/news/economic-indicators"
    },
    {
      id: "investing_forex_news",
      label: "Investing.com Forex News",
      type: "HTML" as const,
      priority: 2,
      category: "USD_FX",
      url: "https://www.investing.com/news/forex-news"
    }
  ],

  oilAndEnergyNews: [
    {
      id: "oilprice_latest_world_energy",
      label: "OilPrice Latest Energy World News",
      type: "HTML" as const,
      priority: 1,
      category: "OIL_GEOPOLITICS",
      url: "https://oilprice.com/Latest-Energy-News/World-News/"
    },
    {
      id: "oilprice_crude_oil",
      label: "OilPrice Crude Oil",
      type: "HTML" as const,
      priority: 1,
      category: "OIL_PRICE",
      url: "https://oilprice.com/Energy/Crude-Oil/"
    },
    {
      id: "oilprice_energy_general",
      label: "OilPrice Energy General",
      type: "HTML" as const,
      priority: 2,
      category: "ENERGY_MARKET",
      url: "https://oilprice.com/Energy/Energy-General/"
    },
    {
      id: "eia_today_in_energy",
      label: "EIA Today in Energy RSS",
      type: "RSS" as const,
      priority: 1,
      category: "ENERGY_MARKET",
      url: "https://www.eia.gov/rss/todayinenergy.xml"
    },
    {
      id: "eia_press_releases",
      label: "EIA Press Releases RSS",
      type: "RSS" as const,
      priority: 2,
      category: "ENERGY_MARKET",
      url: "https://www.eia.gov/rss/press_rss.xml"
    }
  ],

  fedAndRatesNews: [
    {
      id: "federal_reserve_monetary_policy",
      label: "Federal Reserve Monetary Policy RSS",
      type: "RSS" as const,
      priority: 1,
      category: "FED_POLICY",
      url: "https://www.federalreserve.gov/feeds/press_monetary.xml"
    },
    {
      id: "federal_reserve_press_releases",
      label: "Federal Reserve Press Releases Page",
      type: "HTML" as const,
      priority: 2,
      category: "FED_POLICY",
      url: "https://www.federalreserve.gov/newsevents/pressreleases.htm"
    }
  ],

  cmeMarketContext: [
    {
      id: "cme_energy_events",
      label: "CME Economic Events Energy RSS",
      type: "RSS" as const,
      priority: 2,
      category: "ENERGY_MARKET",
      url: "https://feeds.feedburner.com/EconomicEventsEnergy"
    },
    {
      id: "cme_metals_video_commentary",
      label: "CME Metals Video Commentary RSS",
      type: "RSS" as const,
      priority: 3,
      category: "METALS_CONTEXT",
      url: "https://www.cmegroup.com/rss/metals-video-commentary.rss"
    }
  ],

  goldDemandAndCentralBank: [
    {
      id: "world_gold_council_data",
      label: "World Gold Council Goldhub Data",
      type: "HTML" as const,
      priority: 1,
      category: "CENTRAL_BANK_GOLD",
      url: "https://www.gold.org/goldhub/data"
    },
    {
      id: "world_gold_council_research",
      label: "World Gold Council Research",
      type: "HTML" as const,
      priority: 1,
      category: "GOLD_DEMAND",
      url: "https://www.gold.org/goldhub/research"
    },
    {
      id: "goldbroker_rss",
      label: "GoldBroker RSS",
      type: "RSS" as const,
      priority: 3,
      category: "GOLD_COMMENTARY",
      url: "https://www.goldbroker.com/en/news.rss"
    }
  ],

  optionalBroadMarketNews: [
    {
      id: "newsquawk_rss",
      label: "Newsquawk RSS",
      type: "RSS" as const,
      priority: 3,
      category: "BROAD_MARKET",
      url: "https://www.newsquawk.com/blog/feed.rss"
    },
    {
      id: "marketwatch_rss_directory",
      label: "MarketWatch RSS Directory",
      type: "HTML" as const,
      priority: 3,
      category: "BROAD_MARKET",
      url: "https://www.marketwatch.com/site/rss"
    }
  ]
}

export type MarketSourceConfig = {
  id: string
  label: string
  type: 'RSS' | 'HTML'
  priority: number
  category: string
  url: string
}
