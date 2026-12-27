# Tests of version 2

Run on 27 December 2026. Only tests that were executed are listed. Prices in these tests come from a test exchange (`test/mock.mjs`) that is not part of the app.

| Test | What it covers | Result |
|---|---|---|
| `core.test.mjs` | bars, CVD, footprint, profile, 25 indicators against an independent Python version | 15 of 15 |
| `detect.test.mjs` | first set of events, including quiet markets | 9 of 9 |
| `feeds.test.mjs` | four exchanges: book equality, trade side, gaps, duplicates, reconnect | 13 of 13 |
| `phase2.test.mjs` | 14 new events, trade costs, VPIN, event outcomes, no look into the future, regime, brief, similar moments, gold calendar | 24 of 24 |
| `recorder.test.mjs` | recording equals the exchange, key and origin checks, alerts, restart, damaged file, low disk space | 7 of 7 |
| `phone_test.py` | every page by tapping at iPhone size, all workspaces, alerts, replay, paper trades, research, closed market, lost connection, four screen sizes | 42 of 42 |
| `passes.py` | nine separate passes, see below | 49 of 49 |
| `quant_pass.mjs` | event research on random prices: 680 events, 18 tests | no false claim |

## The ten passes
These were done by one developer (Claude) from ten points of view, not by ten people.

1. **Scalper:** a new trade reaches the header in 96 ms (median); 1 s and 5 s bars are consistent.
2. **Order-flow trader:** on all four markets footprint cells add up to each minute, minute delta equals its trades, no trade twice, bid below ask.
3. **Quantitative researcher:** nothing useful is "found" in random prices; an effect that was planted is found; cutting off later data does not change earlier events.
4. **Mobile developer:** rotation, return from the background with the gap marked, reopening with trades in order.
5. **UI/UX:** no control under 28 points, text contrast of at least 4.5 in both themes, every icon named.
6. **Data engineer:** a minute recorded while the phone was away arrives complete; minutes are in order.
7. **Security:** stored text never runs as code, injected scripts and unknown addresses are blocked, no secret and no order function in the project.
8. **Performance:** see below.
9. **Risk specialist:** size, loss and target equal an independent calculation in four cases; no advice and no promise in the text.
10. **Quality tester:** about 1,000 random taps in portrait and landscape without an error.

Found and fixed in these passes: a crash of the brief with very little data, a blank start after a code change, wrong plural, weak contrast in the light theme, a cut price column in landscape, "NaN" when a book is missing, slow short bars. Found on real data afterwards and fixed: the brief judged 90-minute-old data as if it were new, and called 0.17 ounces of buying "pressure".

## Speed, measured in Chromium on a two-core cloud machine
Chart drawing 3.8 ms usual with 10 minutes on screen; 15.6 ms usual and 24.8 ms slow with three hours of heatmap and 97,000 trades. 10% of one core in use. An iPhone was not measured.

## Not tested
A physical iPhone, Safari, a real Tailscale connection, real ntfy delivery to a phone, and the Windows start file. Anchored VWAP was not compared with an independent version.
