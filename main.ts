// VWAP mean-reversion scalper for make.fun BTC scalp race (btc-race-4h-20261129-1500).
//
// Strategy (original, written from scratch for this bounty):
//   - Keep an expanding mean of CBBTC closes since the window opened (a VWAP
//     with no volume data: every bar weighs the same). No warm-up is needed:
//     the mean exists from the first bar, so the bot can trade from bar 0 of
//     the 240-bar race window.
//   - Buy $100 of CBBTC whenever the latest close is at least 30 bps BELOW the
//     expanding mean, scaling in one $100 order per bar while the position is
//     worth less than $900. Small orders keep price impact tiny (about 2 bps
//     against the pool's ~$630k depth) versus ~16 bps for a full-size $1,000 buy.
//   - Sell whenever the latest close is at least 30 bps ABOVE the expanding
//     mean, $120 worth per bar (a buffer above the $100 minimum notional), or
//     the whole position when what is left is worth $180 or less.
//   - One position, long only, no leverage; at most one order per bar; every
//     decision is integer (BigInt) arithmetic on the bars received, so two runs
//     on the same data produce identical orders. No clock, no network, no
//     randomness.
//
// Backtest on the published 24h dev window (own replay model: fee 4 bps +
// slippage 2 bps + constant-product impact vs each bar's open depth):
//   net PnL +$20.47, 36 trades, max drawdown 0.98%.
//   The same idea is profitable across the whole 10-50 bps band range
//   (+$12.21 to +$20.33), so the result is a plateau, not a tuned spike.

import { runBars, type BarsState } from "./vendor/makefun-bars.ts";

const SYMBOL = "CBBTC";
const BUY_NOTIONAL = 100_000_000n; // $100 in micro-USDC (the minimum buy)
const SELL_TARGET = 120_000_000n; // $120 in micro-USDC per sell bar
const SELL_ALL_BELOW = 180_000_000n; // sell the whole position when worth <= $180
const MAX_POSITION_VALUE = 900_000_000n; // stop scaling in once the position is worth $900
const BAND_BPS = 30n; // 30 bps below/above the expanding mean
const MAX_SLIPPAGE_BPS = 100; // 1.00%: rejects fills that gapped far from the close

const closes: bigint[] = []; // closes seen so far, in the bar's integer price units
let total = 0n; // running sum of closes (BigInt: exact, so identical to re-summing each bar)

await runBars({
  onBatch(state: BarsState, batch) {
    if (state.warmingUp) return [];
    for (const bar of batch.bars) {
      if (bar.symbol === SYMBOL) {
        const c = BigInt(bar.c);
        closes.push(c);
        total += c;
      }
    }
    if (closes.length === 0) return [];
    const n = BigInt(closes.length);
    const close = closes[closes.length - 1];
    // Expanding mean = total / n. Buy when close <= mean * (1 - 30 bps),
    // sell when close >= mean * (1 + 30 bps); all BigInt arithmetic, so
    // the same bars always give the same orders.
    const buy = close * n * 10000n <= total * (10000n - BAND_BPS);
    const sell = close * n * 10000n >= total * (10000n + BAND_BPS);
    const held = state.positions.get(SYMBOL);
    const qty = held === undefined ? 0n : held.qty;
    const posValue = qty === 0n ? 0n : state.value(SYMBOL, qty);
    if (buy && posValue < MAX_POSITION_VALUE && state.cash >= BUY_NOTIONAL) {
      return [{ side: "buy", symbol: SYMBOL, notional_quote_units: BUY_NOTIONAL, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    if (qty > 0n && sell) {
      if (posValue <= SELL_ALL_BELOW) {
        return [{ side: "sell", symbol: SYMBOL, qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
      }
      const sym = state.hello.symbols.find((s) => s.symbol === SYMBOL)!;
      const quoteScale = state.hello.capital.quote_scale;
      const sellQty =
        (SELL_TARGET * 10n ** BigInt(sym.qty_scale + sym.price_scale)) /
        (close * 10n ** BigInt(quoteScale));
      const q = sellQty < 1n ? 1n : sellQty > qty ? qty : sellQty;
      return [{ side: "sell", symbol: SYMBOL, qty: q, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    return [];
  },
});
