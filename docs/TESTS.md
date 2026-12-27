# Tests of version 3.2

Version 3.2 adds “Buy or sell now?” with a refresh button, a faster connection check and the reload of missing trades after a pause. All tests below were run again on it, except `quant_pass.mjs`, which is from 3.0.

Run on 27 December 2026 on the published code. Only tests that were executed are listed. Prices in these tests come from a test exchange (`test/mock.mjs`, `test/simulated_market.js`) that is not part of the app. Results on real trades are in `RESEARCH.md`.

| Test | What it covers | Result |
|---|---|---|
| `core`, `detect`, `feeds` | bars, CVD, footprint, profile, indicators against an independent Python version, first events, four exchange feeds with gaps, duplicates and reconnects | all pass |
| `phase2.test.mjs` | later events, costs, outcomes, no look into the future, regime, gold calendar | 24 of 24 |
| `score.test.mjs` | outcomes at 1 to 60 minutes, comparison groups, correction for many tests | 5 of 5 |
| `liq.test.mjs` | life of large orders, fate, book pressure, holes in the recording | 7 of 7 |
| `phase3.test.mjs` | the nine answers, scenarios, timeline, expected range, alert filters and merging | 14 of 14 |
| `recorder.test.mjs` | recording equals the exchange, key and origin checks, alerts, restart, damaged file, low disk space | 7 of 7 |
| `story.test.mjs` | the story on the Live page and the names of the signals | 6 of 6 |
| `scalp.test.mjs` | the numbers behind “Buy or sell now?”: equal to the research code, no look into the future, no side in wild, quiet or old markets, its own live score | 9 of 9 |
| All `*.test.mjs` together | | 110 of 110 |
| `phase3_test.py` | the new pages by tapping, drawing tools, second chart, start on each of 19 pages, three screen sizes, both themes, an explanation on every page, no trader words anywhere, “Buy or sell now?” in every state, refresh | 30 of 30 |
| `phone_test.py` | every page at iPhone size, workspaces, alerts, replay, paper trades, closed market, lost connection | 42 of 42 |
| `passes.py` | passes as scalper, order-flow trader, mobile, design, data, security, speed, risk and quality tester; about 1,250 random taps | 49 of 49 |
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
