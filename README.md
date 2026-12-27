# ATLAS — gold order flow on an iPhone

Live page: https://sh7yi.github.io/FAISAL/ · Source: branch `atlas` · Published page: branch `gh-pages`

ATLAS is a web app. It has no server, no account and no secret keys: the phone connects straight to the public data feeds of four exchanges. It can only read. There is no order function anywhere in the code.

## Put it on the iPhone
1. Open the live page in Safari.
2. Tap Share, then **Add to Home Screen**.
3. Open ATLAS from the Home Screen. It fills the screen and keeps its recordings longer.

## What the data is, and is not
| Market | Contract | Order book | Trades | Past data |
|---|---|---|---|---|
| OKX (default) | XAU-USDT-SWAP | 400 levels a side, checked by sequence number | each trade with its side | trades about 3 months, candles |
| Binance | XAUUSDT perpetual | 1,000 levels, then every change | each trade with its side | needs the relay (see below) |
| Bybit | XAUUSDT perpetual | 200 levels a side | each trade with its side | candles without a buy/sell split |
| Hyperliquid | xyz:GOLD perpetual | 20 levels a side | each trade with its side | none |
| gold-api.com | spot gold | none | none | current price only |

These are gold perpetual futures. They follow gold, but they are **not** COMEX futures, not the London spot market and not a broker's XAUUSD price. ATLAS shows one market at a time and never adds their books together. If a market cannot be reached it says so and shows nothing in its place.

## Structure
- `app/` everything that is published. No build step.
- `app/js/core/` feeds, order book, bars, indicators, structure, gold calendar (`market.js`), event detection (`detect.js`), market reading (`brain.js`), alerts (`alerts.js`), command centre answers (`command.js`), scenarios (`scenario.js`), timeline (`timeline.js`), life of large orders (`liq.js`), expected range (`expect.js`, `model.js`), microstructure features (`micro.js`), detector scorecard (`score.js`), event research (`events.js`), candle research (`lab.js`), practice review (`practice.js`), recording format (`pack.js`).
- `app/js/ui/` chart, chart tools, command centre (`now.js`), pages, details, replay, research, scorecard, recorder.
- `app/data/scores.json` the measured record of every detector and feature (see `docs/RESEARCH.md`). Made by `tools/pack_scores.py`.
- `app/research/` development bench that loads real past trades and measures detectors. Not linked from the app.
- `recorder/` the optional program for the laptop.
- `netlify/` optional relay (Binance history, economic calendar, US yields). Not running: GitHub Pages cannot run code.
- `test/` tests. See `docs/TESTS.md`.

## When real gold is closed
COMEX and spot gold trade from Sunday 18:00 to Friday 17:00 New York time with an hour's break each day. Outside those hours ATLAS stops at the last price before the close and shows nothing new, unless weekend trading is asked for. Charts leave the closed time out.

## Documents
`docs/DATA_AND_COSTS.md`, `docs/LIMITS.md`, `docs/RESEARCH.md`, `docs/TESTS.md`, `docs/MAINTENANCE.md`

## Words
Everything the app shows is written for someone who has never traded: short sentences, no trader words. The rules are kept by a test (`test/phase3_test.py`, "every page explains itself, and no trader words are left"). Explanations of the pages and the word list are in `app/js/ui/help.js`, the story on the Live page in `app/js/core/story.js`, the names of the signals in `app/js/core/detect.js`.
