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

### Combined setup

The default Live layout and [Six screens](https://sh7yi.github.io/FAISAL/#desk) share a read-only BUY / SELL / WAIT card. Tap **Six screens** above the Live card to change the interval. The default is 5 minutes with the UTC day profile and a 1-unit Renko step. Changing these settings starts a new evaluation. Chart visibility and the historical outcome filters have no effect on the signal.

- One vote per screen. At least four must agree, including trend, momentum and order flow. Opposing votes block the setup. Trend checks the selected direction against the other intervals and the EMA ribbon, bands, Supertrend and bricks. Momentum combines RSI, MACD histogram and directional movement with ADX at least 18.
- Key prices compare the last close with the pivot and available range midpoints. Volume uses VWAP, the busiest price and the value area midpoint when relative volume reaches 0.65. Order flow needs 3–5 consecutive minutes with known trade sides, checked against book imbalance and recent events. The last screen uses the latest closed break, failed break or sweep in three bars. Historical follow-through statistics never enter the vote.
- Entry is the displayed ask for BUY or bid for SELL. A stop goes 0.15 ATR beyond the three-bar extreme, with a minimum distance of 1.25 ATR and three spreads. A distance above 3 ATR blocks the setup. The default target is twice the risk, capped ahead of the next opposing zone or relevant price level. Below 1.5 times the risk the card returns WAIT.
- The first qualifying quote stays fixed for at most one selected bar while the screen is active. Missing agreement hides the levels. A lost feed, observed exit touch, interruption over six seconds, direction flip or entry drift beyond 35% of initial risk retires the snapshot. The app samples quotes while visible and can miss short moves. It does not track positions. Reloading starts fresh.
- This is an unvalidated paper scenario on the selected exchange contract. It has no connection to the broker or order entry. Results of other studies do not apply to it. No fees or slippage are modeled, and broker XAUUSD prices may differ. Run `node --test test/plan.test.mjs` for the scenario checks.

### Heikin Ashi reversal on 15m and 2m

The signal selector on Live and Six screens saves the last choice on this device. **Both** is the default. Six screens runs until a qualifying 15m line breaks. During that watch, WAIT stays on the card until a 2m trigger qualifies. A conflict between active setups gives WAIT. After cancellation or expiry the original six-screen logic resumes. **Heikin Ashi** isolates this pattern. **Six screens** selects the original strategy. The independent 15m and 2m clocks ignore the regular chart timeframe.

1. Use only complete candles with a continuous history. Compute Heikin Ashi separately on each interval. A 15m swing is confirmed by two bars on each side. A 2m swing needs one on each side.
2. For a sell, two 15m Heikin Ashi closes must break two distinct, successively higher swing highs. A change of character resets the count. Connect the two latest confirmed rising swing lows. Reject lines already broken by an earlier close. Once armed the anchors stay fixed.
3. A later 15m close below that line starts a 90-minute watch. Skip any 2m candle that started before this close. A rising 2m Heikin Ashi body that closes above the prior close marks a pullback. Connect the confirmed higher lows of the pullback.
4. The first subsequent 2m close below this second line triggers the sell check. Reverse all directions for buys. A missing 2m candle, a 2m Heikin Ashi close reaching the prior trend extreme, or a timeout cancels the watch. A completed trigger cannot fire a second time on the same sequence.
5. The card uses the first eligible live bid for a sell or ask for a buy. Smoothed prices never set the entry or exits. The stop goes 0.15 times the 2m ATR beyond the ordinary pullback extreme, subject to the original minimum and maximum risk distances. TP aims for twice the risk and respects 15m zones and key prices. Expiry is the earlier of the next 2m close or watch timeout. Market hours, fresh book, latest trade and spread checks apply. These unvalidated scenarios do not place orders.

Expand **Heikin Ashi** under the prices to see both annotated charts. Timestamps mark when each observation was available. The ring marks a close through a line. Run `node --test test/heikin.test.mjs test/plan.test.mjs` for both directions, gaps, expiry, conflicts and price checks.
