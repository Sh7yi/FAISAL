# Known limits

**Not possible with the free data**
- COMEX depth and COMEX volume: needs a paid licence.
- Past heatmaps from before you used ATLAS: past order books are not free. The heatmap starts when the app opens and is recorded on the phone.
- Hidden orders. ATLAS can see trades larger than the displayed size and calls it "possible refill"; it never confirms an iceberg.
- Who placed an order, or why it was cancelled. Cancelled orders are reported as removed, not as manipulation.
- Total market volume of spot gold. It does not exist as a single number.

**Not built**
- Pepperstone MT5 link (needs a program on the laptop and a private server).
- Alerts while the phone is locked need the recorder on the laptop (`recorder/README.md`) and, for the message itself, the free service ntfy.
- Dollar index and live US yields (need the relay). Release dates are stored from the official Fed, BLS and BEA schedules and must be refreshed for later months.
- Written answers from a general AI. "Ask ATLAS" uses fixed rules on live data; it understands its listed topics only.

**Phase 2 parts that are only interpretation**
- Absorption, exhaustion, iceberg, trapped traders, stop runs, climax and moved orders are marked "inferred". They describe a pattern; nobody can see who traded or why.
- The command centre and the scenarios count evidence. The counts are not probabilities, and no accuracy is claimed. On 18 days of real past trades no detector and no feature told the direction (`docs/RESEARCH.md`).
- "Moved" orders and "withdrawn without trading" are worked out from the size at a price and the trades there. Orders carry no names. One price level can hold many traders.
- The expected range says how far, never which way. It was fitted on OKX candles and is shown only for the hours when real gold is open.
- Similar past moments and event research compare with random moments. On random test data they found nothing, as they should.
- Event research on past trades has no order book, so book events (walls, withdrawals, vacuum, refills) can only be studied from your own recordings as they happen live.
- US holidays other than Christmas, New Year and Good Friday can end early; ATLAS shows a note but keeps the normal closing time.

**Other**
- iPhone Safari may delete recordings of a page that is not on the Home Screen after about a week without use.
- Weekends are thin: gold's main markets are closed and few ounces trade.
- Events have no proven value for the direction. Some come before bigger moves. See the scorecard in the Research lab.
- Alert rules can be tried on past trades only when they do not need the order book.
- A recording made while ATLAS was closed does not exist. Jumping to such a moment shows trades and candles, not the order book.
- Not yet tested on a physical iPhone; tested in Chromium at iPhone sizes.
- Live check of the published page on 27 December 2026 (a quiet Sunday): OKX and Hyperliquid ran with real data in a Chromium browser. Binance refused that browser's network and Bybit was not opened there. Both raw feeds did answer from the owner's own connection in the UAE the same night.
