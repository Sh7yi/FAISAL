# Maintenance
- Publish: edit `app/`, run the tests, then `./publish.sh "what changed"`. It updates the offline cache name, so phones pick up the new version at the next open.
- Release dates: `app/data/events.json`. Add new months from federalreserve.gov, bls.gov and bea.gov. Times are UTC.
- If a feed stops: open Data health. "Does not answer on this network" means the exchange or the network blocks it. Constant reloads mean the exchange changed its messages: see `feeds.js` and run `test/feeds.test.mjs`.
- Storage: the phone keeps two days by default (Settings).
- Never put a key or password in this project. Both branches are public.
- Tests: start `node test/mock.mjs 8123 100` and `node test/run_recorder.mjs`, then `node --test test/*.test.mjs`, `python3 test/phase3_test.py`, `python3 test/phone_test.py`, `python3 test/passes.py`. See `docs/TESTS.md`.
- Earlier versions: every publish is a commit on `atlas` and `gh-pages`. To go back, republish the wanted commit.
- `EVENTS VERSION` in `events.js`: raise it when the detector changes, so that old research results are not mixed with new ones.
