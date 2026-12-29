import { defineStrategyPlugin } from "@tradejs/core/config";
import { createStrategyConfigParser } from "@tradejs/strategy-kit/config";
import { CupAndHandleStrategyDefinition as cup } from "@tradejs/strategy-cup-and-handle";
import { HeadAndShouldersStrategyDefinition as shoulders } from "@tradejs/strategy-head-and-shoulders";
import type {
  PortfolioStrategyEntry,
  PortfolioEntryBatch,
  StrategyConfig,
} from "@tradejs/types";
import { cupAndHandleProfile, headAndShouldersProfile } from "./profiles.js";

export const STRATEGY_NAME = "PooledRisk";
const defaults = {
  INTERVAL: "15",
  UNIVERSE: "crypto",
  MAX_LOSS_VALUE: 1,
  LEVERAGE: 20,
} satisfies StrategyConfig;
type Config = typeof defaults;
const parse = createStrategyConfigParser({
  strategyName: STRATEGY_NAME,
  defaults,
});
function parseConfig(input: unknown): Config {
  const config = parse(input);
  if (config.INTERVAL !== "15" || config.UNIVERSE !== "crypto")
    throw Error("PooledRisk requires crypto M15");
  if (
    !Number.isFinite(config.MAX_LOSS_VALUE) ||
    config.MAX_LOSS_VALUE <= 0 ||
    !Number.isSafeInteger(config.LEVERAGE) ||
    config.LEVERAGE < 1
  )
    throw Error("Expected positive risk and integer leverage");
  return config;
}

// Isolated journal identities let the original patterns continue to run on
// the same account. Keep both underlying detector and gate implementations.
const cupChild = {
  ...cup,
  manifest: { ...cup.manifest, name: "PooledRiskCupAndHandle" },
};
const shoulderChild = {
  ...shoulders,
  manifest: { ...shoulders.manifest, name: "PooledRiskHeadAndShoulders" },
};
const owners = new Set([cupChild.manifest.name, shoulderChild.manifest.name]);
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
function selectEntries({ candidates }: PortfolioEntryBatch) {
  // Return the entire queue. Only the coordinator can observe previous fills,
  // pending reservations and other strategies' positions at submission time.
  const ranked = candidates
    .filter(
      (c) =>
        owners.has(c.strategy) &&
        /^[A-Z0-9]+USDT$/.test(c.symbol) &&
        c.gate.approved &&
        !c.gate.explicitHardBlock,
    )
    .sort(
      (a, b) =>
        compare(a.strategy, b.strategy) ||
        compare(a.symbol, b.symbol) ||
        compare(a.id, b.id),
    )
    .map((c) => c.id);
  return { ranked, pending: [] };
}
export const pooledRisk: PortfolioStrategyEntry<Config> & {
  liveScope: "children";
} = {
  kind: "portfolio",
  manifest: { name: STRATEGY_NAME },
  liveScope: "children",
  defaults,
  parseConfig,
  execution: { maxPositions: 3, feeRate: 0.00055, slippageBps: 2 },
  resolveChildren(input) {
    const { MAX_LOSS_VALUE, LEVERAGE } = parseConfig(input);
    const sizing = { MAX_LOSS_VALUE, LEVERAGE };
    return [
      {
        entry: cupChild,
        config: cup.parseConfig({ ...cupAndHandleProfile, ...sizing }),
      },
      {
        entry: shoulderChild,
        config: shoulders.parseConfig({
          ...headAndShouldersProfile,
          ...sizing,
        }),
      },
    ];
  },
  selectEntries,
  confirmEntry: () => null,
};
export const strategyEntries = [pooledRisk];
export default defineStrategyPlugin({ strategyEntries });
