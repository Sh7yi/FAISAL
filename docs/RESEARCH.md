# What the detectors are worth

Measured on 27 December 2026 with the development bench in `app/research`. Everything here comes from real past trades of OKX XAU-USDT-SWAP, loaded trade by trade. Nothing after 18 December 2026 was used; those days stay untouched for a later check.

**Data: 3,242,044 trades, 180 hours on 18 weekdays from 23 November to 18 December 2026** (without the two Thanksgiving days): 01:00 to 04:00, 07:00 to 10:00 and 13:00 to 17:00 UTC, so parts of the Asian, London and New York hours.

## How it was measured
- The detector that runs on the phone was fed with the trades in order, one second at a time. It cannot see anything later than its own second.
- Every event was followed for 1, 5, 15, 30 and 60 minutes.
- **Direction:** did the price go the way the event points? Compared with flipping the direction at random in blocks of one or two hours, so that clustered events do not count as independent.
- **Size:** was the move bigger than usual, whatever the way? Compared with ordinary minutes of the same half hour of the day and the same recent volatility.
- **Many tests at once:** a result counts only when it passes a limit for all tests together (Benjamini and Hochberg, 10%), and when it has the same sign in the first 60% and the last 40% of the time.
- **Comparisons:** random moments with random sides, following or opposing the last minute, following the last 15 minutes.
- Before costs. A round trip costs about 0.30 dollars an ounce.
- On simulated prices without any effect, the same scorecard gave 1 false finding among 36 detector results; planted effects were found (`test/score.test.mjs`).

## Detectors
| Event | Cases | Its way after 1 / 5 / 15 / 30 / 60 min | Average after 15 min, USD | Size after 1 / 5 / 15 min | Result |
|---|---|---|---|---|---|
| Stacked footprint imbalance | 4191 | 47% / 49% / 47% / 48% / 49% | -0.27 | 1.15× / 1.08× / 1.03× | tells size, not direction |
| Large-trade cluster | 2632 | 46% / 49% / 48% / 49% / 50% | -0.36 | 1.18× / 1.07× / 1.01× | tells size, not direction |
| Upward liquidity sweep | 1429 | 47% / 48% / 46% / 43% / 43% | -0.65 | 1.22× / 1.11× / 1.07× | tells size, not direction |
| Downward liquidity sweep | 1394 | 49% / 51% / 50% / 52% / 53% | -0.09 | 1.16× / 1.06× / 1.05× | tells size, not direction |
| Aggression accelerating | 1224 | 47% / 48% / 49% / 50% / 50% | -0.19 | 1.13× / 1.06× / 1.02× | tells size, not direction |
| Unusually large trade | 922 | 50% / 52% / 51% / 52% / 52% | 0.27 | 1.20× / 1.04× / 1.04× | tells size, not direction |
| Aggressive continuation | 827 | 48% / 49% / 47% / 48% / 49% | -0.32 | 1.18× / 1.14× / 1.09× | tells size, not direction |
| Abnormal activity | 364 | – / – / – / – / – | – | 1.41× / 1.20× / 1.15× | tells size, not direction |
| CVD divergence | 349 | 48% / 47% / 52% / 50% / 48% | 0.23 | 1.17× / 1.03× / 0.97× | tells size, not direction |
| Sell absorption candidate | 316 | 56% / 45% / 49% / 49% / 49% | -0.18 | 1.15× / 0.99× / 0.98× | tells size, not direction |
| Volume climax candidate | 281 | 57% / 52% / 55% / 51% / 45% | 1.00 | 1.15× / 1.08× / 1.02× | tells size, not direction |
| Stop-run candidate | 354 | 52% / 51% / 55% / 50% / 51% | 0.75 | 1.16× / 1.10× / 1.08× | no information found |
| Buy absorption candidate | 309 | 54% / 54% / 53% / 54% / 53% | 0.24 | 1.10× / 1.11× / 1.10× | no information found |
| Trapped seller candidate | 162 | 50% / 49% / 49% / 48% / 49% | -0.10 | 1.05× / 1.08× / 1.08× | no information found |
| Failed breakout | 160 | 48% / 52% / 46% / 43% / 45% | -0.60 | 1.28× / 1.16× / 1.11× | no information found |
| Trapped buyer candidate | 139 | 46% / 57% / 53% / 53% / 49% | 0.30 | 1.09× / 1.19× / 1.01× | no information found |
| Volume level crossed | 69 | 40% / 52% / 47% / 49% / 73% | 1.13 | 1.03× / 0.91× / 1.01× | no information found |
| Breakout held | 57 | 61% / 46% / 42% / 43% / 41% | -0.76 | 1.22× / 1.13× / 0.87× | no information found |
| Volatility expanding | 36 | 50% / 53% / 57% / 52% / 52% | 0.21 | 2.68× / 1.76× / 1.74× | too few cases |
| Volume level rejected | 34 | 59% / 59% / 53% / 68% / 67% | 2.33 | 1.00× / 1.04× / 1.40× | too few cases |
| Seller exhaustion candidate | 32 | 46% / 38% / 63% / 43% / 38% | -0.20 | 0.72× / 0.89× / 0.85× | too few cases |
| Buyer exhaustion candidate | 29 | 31% / 50% / 58% / 52% / 35% | -1.46 | 0.75× / 0.89× / 1.17× | too few cases |
| Volatility compressed | 2 | – / – / – / – / – | – | 1.53× / 1.16× / 0.53× | too few cases |
| Every minute, always buy | 10787 | 48% / 47% / 46% / 46% / 45% | -0.34 | 1.00× / 1.00× / 1.00× | comparison |
| Random moments | 2690 | 48% / 48% / 49% / 51% / 49% | -0.15 | 0.99× / 1.02× / 0.99× | comparison |
| Follow the last minute | 2083 | 47% / 50% / 50% / 51% / 51% | -0.10 | 1.02× / 1.01× / 1.00× | comparison |
| Against the last minute | 2083 | 50% / 49% / 50% / 49% / 49% | 0.10 | 1.02× / 1.01× / 1.00× | comparison |
| Follow the last 15 minutes | 1984 | 47% / 47% / 48% / 51% / 53% | -0.20 | 1.01× / 1.00× / 1.00× | comparison |

**Reading it.** No detector told the direction, at any of the five horizons. "Its way" stays near 48 to 50%, like random moments; it is a little below 50% because the price sometimes does not move at all. Eleven detectors come before moves that are bigger than usual, mostly within the first minute. They are useful to wake you up, not to choose a side.

What changed in the app because of this:
- An event no longer counts as evidence for "up" or "down" anywhere. It is listed under "Noticed, but not counted".
- Every event shows its own record when it is opened.
- Event detection can hide the kinds without a measured effect.

Order-book events (walls, withdrawals, moved orders, refills, vacuum, spread, icebergs) could not be tested, because past order books are not free. The phone and the laptop recorder collect their own record; it appears under Research lab, "Collected on this phone".

## Microstructure features
38 features were built and tested in the same way. Direction is the rank correlation with the price change that followed. Size is the rank correlation with how much the next range differed from the expected range (below), so a feature gets credit only for what it adds.

| Feature | Direction | Size beyond expected | Result |
|---|---|---|---|
| Movement carries on or snaps back | +0.112 | -0.072 | rejected |
| Trades come in bursts | -0.072 | -0.070 | rejected |
| One-way share of the last 30 minutes | -0.061 | +0.055 | rejected |
| Same side follows same side | -0.072 | -0.050 | rejected |
| Net flow of small trades | +0.055 | +0.046 | rejected |
| Price move, 15 minutes | +0.059 | +0.040 | rejected |
| Fading intensity of buys against sells | -0.023 | +0.038 | rejected |
| Distance from the 30-minute average price | +0.051 | +0.037 | rejected |
| Prices crossed per second | -0.098 | +0.037 | rejected |
| Trades per second against 30 minutes | +0.032 | +0.034 | rejected |
| Volume against 30 minutes | +0.032 | +0.034 | rejected |
| Volume high or low in the range | +0.070 | -0.030 | rejected |
| Move per ounce against 30 minutes | -0.040 | -0.030 | rejected |
| Repeated identical sizes, net | +0.013 | +0.029 | rejected |
| Price move not explained by flow | -0.027 | +0.026 | rejected |
| Place in the 30-minute range | +0.063 | +0.026 | rejected |
| Price move, 5 minutes | -0.035 | +0.024 | rejected |
| Impact of buying against selling | -0.027 | +0.024 | rejected |
| Net aggression, 15 minutes | +0.046 | +0.023 | rejected |
| Price move, 1 minute | -0.013 | +0.023 | rejected |
| Movement: 5 minutes against 30 | +0.029 | -0.023 | rejected |
| Up moves against down moves | +0.055 | +0.022 | rejected |
| One-sided flow, either side | -0.045 | -0.022 | rejected |
| Large against small traders | -0.018 | -0.021 | rejected |
| Spread implied by price bounces (Roll) | -0.022 | +0.021 | rejected |
| Movement: 1 minute against 30 | +0.035 | +0.019 | rejected |
| Impact slope (Kyle) | -0.071 | -0.019 | rejected |
| Average trade size against 30 minutes | +0.038 | +0.018 | rejected |
| One-sidedness of volume (VPIN) | -0.096 | +0.018 | rejected |
| Net flow of large trades | -0.029 | -0.013 | rejected |
| Aggression speeding up | -0.011 | -0.013 | rejected |
| Net aggression, 5 minutes | -0.035 | -0.012 | rejected |
| Pull of the nearest $10 number | +0.017 | -0.012 | rejected |
| Seconds without a trade | -0.036 | -0.012 | rejected |
| Trades in a row on one side | -0.009 | -0.007 | rejected |
| Net aggression, 1 minute | -0.019 | -0.006 | rejected |
| Share of the movement from jumps | -0.030 | +0.003 | rejected |
| Volume packed into few seconds | -0.046 | -0.002 | rejected |

**Result: all 38 rejected.** None told the direction. In a first run on 126 of these hours, against a simple volatility measure, seven of them looked useful for the size of the next move (trades per second, prices crossed per second, volume, movement in the last one and five minutes and others). Measured against the expected range they added nothing: that formula already contains what they know. So they were not put into the app.

**A mistake that was caught.** The first version of this test took each day's own average out before correlating. It then "showed" that a price high in its 30-minute range tends to fall (correlation -0.30 after an hour). That is an artefact: in a short sample the average already contains the future. With the corrected method the effect is gone.

## Expected range
How far the price travels in the next 5, 15, 30 and 60 minutes, from the highest to the lowest price. A small formula of the moves of the last 5, 30, 60 and 1,440 minutes, the volume and the half hour of the day. Fitted on 8,950 moments from 5 October to about 22 November 2026 and checked on later moments that it had not seen:

| Next | Later moments | Ended inside the 80% band | Error | Error of a constant guess | Error of "as the last half hour" |
|---|---|---|---|---|---|
| 5 min | 5,123 | 83% | 0.344 | 0.474 | 0.361 |
| 15 min | 4,915 | 81% | 0.323 | 0.435 | 0.347 |
| 30 min | 4,610 | 79% | 0.323 | 0.423 | 0.351 |
| 60 min | 4,013 | 77% | 0.325 | 0.412 | 0.361 |

Errors are average differences of logarithms; smaller is better. The gain over the simple rule is real but modest. The band says nothing about the direction. It is made for the hours when real gold is open and should be fitted again every few months.

## Buy or sell (version 3.2)

A rule for the next seconds, made from 13 numbers: bought against sold over 3, 10, 30, 60 and 180 seconds, the move over the same times and over 15 minutes, and the number of buys against sells over 10 and 60 seconds. It was fitted on the first 10 of 18 days for the move of the next 10 seconds, then frozen. The other 8 days only checked it: 9,396 calls. The table leaves out moments with a usual ten-second move above 1.03 dollars, where the direction was a coin flip in both parts.

| Seconds after the call | Right after 10 s | Average, dollars an ounce | Better than zero on |
|---|---|---|---|
| 1 | 61.4% | 0.095 | 8 of 8 days |
| 2 | 58.5% | 0.068 | 8 of 8 |
| 3 | 56.4% | 0.053 | 8 of 8 |
| 5 | 54.0% | 0.029 | 7 of 8 |
| 10 | 51.0% | 0.004 | 4 of 8 |

Only while gold is calm (usual ten-second move below 0.75 dollars) it was better, in both parts: 58.9% and 58.4% three seconds after the call, against 51.5% in faster moments. The page therefore shows a side only while gold is calm. Results of those 6,922 later calls: 63.7% after 1 second, 60.7% after 2, 58.4% after 3, 55.1% after 5, 51.9% after 10.

These are changes of the middle price, before any cost. The usual gap on OKX is 0.10 dollars, so the rule does not pay for its own trades.

The first seconds are flattered. Past trades hold no quotes: the last traded price lags behind the buy and sell prices that were really on offer. A second test (`research/scalp3.js`, rows REAL COST) bought at the next buy trade and sold at the next sell trade. It gave a higher result than without costs, which is impossible. Those prices were too good to get, so that test is not valid and is only kept as a warning. The app counts its own live result with the middle of the real quotes, three seconds after each call, only while real gold is open.

The test uses OKX only. The price of a broker can move earlier than OKX.

## Does any combination earn money? (version 4.0)

**No. Nothing passed.** Code: `app/js/core/edge.js` (ideas, exits, statistics, the same code the live page and the recorder run), `app/research/edge.js`, `app/research/learn.js`.

- **Ideas:** 140 entries in six families (flow, momentum, reversal, absorption, sweep, breakout), each the same for buying and selling, times six exits (time, stop and target, leave when the flow turns). 840 combinations.
- **Costs:** spread 0.12, commission 0.07, slippage 0.035, together 0.225 dollars an ounce. The spread is the median of 16.7 million real Pepperstone quotes from October to 18 December 2026 in the hours studied (0.11 to 0.12). Commission from the account's reports.
- **Delay:** entry two seconds after the second in which the signal is finished. Checked again with four.
- **Search days:** 18 days, 23 November to 18 December 2026, 153 usable hours. These days had been looked at before.
- **Exam days:** 19 of 37 weekdays between 1 October and 20 November 2026. Never examined before. They are earlier in time than the search days, so this shows whether an idea holds on other days, not a forecast.
- **Sealed days:** the other 18 weekdays. Not opened, because nothing earned it.

**Search.** 753 combinations had at least 40 trades on 8 days. 327 were above zero before costs, 41 after. The best had t = 1.48. When every idea's own average is removed and whole days are drawn again, the best of the useless rest has t above 3.5 half of the time. So the best result is what luck gives (p = 0.998).

| Family | Tested | Above zero after costs | Average, dollars an ounce |
|---|---|---|---|
| flow | 144 | 5 | -0.256 |
| momentum | 125 | 14 | -0.309 |
| reversal | 88 | 11 | -0.274 |
| absorption | 180 | 8 | -0.269 |
| sweep | 72 | 0 | -0.230 |
| breakout | 144 | 3 | -0.271 |

**Exam.** Eight combinations were chosen before the exam days were opened: above zero in both halves of the search days.

| Combination | Search net | Exam trades | Exam net | t | Four seconds late |
|---|---|---|---|---|---|
| flow.60-0.8-3-0, 10 min | 0.460 | 67 | 0.261 | 0.41 | 0.107 |
| flow.60-0.8-3-1, 10 min | 0.628 | 39 | 0.527 | 0.61 | 0.480 |
| momentum.300-3-1.5-0, 30 s | 0.488 | 49 | -0.433 | -1.83 | -0.632 |
| momentum.300-3-1.5-1, 30 s | 0.437 | 44 | -0.525 | -1.97 | -0.768 |
| absorption.60-0.7-1.5-0.5-1, 10 min | 0.344 | 46 | -0.777 | -1.10 | -0.792 |
| absorption.30-0.7-3-0-1, 10 min | 0.487 | 21 | -0.651 | -0.79 | -0.756 |
| absorption.60-0.5-1.5-0.5-1, 10 min | 0.248 | 78 | -0.810 | -1.26 | -0.749 |
| reversal.60-2.5-3-1, stop 1.5 target 4 | 0.344 | 41 | -0.116 | -0.15 | -0.355 |

The two flow rules are almost the same rule. They stayed above zero, but t = 0.4 to 0.6 is far from proof.

**Learned mix.** Ridge regression on 48 measurements, judged on left-out days: no horizon from 30 seconds to 10 minutes was clearly above zero after costs (best of 12 lines t = 1.75). Frozen and applied to the exam days, it lost where it traded often: 5 minutes net -0.558 (476 trades, t = -3.0), 10 minutes net -0.739 (387 trades, t = -2.7).

**What follows from it.** The page says WAIT unless a rule earned money in the exam (t of 1 or more), again on the sealed days (at least 40 trades, t of 2 or more), and its practice trades do not disagree. All nine rules on trial keep collecting practice trades at live prices.

**Limits.** The signals and the prices are from OKX; only the size of the costs is from the broker. Trades hold no quotes, so results of the first seconds are flattered (see "Buy or sell"). Waiting orders are not in old data, so ideas that need them could not be tested. 37 days are few: a small edge could still be hidden.

## What this does not show
18 days of one market in one period are a small sample. A detector without an effect here could have one in another period, and the opposite. The test does not include fees above, slippage or your reaction time.

## The slow answer (28 December 2026)
The box on the Live page can judge the last three minutes instead of the last ten seconds: orders among the largest 3 in 100 of the last half hour count 60%, all trades 40%. It looks every 15 seconds and keeps a side for at least a minute. Rule fixed before the test, no settings were tried.
Test on 18 days and 143 hours of real OKX trades (23 November to 18 December), acting ten seconds late, 1,688 answers: right 47, 48, 50 and 48 of 100 times after 1, 3, 5 and 10 minutes; average move -0.06, +0.04, +0.02 and -0.05 dollars before costs, no value of t above 1.3. The app therefore calls it a description of what happened, not a forecast.

## One direction from 30 minutes (28 December 2026)
Five questions about the last 30 minutes (big trades, all trades, price change, price against its average, last hour). Four of five on one side and none against: ONLY BUY or ONLY SELL. It looks once a minute and stays for ten minutes unless three turn against it. Rule fixed before the test; no settings were tried; the sealed days stayed closed.
Test on 37 days, 258 hours, acting 30 seconds late. A side was shown 38% of the time. Looking every five minutes while a side is shown (1,153 looks): right 49, 50, 49, 49 and 54 of 100 times after 5, 10, 15, 30 and 60 minutes; average +0.18 dollars after 15 minutes before costs (t 0.6, days as units), positive on 15 of 37 days. At the first moment of a side (376 times): 45, 49, 47, 44 and 49 of 100. Buying 43, selling 53 of 100 after 15 minutes; too few days to tell from luck, and not used.
Conclusion: no proof that it earns money. The box in the app therefore carries the number itself.

## Fifteen months of prices (28 December 2026)
Question: can price and volume alone tell the direction of the next 15, 30 or 60 minutes? 5-minute OKX prices, 1 July 2025 to 30 September 2026, never used before. Search on 194 days until March 2026, check on 131 days from April 2026. 555 rules: follow or go against the move of 15 min to 8 h, of the day, the distance from the average of the day, and 4 h breakouts, in three strengths, by part of the day, with or without high volume.
Best rule in the search: t 2.92; by luck alone the best of 555 is above 2.63 half of the time and above 3.4 in 5%. So the search found nothing beyond luck. A learned mix (ridge regression by part of the day) was right 52 to 55 of 100 in the search and 50 to 52 of 100 in the check, with average moves of -0.16 to +0.15 dollars before costs (+1.07, t 1.2, for its rarest 5% at 60 minutes).
One lead held its sign in both parts: following the 2 h or 4 h move for 15 minutes while London is busy, +0.74 and +0.75 dollars in the check, t 1.9 and 1.8, but it was picked from 14 rules after seeing them.
One more check of that lead on 57 days from 1 October to 18 December 2026 (sealed days left out; it had a trade on 24 of them), rule unchanged: following 4 h for 15 minutes +0.56 dollars before costs, right 56 of 100, t 0.6; following 2 h +0.44, t 0.35. The sign held in all three periods, about +0.3 to +0.5 dollars after costs of 0.225. But it won on fewer than half of the days (46 of 105 and 12 of 24), so a few big days carry it. A candidate for practice trades, not a proven rule.
