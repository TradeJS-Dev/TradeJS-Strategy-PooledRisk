# PooledRisk

OpenThird lets CupAndHandle and HeadAndShoulders share three positions on Bybit USDT perpetuals. Either pattern can occupy all three slots. Each entry requests 1 USDT of risk by default, for a combined request of up to 3 USDT. Slippage, gaps, funding and fees can increase realized losses.

> **[Trading risks](https://docs.tradejs.dev/introduction/trading-risks)**
>
> Strategy signals and settings do not constitute investment advice.
> Backtests simulate trades on historical data and cannot guarantee future returns.
> You can lose your entire trading capital. Leverage magnifies losses.
> Software errors and connection or exchange failures can disrupt automated orders.
> You are responsible for your settings, risk limits and trading decisions.

## How entries work

On each M15 close, both patterns run their own detector, direction rules and deterministic quality gate. The [profiles](src/profiles.ts) preserve the original pattern settings. The optional BTC, CupSpent and daily range filters used by the individual strategies are off in this portfolio.

1. Process approved signals in time order. At the same close, process CupAndHandle first and then HeadAndShoulders, with symbols in ascending order within each pattern.
2. Let the host coordinator reserve capacity before submission. An existing position on the symbol blocks a new entry. Pending reservations count against the three slots.
3. Keep the pattern's own exit plan. Skip rejected entries without delaying them to another bar.

If CupAndHandle has two positions and the third slot is free, the next eligible signal from either pattern can use it. A signal received while the portfolio is full is skipped.

## Install

Use Node.js 24 and a TradeJS host with portfolio execution. In a shared deployment the host must support child-scoped portfolio capacity. Older hosts require an isolated portfolio deployment.

```sh
yarn add @tradejs/strategy-pooled-risk @tradejs/strategy-cup-and-handle @tradejs/strategy-head-and-shoulders @tradejs/strategy-kit
```

Register `@tradejs/strategy-pooled-risk` in the Project strategy list. Configure an explicit list of Bybit USDT perpetual contracts in the deployment or its strategy selection. The example below leaves execution disabled.

```ts
const PooledRisk = {
  enabled: false,
  selection: { tickers: ["BTCUSDT", "ETHUSDT"] },
  config: {
    INTERVAL: "15",
    UNIVERSE: "crypto",
    MAX_LOSS_VALUE: 1,
    LEVERAGE: 20,
  },
};
```

Use a shared portfolio replay to test the complete symbol list. Pin the host and both pattern packages in your Project. Dedicated child names in the journal distinguish portfolio trades from individual pattern trades.

## Historical comparison

The [OpenThird study](launch-reports/pooled-risk-open-third-20261229.json) covered 20 December 2023 through 18 December 2026 on 805 contracts. Simulated capital was 100,000 USDT and requested risk was 10 USDT per entry. The three-slot comparison with a reserve limited each pattern to two positions.

> These results come from simulated trades. Live execution can differ, and past results do not guarantee future returns.

| Result after costs                      | OpenThird | Three with a reserve | [Two shared slots](launch-reports/pooled-risk-two-20261226.json) |
| --------------------------------------- | --------: | -------------------: | ---------------------------------------------------------------: |
| Maximum combined risk request, USDT     |        30 |                   30 |                                                               20 |
| Trades                                  |       485 |                  458 |                                                              443 |
| Net P&L, USDT                           |    766.78 |               663.11 |                                                           632.19 |
| Drawdown including open positions, USDT |     75.66 |                81.34 |                                                           100.99 |

The advantage over both comparisons was inconclusive after adjustment for multiple tests. The chart measures drawdown on closed trades. Shared account occupancy, order acceptance and position sizing can change the trades in live execution.

![OpenThird in green, three positions with a reserve in orange and two shared positions in blue](https://raw.githubusercontent.com/TradeJS-Dev/TradeJS-Strategy-PooledRisk/main/launch-reports/pooled-risk-open-third-20261229.png)

## Development

Run `yarn install --immutable` and `yarn checks`. The package ships ESM, CommonJS, TypeScript declarations and the historical report. See the [license](LICENSE) and [Marketplace](https://tradejs.dev/marketplace/pooled-risk).
