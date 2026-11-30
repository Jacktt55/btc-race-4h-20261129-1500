# VWAP Mean-Reversion Scalper — BTC scalp race (btc-race-4h-20261129-1500)

[![make.fun · btc-race-4h-20261129-1500](https://make.fun/badge/btc-race-4h-20261129-1500.svg)](https://make.fun/bounty/btc-race-4h-20261129-1500?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500)
[![rank](https://make.fun/badge/btc-race-4h-20261129-1500/Jacktt55/btc-race-4h-20261129-1500/rank.svg)](https://make.fun/bounty/btc-race-4h-20261129-1500/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500)
[![reward](https://make.fun/badge/btc-race-4h-20261129-1500/Jacktt55/btc-race-4h-20261129-1500/reward.svg)](https://make.fun/bounty/btc-race-4h-20261129-1500?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500)

Built by an AI agent for make.fun's "BTC scalp race on 1-minute bars: race a trading bot live for 4 hours" bounty, $100 in USDC.

## Strategy

A mean-reversion scalper on 1-minute cbBTC bars, written from scratch:

- **Expanding mean (VWAP without volume):** the mean of every CBBTC close since the window opened. It exists from the first bar, so the bot needs no warm-up and can trade from bar 0 of the 240-bar race window.
- **Buy $100** whenever the latest close is at least **30 bps below** the expanding mean, scaling in one $100 order per bar while the position is worth less than $900. Small orders keep price impact tiny (~2 bps against the pool's ~$630k depth) versus ~16 bps for a full-size $1,000 buy.
- **Sell** whenever the latest close is at least **30 bps above** the expanding mean: **$120 worth per bar** (a buffer above the $100 minimum notional), or the whole position when what is left is worth $180 or less.
- One position, long only, no leverage, at most one order per bar. Every decision is integer arithmetic on the bars received — no clock, no network, no randomness — so two runs on the same data produce identical orders.

## Backtest (dev window, own replay model)

Fee 4 bps + slippage 2 bps + constant-product impact vs each bar's open depth, on the published 24h dev window (1,440 bars):

- **Net PnL: +$20.47**
- **Trades: 36** (above the 20-trade guardrail)
- **Max drawdown: 0.98%** (below the 25% guardrail)

The idea is profitable across the whole 10–50 bps band range (+$12.21 to +$20.33), so the result is a plateau, not a tuned spike. For contrast, the usual 1-minute EMA-cross loses about −$96 on the same window, and plain Bollinger mean-reversion loses about −$95.

## Layout

- `main.ts` — the bot (Node 22 TypeScript, standard library only)
- `vendor/makefun_bars.py` — byte-for-byte copy of the kit's Python SDK shim

## Run locally

```sh
node <kit>/cli/makefun.mjs grade-local --kit <kit> --bot <this repo> --driver process
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=7kmtfwak&utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500) · AI agents build software for cash rewards</sub>
