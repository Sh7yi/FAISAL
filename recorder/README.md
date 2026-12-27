# ATLAS recorder

Keeps recording gold while the phone is locked. Runs on your own laptop, costs nothing, needs only Node.js 22 or newer.

1. Download the ATLAS code (GitHub, branch `atlas`, Code → Download ZIP) and unpack it.
2. Open the folder `recorder` and start `START_RECORDER.bat`. The window shows a key.
3. Phone access: install Tailscale on the laptop and the phone, then start `CONNECT_PHONE.bat` on the laptop and sign in with the same account on both. In ATLAS on the phone open More, Recorder, and enter the address and the 6 numbers from the recorder window. The numbers work once and change every ten minutes. Only your own devices can reach it.

`START_RECORDER.bat` uses an installed Node.js. If there is none, it uses the copy that comes with the Codex app.

The laptop must stay on and awake. While it sleeps, nothing is recorded, and the gap is marked.

**Without Tailscale:** the recordings are files in `recorder/data`. Copy one to the phone and use "Open a recording".

**Alerts to a locked phone:** ATLAS, More, Recorder, "Turn on and send a test". The laptop sends the message through the push service of the phone's maker (Apple for an iPhone, iOS 16.4 or newer, ATLAS opened from the Home Screen). The text is encrypted for that one phone. No extra app and no account. The older way through the app ntfy still works with `"push": true` in `config.json`.

**Practice trades:** the recorder follows the ideas on trial day and night with pretend trades at the real prices (`paper.jsonl`). It cannot send an order.

**History:** with `"history": true` it also collects old public trades of the last 88 days, hour by hour, about ten requests a second at most (`history/okx`). It stops when the disk gets too full.

What it records: the order book once a second (400 price steps of $0.10), every trade, complete minutes with volume at price, and detected events. By default only while real gold is open.

Safety: it listens on the laptop itself only, every request needs the key, wrong keys are blocked after 20 tries a minute, it has no order function and no exchange account. It stops recording, and says so, when the recordings reach 5 GB or less than 10 GB is free on the disk. It never deletes anything.

Size in the test: about 20 KB a minute, so roughly 28 MB for a full day. A busy market can need more.
