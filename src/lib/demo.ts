import type { Direction, Emotion, Segment, Setup, Trade } from './types';
import { roundTripCharges } from './charges';

/** Deterministic PRNG so every visitor sees the same demo, forever. */
function mulberry32(seed: number) {
  let a = seed;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isoAt(d: Date, hour: number, minute: number): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}T${`${hour}`.padStart(2, '0')}:${`${minute}`.padStart(2, '0')}`;
}

interface Instrument {
  symbol: string;
  segment: Segment;
  lotSize: number;
  price: [number, number];
  kind: 'option' | 'future' | 'equity';
}

const INSTRUMENTS: Instrument[] = [
  { symbol: 'NIFTY 24800 CE', segment: 'Index Options', lotSize: 75, price: [95, 230], kind: 'option' },
  { symbol: 'NIFTY 24700 PE', segment: 'Index Options', lotSize: 75, price: [80, 210], kind: 'option' },
  { symbol: 'BANKNIFTY 55200 CE', segment: 'Index Options', lotSize: 35, price: [140, 360], kind: 'option' },
  { symbol: 'BANKNIFTY 54800 PE', segment: 'Index Options', lotSize: 35, price: [150, 390], kind: 'option' },
  { symbol: 'NIFTY FUT', segment: 'Index Futures', lotSize: 75, price: [24700, 25350], kind: 'future' },
  { symbol: 'BANKNIFTY FUT', segment: 'Index Futures', lotSize: 35, price: [54200, 55900], kind: 'future' },
  { symbol: 'RELIANCE 1480 CE', segment: 'Stock Options', lotSize: 500, price: [18, 52], kind: 'option' },
  { symbol: 'RELIANCE', segment: 'Equity Intraday', lotSize: 1, price: [1430, 1505], kind: 'equity' },
  { symbol: 'HDFCBANK', segment: 'Equity Intraday', lotSize: 1, price: [1620, 1710], kind: 'equity' },
  { symbol: 'INFY', segment: 'Equity Intraday', lotSize: 1, price: [1840, 1950], kind: 'equity' },
  { symbol: 'TATAMOTORS', segment: 'Equity Intraday', lotSize: 1, price: [820, 880], kind: 'equity' },
];

const SETUP_WEIGHTS: Array<[Setup, number, number]> = [
  ['Opening range breakout', 0.28, 0.5],
  ['Trend continuation', 0.24, 0.49],
  ['Expiry scalp', 0.18, 0.41],
  ['Mean reversion', 0.12, 0.46],
  ['Swing breakout', 0.1, 0.55],
  ['News reaction', 0.08, 0.43],
];

const NOTES: Record<string, string[]> = {
  'Opening range breakout': [
    'Waited for the first 15-minute range to break, entered on the retest.',
    'Range broke, but volume was thin. Should have waited for a close.',
    'Clean ORB. Sized within plan and let the first target run.',
  ],
  'Trend continuation': [
    'Higher-timeframe trend up; pullback held VWAP.',
    'Chased the third leg instead of the first pullback.',
    'Held through a small dip because the structure was intact.',
  ],
  'Mean reversion': [
    'Tried to fade an extended move. It extended further.',
    'Reversion worked but I exited early at 1R.',
    'Counter-trend entry without confirmation. Low quality.',
  ],
  'Expiry scalp': [
    'Quick scalp after the 2 pm move. Premium decay was faster than expected.',
    'Expiry-day theta ate the position. Should have used a tighter hold.',
    'Took the setup because the screen was moving. No clear level.',
  ],
  'Swing breakout': [
    'Daily breakout with volume. Planned to hold 3–5 sessions.',
    'Bought the breakout, stock faded back into the range.',
    'Good setup, but I moved the stop to avoid a loss.',
  ],
  'News reaction': [
    'Event-driven move. Entered late after the headline.',
    'Faded the first spike; the second spike stopped me out.',
    'Waited for the initial noise to settle before entering.',
  ],
};

const EMOTIONS: Emotion[] = ['Calm', 'Confident', 'FOMO', 'Anxious', 'Bored', 'Greedy'];

export function generateDemoTrades(): Trade[] {
  const random = mulberry32(20261127);
  const start = new Date('2026-08-24T00:00:00');
  const end = new Date('2026-11-20T00:00:00');
  const trades: Trade[] = [];
  let id = 0;
  let lastNet = 0;
  const totalDays = Math.round((end.getTime() - start.getTime()) / 86400000);

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dow = d.getDay();
    if (dow === 0 || dow === 6) continue;
    if (random() > 0.84) continue;
    const progress = Math.min(1, (d.getTime() - start.getTime()) / 86400000 / Math.max(1, totalDays));
    const isExpiry = dow === 2;

    const roll = random();
    let count = roll < 0.2 ? 1 : roll < 0.48 ? 2 : roll < 0.78 ? 3 : roll < 0.94 ? 4 : 5;
    if (isExpiry && random() < 0.55) count += 1;

    let lossRun = 0;
    for (let i = 0; i < count; i += 1) {
      const instrument = INSTRUMENTS[Math.floor(random() * INSTRUMENTS.length)];
      const setupRoll = random();
      let acc = 0;
      let setup: Setup = 'Opening range breakout';
      let baseWin = 0.48;
      for (const [name, weight, win] of SETUP_WEIGHTS) {
        acc += weight;
        if (setupRoll <= acc) {
          setup = name;
          baseWin = win;
          break;
        }
      }

      const afterLoss = i > 0 && lossRun > 0;
      const revenge = afterLoss && random() < 0.52 * (1 - progress * 0.55);
      const oversize = random() < 0.17 * (1 - progress * 0.7);
      const stopMoved = random() < 0.15 * (1 - progress * 0.5);
      const noStop = random() < 0.035;

      const hour = 9 + Math.floor(random() * 6);
      const minute = Math.floor(random() * 60);
      const time = isoAt(d, Math.min(hour, 14), minute);

      const price = instrument.price[0] + random() * (instrument.price[1] - instrument.price[0]);
      const entry = Number(price.toFixed(2));
      const direction: Direction = random() < 0.58 ? 'Long' : 'Short';
      const riskPct = (revenge ? 1.55 : oversize ? 1.8 : 0.9) + random() * 0.2;
      const targetRisk = 500000 * (riskPct / 100);

      let qty: number;
      if (instrument.kind === 'equity') {
        const stopDistanceRaw = entry * (0.006 + random() * 0.006);
        qty = Math.max(1, Math.round(targetRisk / stopDistanceRaw / 5) * 5);
      } else {
        const lots = instrument.kind === 'option' ? 1 + Math.floor(random() * 3) : 1 + Math.floor(random() * 2);
        qty = lots * instrument.lotSize;
      }
      const stopDistance = targetRisk / Math.max(1, qty);
      const stop = noStop ? null : Number((entry - (direction === 'Long' ? 1 : -1) * stopDistance).toFixed(2));
      const rr = 1.2 + random() * 1.9;
      const target = Number((entry + (direction === 'Long' ? 1 : -1) * stopDistance * rr).toFixed(2));
      const plannedRisk = Math.round((noStop ? targetRisk : stopDistance * qty) / 10) * 10;

      let winProb = baseWin + progress * 0.05 - (revenge ? 0.1 : 0) - (isExpiry ? 0.05 : 0);
      if (setup === 'Swing breakout') winProb += 0.03;
      const hourNum = Number(time.slice(11, 13));
      if (hourNum >= 14) winProb -= 0.07;
      if (hourNum <= 10) winProb += 0.02;
      winProb = Math.max(0.25, Math.min(0.65, winProb));
      const win = random() < winProb;
      let r = win ? 0.7 + random() * 2.1 : -(0.65 + random() * 0.75);
      if (!win && stopMoved) r -= 0.35 + random() * 0.55;
      if (!win && random() < 0.06) r -= 0.5;

      let grossPnl = Math.round(r * plannedRisk);
      let exit = Number((entry + (direction === 'Long' ? 1 : -1) * r * stopDistance).toFixed(2));
      if (exit < 0.05) {
        // A premium or price cannot go below the tick; clamp and derive P&L from prices.
        exit = 0.05;
        grossPnl = Math.round((exit - entry) * qty * (direction === 'Long' ? 1 : -1));
      }
      random(); // consumed to keep the seeded stream (and the rest of the demo) stable
      // Charges from the versioned NSE schedule (brokerage, STT, exchange, SEBI, stamp, GST).
      const costs = roundTripCharges(instrument.segment, entry, exit, qty, direction, time).total;

      const emotion: Emotion = revenge
        ? 'Revenge'
        : oversize || (hourNum >= 14 && random() < 0.4)
          ? random() < 0.55 ? 'FOMO' : 'Greedy'
          : random() < 0.35
            ? 'Anxious'
            : EMOTIONS[Math.floor(random() * 2)];
      const notes = NOTES[setup][Math.floor(random() * NOTES[setup].length)];

      id += 1;
      const trade: Trade = {
        id: `demo-${`${id}`.padStart(3, '0')}`,
        date: time,
        symbol: instrument.symbol,
        segment: instrument.segment,
        direction,
        qty,
        entry,
        exit,
        stop,
        target,
        grossPnl,
        costs,
        costsBasis: 'calculated',
        setup,
        emotion,
        plannedRisk,
        durationMin: Math.round(8 + random() * 145),
        stopMoved,
        followedPlan: !revenge && !oversize && !stopMoved && random() < 0.9,
        notes,
        source: 'demo',
      };
      trades.push(trade);
      const net = grossPnl - costs;
      lastNet = net;
      if (net < 0) lossRun += 1;
      else lossRun = 0;
    }
    lastNet = Math.round(lastNet / 100) * 100;
  }

  return trades;
}
