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

## Six screens
Open [Six screens](https://sh7yi.github.io/FAISAL/#desk) from More or tap the grid beside the interval on the chart. The desk has its own saved controls. It leaves your Live layout unchanged. To add the five EMA lines to the regular chart, select **Helper lines → Five moving averages** or use the **Trend ribbon** layout.

- The four timeframes use completed bars. An interval missing one of its minutes is excluded unless a complete hourly candle covers it. Renko bricks start at the first loaded close and reverse after two steps. The starting point can move when history changes.
- A breakout closes beyond the previous 20 bars. A failed break closes back through the first boundary within three bars. A sweep crosses a single extreme and closes inside. Confirmed swing wicks define candidate supply and demand zones.
- The history panel measures signed price changes over the selected number of bars. It excludes missing and unfinished outcomes. Samples can overlap. Counts are descriptive, with no fills or costs simulated.
- The selected session controls the profile and VWAP. The order book comes only from the active venue. The running trade difference requires consecutive minutes with known sides. A delayed or crossed book is hidden.
- Run the desk tests with `node --test test/desk.test.mjs`. The full suite needs the `ws` module for the simulated exchange.
