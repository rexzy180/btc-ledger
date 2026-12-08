# Strategy

Minimal trade: buy 20% of total holdings in ETH on the first ETH candle,
sell 100% on the next ETH candle, then hold BTC for the rest of the window.
If an order does not fill because the next ETH candle is missing (gap), the
bot retries it on the next ETH candle it sees.

## Why

The score is final BTC x (1 - worst drawdown), so risk is punished twice:
a losing position cuts both the final balance and the drawdown factor.
Each round trip also costs about 0.6% of the position in fees. Holding BTC
scores 1.0 but takes no prize without a filled trade, so the bar to beat is
a single minimal trade at roughly 0.998.

Backtested on the kit's practice window (288 steps, 2026-12-01 to
2026-12-04) with an exact simulator (next-open fills, 0.3% fee, min 20%,
forced end sale, drawdown on step closes), plus rolling 144-step
sub-windows:

- Minimal trade: full-window score 0.99784; sub-window median 0.99758,
  worst 0.99639.
- EMA trend + breakout + trailing/hard stop, max 1 position, max 3 trades,
  ETH/SOL only, volatility filter, fallback minimal trade: best parameter
  sets reached median about 0.99440 and worst about 0.98996, never beating
  the minimal trade on either measure across the grid (EMA 6/24, 8/32,
  12/48; breakout 8/16/32; trailing stop 1.5/2/3%; cooldown 4/8/16;
  size 20/30).
- Naive candle momentum baseline: full-window score about 0.621.

Decision rule applied: since the trend strategy did not beat the minimal
trade on median and worst window, ship the minimal trade.
