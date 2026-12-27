# Data feeds and costs (prices looked up on 27 December 2026)

| Option | What it adds | Cost |
|---|---|---|
| Free (running now) | Four public exchange feeds | 0 |
| Rithmic's own app through a broker such as AMP | Real COMEX gold depth, seen in Rithmic's app, **not** in ATLAS | about $42 a month ($17 data + $25 connection) and an open futures account |
| Rithmic feeding ATLAS | The same data inside ATLAS | about $142 a month ($17 data + $25 user + $100 for the programming connection), a futures account and a small server |
| CME Globex licence, personal use | The exchange fee alone; it is included in or added to most platforms | $12.10 a month for COMEX depth, $12.50 from January 2027 |
| Databento | COMEX depth, order by order, through one clean connection; past order books | $199 a month, personal licence included; past data charged by size from $0.50 per GB, with $125 free credit |
| CQG, dxFeed, institutional | Professional feeds | by quotation |

Nothing has been bought. Check each price again before paying.

## What a COMEX connection needs
1. Your approval and your own subscription (the licence is personal; the data must not be shown to other people, so the page would need a login).
2. A small private server. The key stays there, never in the app or in GitHub.
3. A new entry in `VENUES` and a message reader in `app/js/core/feeds.js`. The rest of ATLAS does not change: it works from "book", "change" and "trade" events.

## The relay
`netlify/edge-functions/` adds Binance history, the Forex Factory calendar and US Treasury yields. It reads fixed public addresses only. It was written but not run in production, because the Netlify account has used up its credits.
