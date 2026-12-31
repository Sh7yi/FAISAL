# Tests of version 4.1

Run on 31 December 2026 with the test exchange. `one-order.test.mjs` covers the one-order rule, filled orders, the 1.00 limit on both sides, expiry, conflicts, restore and 200 random markets that are also played mirrored. `signal_test.py` compares the banner on the screen with the raw order book 240 times and checks both restore buttons. Two tests in `phase3_test.py` had been failing since the heatmap got its new banner: one looked for a list that had moved, the other found trader words in the heatmap help. The test was adapted and the text rewritten.

# Tests of version 4.0

Version 4.0 adds the decision that waits by default, practice trades, the page "Does it make money?", messages to a locked phone, pairing with six numbers and the history collector. The entire suite was run again on it, except `quant_pass.mjs`, which is from 3.0.

Run on 28 December 2026 on the published code. Only tests that were executed are listed. Prices in these tests come from a test exchange (`test/mock.mjs`, `test/simulated_market.js`) that is not part of the app. Results on real trades are in `RESEARCH.md`.

| Test | What it covers | Result |
|---|---|---|
| `core`, `detect`, `feeds` | bars, CVD, footprint, profile, indicators against an independent Python version, first events, four exchange feeds with gaps, duplicates and reconnects | all pass |
| `phase2.test.mjs` | later events, costs, outcomes, no look into the future, regime, gold calendar | 24 of 24 |
| `score.test.mjs` | outcomes at 1 to 60 minutes, comparison groups, correction for many tests | 5 of 5 |
| `liq.test.mjs` | life of large orders, fate, book pressure, holes in the recording | 7 of 7 |
| `phase3.test.mjs` | the nine answers, scenarios, timeline, expected range, alert filters and merging | 14 of 14 |
| `recorder.test.mjs` | recording equals the exchange, key and origin checks, alerts, restart, damaged file, low disk space | 11 of 11 |
| `edge.test.mjs` | 140 ideas: no look into the future, buy and sell are mirror images, stops are never filled too well, random prices lose the cost, a planted effect is found, the luck line | 9 of 9 |
| `paper.test.mjs` | practice trades: real prices, two seconds late, missed moments thrown away, same signals as the research, no BUY or SELL without proof | 8 of 8 |
| `push.test.mjs` | encryption equals the example of the standard (RFC 8291), signature, only known push services | 3 of 3 |
| `collect.test.mjs` | history: order, going on after a stop, no half hours, distance between requests | 4 of 4 |
| `story.test.mjs` | the story on the Live page and the names of the signals | 6 of 6 |
| `scalp.test.mjs` | the numbers behind “Buy or sell?”: equal to the research code, no look into the future, no side in wild, quiet or old markets, its own live score | 9 of 9 |
| All `*.test.mjs` together | | 165 of 165 |
| `phase3_test.py` | the new pages by tapping, drawing tools, second chart, start on each of 21 pages, three screen sizes, both themes, an explanation on every page, no trader words anywhere, “Buy or sell?” in every state, refresh | 37 of 37 |
| `phone_test.py` | every page at iPhone size, workspaces, alerts, replay, paper trades, closed market, lost connection | 42 of 42 |
| `passes.py` | passes as scalper, order-flow trader, mobile, design, data, security, speed, risk and quality tester; about 1,240 random taps | 51 of 51 (*) |
| `quant_pass.mjs` | event research on random prices: 680 events, 18 tests | no false claim |

The random taps found a fault in this version: leaving the candle study while it was loading raised an error. It was fixed in three places, and a test was added that fails on the old code.

## With real data
- OKX, in a cloud browser: live prices, trades, 400 book levels a side, all new pages. 34 finished minutes were compared with the exchange's own candles (volume, high, low): 34 agree. This was weekend trading, not open gold.
- Hyperliquid: live, in an earlier 3.0 build.
- Gold holiday hours: checked against published CME hours for 24 December to 3 January.
- Recorder: starts on the owner's Windows laptop and waits for gold to open.

## Speed, measured in Chromium on a two-core cloud machine
Chart drawing 5.4 ms usual with 10 minutes on screen; 10.1 ms usual and 13.6 ms slow with three hours of heatmap and 97,000 trades (version 2: 15.6 and 24.8). 10% of one core in use. An iPhone was not measured.

## Not tested
A physical iPhone, Safari, Binance and Bybit live, a real Tailscale connection, real ntfy delivery to a phone, and the recorder on the laptop with an open gold market. Anchored VWAP was not compared with an independent version.

(*) In the full run the time from a trade to the price on the screen was 1.5 seconds, because three test programs shared one small computer. Alone it was 37, 46 and 131 milliseconds in three runs, below the limit of 500. The run before also found a real fault, now fixed: in landscape the chart and its frame resized each other again and again.

Not tested: a message on a real iPhone, the recorder with open gold, Safari on a real iPhone.
