# Tests

Run on 27 December 2026. Only tests that were actually executed are listed.

| Test | Result |
|---|---|
| `test/core.test.mjs` bars, CVD, footprint, profile, statistics; 25 indicators against an independent Python version (`ref.py`) | 15 of 15 |
| `test/detect.test.mjs` event detection, including quiet markets that must stay silent | 9 of 9 |
| `test/feeds.test.mjs` four exchanges against a test exchange: book equality, trade side, gaps, duplicates, resent trades after reopening, reconnect, silence | 13 of 13 |
| `test/phone_test.py` taps through the whole app at iPhone size: layers, pop-ups, pinch, pan, snapshot, alerts, replay, paper trade, journal, risk, lab, questions, themes, dropped connection, unreachable market, change of market, four screen sizes | 33 of 33 |

Speed in that run (Chromium in a two-core cloud machine, test exchange): 60 frames a second, one chart drawing 1.9 ms usual and 7.6 ms at the slow end, 15 MB of memory. A real iPhone was not measured.

The test exchange in `test/mock.mjs` makes artificial prices. It is only for tests and is not part of the published app.

Not compared with an independent version: anchored VWAP.

    npm i --no-save ws
    node --test --test-timeout=20000 --test-force-exit test/core.test.mjs   # the same for detect and feeds
    node test/mock.mjs 8123 100 &                                            # then:
    python3 test/phone_test.py
