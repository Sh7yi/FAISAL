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

## Heatmap direction and Bot Terminal

Open [Bot Terminal](https://sh7yi.github.io/FAISAL/#terminal) from More, Orders, Live or Six screens. This separate paper strategy uses the selected exchange's incremental order book. It leaves the Six screens and Heikin Ashi signals alone.

The live [Heatmap](https://sh7yi.github.io/FAISAL/#heat), next-order list and both paper entry rules share the current order book. The default distance is **1.00 price unit per ounce**, independent of zoom. Explicit settings stay selected. Upgrading from the old 0.75 default stores its pending observations under 0.75. Select that distance to return to those counts.

Live depth updates show qualifying large levels immediately without the historical ten-second wait or five-level cap. Tap the prices below the chart for the individual levels. Labels can group adjacent levels to fit the screen. Each level shows the real price of its largest order, so 1.00 is the same distance for buys and sells. The reference is the last trade, or the current bid–ask midpoint marked **Mid** when the last print is older than 3.5 seconds, absent, or already left behind by the quotes. A stale or crossed book blocks entries.

Red above means SELL and green below means BUY. When both sides are nearby the standing-order signal shows WAIT. A nearby opposing order or both sides in range block a new paper entry, including on the two-removal path. Without an opposing order, one order that is gone can trigger an entry. The banner shows that direction for five seconds when no standing order says otherwise, also while a paper position is open or entries are paused. The open position is listed separately with its own time, price and rule. Since 31 December 2026, 15:14, the opposite signal closes it and opens the other direction at the same quote (**Opposite signal: Close and turn**). That holds for every arrow on the banner, from a waiting order or from one that is gone. WAIT never closes a trade. **Turn on gone only** ignores the arrows of waiting orders and **Keep the trade** is the behaviour before. While entries are paused the trade is only closed. When the spread is as large as the stop it stays open. These are observations of order sizes. They do not establish the direction of the next market move.

Tap the banner to adjust the distance and choose a paper entry rule. **1 order gone** is the default since 31 December 2026, 14:11, at the owner's request, and orders that were filled count too. **2 orders gone** with **Filled orders: Do not count** is the rule before that. **Visible order** allows one paper entry per continuing qualifying heatmap level while it is present. Turning on that mode can immediately enter a paper position. The two rules share a single position and fixed exits. The log and CSV distinguish the entry sources. One standing level alone never counts as an order that is gone. A standing order opens at most one entry, also after the app was hidden or opened again.

1. Watch for a new increase in resting size, initially at least 5 oz. Check distance from the displayed reference at appearance and removal. Count a return to the previous size or below in up to 3 seconds. Filled orders count and keep the direction of the order: a sell order gives SELL, a buy order gives BUY. They are reported at once, and a trade report up to 400 ms later only corrects the label. With **Do not count** the scanner waits those 400 ms and leaves possible fills out. Overlapping bursts and levels lost from the visible book never count. Each range keeps its own first removal, including the original 5.00 counts on upgrade.
2. One sell order gone opens a paper SELL at the bid, one buy order gone a paper BUY at the ask. In the rule with two orders the first one is kept on each side, including across refreshes, and the next one on that side must appear after the first is gone. Prices can differ. Separate ledgers prevent combining venues.
3. Default fixed distances are SL 1.00 and TP 2.00 in quote units per ounce. Changes affect future entries only. Size uses the smaller of 0.5% of a simulated 10,000 starting balance (updated after each close) at the stop or 1× exposure. The terminal logs a signal without an entry if paused, already in a position, or unable to enter within the stop and size limits.
4. Keep ATLAS visible and connected during gold hours. Replay and snapshot-only feeds cannot trigger entries. A gap discards unfinished observations and marks any open position uncertain. Exits use the next observed opposite quote, which can cross the fixed level. Fees are excluded. Activity and CSV export are local to this device. The 3/10/30/60-second checks measure midpoint direction after each qualifying removal, independently of simulated returns, with separate counts for filled orders and orders taken away.

A size decrease in a grouped book cannot establish an individual cancellation or a trader's identity. No broker orders are sent. Run `node --test test/one-order.test.mjs test/terminal.test.mjs test/near-order.test.mjs test/heatmap-sync.test.mjs` for the rules and backups, and `python3 test/signal_test.py` with the test exchange running for the screen.

The version before turning is on `backup/atlas-before-turn-20261231` and `backup/pages-before-turn-20261231`. The version before the one-order rule is on `backup/atlas-before-one-removal-20261231` and `backup/pages-before-one-removal-20261231`. On the phone the earlier paper accounts are stored under `atlas.before-one-order.20261231`. **Bot Terminal → Reset trades** (two taps) starts the paper account of the selected exchange again at 10,000 and keeps all settings. The account before it is kept once under `atlas.terminal-reset.<exchange>` for **Undo reset**. **Bot Terminal → Scanner settings → Back to my old settings** restores the rule and distances, and **Settings → Bring back the old settings** restores the preferences listed below. Both buttons can be undone.

The previous 0.75 heatmap version is on `backup/atlas-before-heatmap-sync-20261231` and `backup/pages-before-heatmap-sync-20261231`. The intermediate version with just the original removal terminal is saved on `backup/atlas-before-near-orders-20261231` and `backup/pages-before-near-orders-20261231`. The original rollback target below remains unchanged.

## Restore point before Bot Terminal

“Go back to the old settings” refers to the 31 December 2026 version with Six screens and the 15m/2m Heikin Ashi strategy. Preserve these two GitHub branches.

| Target | Backup | Commit |
| --- | --- | --- |
| `atlas` | `backup/atlas-before-terminal-20261231` | `e8a2eac8adab621d439f27f37b2d2653b47530d1` |
| `gh-pages` | `backup/pages-before-terminal-20261231` | `8507fb42e66525e927a6c2ae902c11b679b775e5` |

For a requested rollback, restore each saved tree as a new commit on its target branch and verify that the published files match. Preserve history and the backups. The app saves the original local preferences once per browser profile on first launch under `atlas.before-terminal.20261231`. Its `before` object stores the raw values of `atlas.S`, `atlas.desk`, `atlas.signalMode`, `atlas.dr` and `atlas.rules` without the `atlas.` prefix on the keys. For a device settings rollback, reapply those raw strings before app initialization on that device and remove only the listed keys whose saved value was null. Preserve journals, recordings, credentials and paper history. A GitHub rollback alone cannot access browser settings. Clearing site data erases the device copy.
