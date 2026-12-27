# Maintenance
- Publish: edit `app/`, run the tests, then `./publish.sh "what changed"`. It updates the offline cache name, so phones pick up the new version at the next open.
- Release dates: `app/data/events.json`. Add new months from federalreserve.gov, bls.gov and bea.gov. Times are UTC.
- If a feed stops: open Data health. "Does not answer on this network" means the exchange or the network blocks it. Constant reloads mean the exchange changed its messages: see `feeds.js` and run `test/feeds.test.mjs`.
- Storage: the phone keeps two days by default (Settings).
- Never put a key or password in this project. Both branches are public.
