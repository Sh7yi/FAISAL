# ATLAS recorder

Keeps recording gold while the phone is locked. Runs on your own laptop, costs nothing, needs only Node.js 22 or newer.

1. Download the ATLAS code (GitHub, branch `atlas`, Code → Download ZIP) and unpack it.
2. Open the folder `recorder` and start `START_RECORDER.bat`. The window shows a key.
3. Phone access: install Tailscale on the laptop and the phone, sign in to both with your account, then run `tailscale serve --bg 8787` on the laptop. Put the address it shows and the key into ATLAS → More → Recorder.

**Without Tailscale:** the recordings are files in `recorder/data`. Copy one to the phone and use "Open a recording".

**Alerts to a locked phone (optional):** install the free app ntfy, subscribe to the topic in `config.json`, set `"push": true` and restart. The message (rule name and gold price) then passes through ntfy.sh, an outside service. The topic name is random; treat it like a password.

What it records: the order book once a second (400 price steps of $0.10), every trade, complete minutes with volume at price, and detected events. By default only while real gold is open.

Safety: it listens on the laptop itself only, every request needs the key, wrong keys are blocked after 20 tries a minute, it has no order function and no exchange account. It stops recording, and says so, when the recordings reach 5 GB or less than 10 GB is free on the disk. It never deletes anything.

Size in the test: about 20 KB a minute, so roughly 28 MB for a full day. A busy market can need more.
