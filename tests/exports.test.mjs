import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import plugin, { pooledRisk as pool, strategyEntries } from "../dist/index.js";
test("exposes one portfolio through both module formats", () => {
  assert.equal(strategyEntries.length, 1);
  assert.deepEqual(plugin.strategyEntries, strategyEntries);
  assert.equal(
    createRequire(import.meta.url)("../dist/index.cjs").pooledRisk.manifest
      .name,
    "PooledRisk",
  );
  assert.equal(pool.kind, "portfolio");
  assert.equal(pool.liveScope, "children");
  assert.deepEqual(pool.execution, {
    maxPositions: 3,
    feeRate: 0.00055,
    slippageBps: 2,
  });
  assert.deepEqual(pool.parseConfig({}), pool.defaults);
  for (const x of [
    { MAX_POSITION: 3 },
    { MAX_LOSS_VALUE: 0 },
    { MAX_LOSS_VALUE: -2 },
    { MAX_LOSS_VALUE: "1" },
    { MAX_LOSS_VALUE: Infinity },
    { INTERVAL: "60" },
    { UNIVERSE: "tradfi" },
    { LEVERAGE: 1.2 },
  ])
    assert.throws(() => pool.parseConfig(x));
});
test("keeps independent ownership and the frozen pre-filter profiles at both risk levels", () => {
  for (const risk of [1, 10]) {
    const children = pool.resolveChildren(
      pool.parseConfig({ MAX_LOSS_VALUE: risk }),
    );
    assert.deepEqual(
      children.map((x) => x.entry.manifest.name),
      ["PooledRiskCupAndHandle", "PooledRiskHeadAndShoulders"],
    );
    for (const { config, entry } of children) {
      assert.ok(entry.manifest.aiAdapter);
      assert.equal(config.MAX_LOSS_VALUE, risk);
      assert.equal(config.AI_ENABLED, true);
      assert.equal(config.AI_MODE, "gate");
      assert.equal(config.MIN_AI_QUALITY, 4);
      assert.equal(config.LONG.enable, true);
      assert.equal(config.SHORT.enable, true);
      assert.ok(
        !config.CUPHANDLE_FILTER_BTC_1H &&
          !config.HEADSHOULDERS_FILTER_RANGE_EDGE,
      );
    }
    assert.equal(children[0].config.CUPHANDLE_ENTRY_MODE, "retest");
    assert.equal(
      children[1].config.HEADSHOULDERS_ENTRY_MODE,
      "close_acceptance",
    );
  }
});
test("retains chronological tie breaks, excludes vetoes and never delays", () => {
  const [cup, shoulder] = pool
    .resolveChildren(pool.defaults)
    .map((x) => x.entry.manifest.name);
  const offer = (
    id,
    strategy,
    symbol,
    approved = true,
    explicitHardBlock = false,
  ) => ({ id, strategy, symbol, gate: { approved, explicitHardBlock } });
  const candidates = [
    offer("s", shoulder, "AUSDT"),
    offer("b", cup, "BUSDT"),
    offer("z", cup, "ZUSDT", false),
    offer("x", cup, "XUSDT", true, true),
    offer("a", cup, "AUSDT"),
    offer("c", cup, "BTCUSDC"),
    offer("f", "Other", "AUSDT"),
  ];
  const expected = { ranked: ["a", "b", "s"], pending: [] };
  assert.deepEqual(pool.selectEntries({ candidates }), expected);
  assert.deepEqual(
    pool.selectEntries({ candidates: candidates.reverse() }),
    expected,
  );
  assert.equal(pool.confirmEntry({}), null);
});

test("OpenThird allows either child to use all three slots without a reserve", () => {
  const children = pool.resolveChildren(pool.defaults);
  for (const { entry, config } of children) {
    assert.equal(config.MAX_LOSS_VALUE, 1);
    assert.equal(config.MAX_LOSS_VALUE * pool.execution.maxPositions, 3);
    const candidates = ["C", "A", "B"].map((id) => ({
      id,
      strategy: entry.manifest.name,
      symbol: id + "USDT",
      gate: { approved: true, explicitHardBlock: false },
    }));
    assert.deepEqual(pool.selectEntries({ candidates }), {
      ranked: ["A", "B", "C"],
      pending: [],
    });
  }
});
