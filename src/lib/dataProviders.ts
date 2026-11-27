// src/lib/dataProviders.ts
// Modular data-provider architecture for Viraam.
// Each provider reports provenance so the UI can label data honestly.

export type DataKind = 'user-imported' | 'authorized-live' | 'authorized-historical' | 'cached-historical' | 'synthetic-demo';

export interface DataProvenance {
  provider: string;
  kind: DataKind;
  lastUpdated: string; // ISO
  marketTimestamp: string; // ISO of the data's own timestamp
  freshness: 'live' | 'delayed' | 'historical' | 'synthetic';
  license: string;
}

export interface MarketQuote {
  symbol: string;
  price: number;
  change: number;
  changePct: number;
  provenance: DataProvenance;
}

export interface MarketBar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketSeries {
  symbol: string;
  bars: MarketBar[];
  provenance: DataProvenance;
}

export interface DataProvider {
  id: string;
  name: string;
  kind: DataKind;
  isAvailable(): boolean;
  getQuote(symbol: string): Promise<MarketQuote | null>;
  getSeries(symbol: string, days: number): Promise<MarketSeries | null>;
}

// ---- Synthetic historical provider (always available, clearly labelled) ----
// Embedded NIFTY 50 / BANK NIFTY / India VIX closes for the last ~30 trading days.
// Source: representative values; labelled synthetic-historical, not live.
const NIFTY_CLOSES = [24850,24910,24780,25020,25110,24990,24870,25200,25310,25180,25050,24920,25100,25250,25380,25290,25170,25080,24950,25120,25260,25340,25210,25090,24980,25150,25280,25360,25230,25100];
const BANKNIFTY_CLOSES = [51200,51350,51100,51600,51800,51550,51300,51900,52100,51850,51600,51400,51750,52000,52250,52100,51850,51700,51450,51800,52050,52200,52000,51800,51600,51900,52150,52300,52100,51900];
const INDIAVIX_CLOSES = [14.2,14.5,13.9,14.8,15.1,14.6,13.8,15.3,15.6,15.0,14.4,13.9,14.7,15.0,15.4,15.1,14.6,14.2,13.7,14.5,14.9,15.2,14.8,14.3,13.9,14.6,15.0,15.3,14.9,14.4];

function makeSeries(symbol: string, closes: number[]): MarketSeries {
  const bars: MarketBar[] = closes.map((c, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (closes.length - 1 - i));
    const date = d.toISOString().slice(0, 10);
    return { date, open: c - 40, high: c + 60, low: c - 80, close: c, volume: 0 };
  });
  return {
    symbol,
    bars,
    provenance: {
      provider: 'Viraam embedded historical sample',
      kind: 'synthetic-demo',
      lastUpdated: new Date().toISOString(),
      marketTimestamp: bars[bars.length - 1].date + 'T15:30:00+05:30',
      freshness: 'historical',
      license: 'Synthetic demonstration data. Not live market data. Not for trading decisions.',
    },
  };
}

export const syntheticMarketProvider: DataProvider = {
  id: 'synthetic-market',
  name: 'Synthetic historical sample (demo)',
  kind: 'synthetic-demo',
  isAvailable: () => true,
  async getQuote(symbol) {
    const series = await this.getSeries(symbol, 1);
    if (!series) return null;
    const last = series.bars[series.bars.length - 1];
    const prev = series.bars[series.bars.length - 2] ?? last;
    return {
      symbol,
      price: last.close,
      change: last.close - prev.close,
      changePct: ((last.close - prev.close) / prev.close) * 100,
      provenance: series.provenance,
    };
  },
  async getSeries(symbol, days) {
    const map: Record<string, number[]> = {
      'NIFTY 50': NIFTY_CLOSES,
      'BANK NIFTY': BANKNIFTY_CLOSES,
      'INDIA VIX': INDIAVIX_CLOSES,
    };
    const closes = map[symbol];
    if (!closes) return null;
    const sliced = closes.slice(-days);
    return makeSeries(symbol, sliced);
  },
};

// Registry of providers; live providers would be added here when credentials exist.
export const marketProviders: DataProvider[] = [syntheticMarketProvider];

export async function getMarketSeries(symbol: string, days = 30): Promise<MarketSeries | null> {
  for (const p of marketProviders) {
    if (p.isAvailable()) {
      const s = await p.getSeries(symbol, days);
      if (s) return s;
    }
  }
  return null;
}

export async function getMarketQuote(symbol: string): Promise<MarketQuote | null> {
  for (const p of marketProviders) {
    if (p.isAvailable()) {
      const q = await p.getQuote(symbol);
      if (q) return q;
    }
  }
  return null;
}
