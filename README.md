# PooledRisk

PooledRisk gives CupAndHandle and HeadAndShoulders two shared positions on Bybit USDT perpetuals. If one pattern has no open position, the other can use both slots. Each entry starts with a planned risk of 1 USDT by default. Two positions can therefore request 2 USDT in total. Slippage, gaps, funding and fees can increase realized losses.

## How entries work

On each M15 close, both patterns run their own detector, direction rules and deterministic quality gate. The [profiles](src/profiles.ts) preserve the original pattern settings. The optional BTC and daily range filters used by the individual strategies are off in this portfolio.

1. Process approved signals in time order. At the same close, process CupAndHandle first and then HeadAndShoulders, with symbols in ascending order within each pattern.
2. Let the host coordinator reserve capacity before submission. An existing position on the symbol blocks a new entry. Pending reservations count against the two slots.
3. Keep the pattern's own exit plan. Skip rejected entries without delaying them to another bar.

For example, when two CupAndHandle setups arrive on different contracts while both slots are free, both can enter. A third setup must wait for a new signal after capacity becomes available.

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

The [retrospective study](launch-reports/pooled-risk-two-20261226.json) covered 20 December 2023 through 18 December 2026 on 805 contracts, with 10 USDT risk per entry and 100,000 USDT simulated capital. It compared two shared slots with one reserved slot per pattern. Both arms used the original unrestricted signal streams and a 20 USDT budget.

| Result after costs                      | Two shared slots | One per pattern |
| --------------------------------------- | ---------------: | --------------: |
| Trades                                  |              443 |             365 |
| Net P&L, USDT                           |           632.19 |          544.37 |
| Drawdown including open positions, USDT |           100.99 |           77.05 |

The increase in drawdown exceeded the study's limit. The confidence interval for the difference in profit includes zero. The chart measures drawdown on closed trades. The historical allocation used independent pattern streams. Live account occupancy, order acceptance, position sizing and other strategies can change the trades. The backtest does not establish a reliable advantage.

![Historical portfolio comparison](https://raw.githubusercontent.com/TradeJS-Dev/TradeJS-Strategy-PooledRisk/main/launch-reports/pooled-risk-two-20261226.png)

## Development

Run `yarn install --immutable` and `yarn checks`. The package ships ESM, CommonJS, TypeScript declarations and the historical report. See the [license](LICENSE) and [Marketplace](https://tradejs.dev/marketplace/pooled-risk).
