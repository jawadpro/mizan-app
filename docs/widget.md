# iPhone widgets

Mizan has two Home Screen widgets, both running in Scriptable. On an iPhone, open **More › Widgets** in Mizan to see
them and add either one; that page only shows on an iPhone.

- [Monthly payments](#monthly-payments-widget): what's paid and what's due, and mark payments paid.
- [Queued messages](#queued-messages-widget): the bank alerts the Shortcut saved while you were offline, with one tap to import them.

One connection serves both: once one widget is connected on an iPhone, the other uses the same key.

## Claude app widget (no Scriptable)

The monthly payments checklist is also a native widget in the Claude app on iPhone (iOS 26.4 or later). It shows
what's paid, due and late, and each payment has a tick that marks it paid, linking the transaction Mizan matched.

It can't be typed into, so it pairs the other way round:

1. Add the widget. It shows an 8-character code, such as `K7QM-4XRT`.
2. In Mizan, open **More › Widgets** and type the code under **Claude app widget**.
3. Tap **Check** on the widget. It collects its own widget key and shows your payments.

The code works for 30 minutes and only once. The key goes straight from Mizan to the widget's private storage: nobody
copies it, and it can only read and mark payments, like the Scriptable widget's key. It shows under **Connected** as
"Claude widget", where you can remove it. (API: `GET /api/widgets/claim/new`, `GET /api/widgets/claim` with the
claim, and `POST /api/widgets/claim/approve` from a signed-in session.)

## Monthly payments widget

This month's payments on your iPhone's Home Screen or Lock Screen: what's paid, what's due and what's late. Tap a
payment and the checklist opens, where you mark it paid and link the bank transaction that paid it. Mizan suggests
the likely transaction by payee, amount and date.


The widget runs in [Scriptable](https://apps.apple.com/app/scriptable/id1405459188), a free iPhone app that runs small
JavaScript files and shows them as widgets. A web app can't put widgets on the Home Screen by itself.

### Set it up

1. In Mizan, open **Monthly payments** and tap **Home Screen widget**.
2. **On a computer**, scan the QR code with the iPhone camera. It opens a page with the next three steps.
   **On the iPhone**, the steps are right there in the dialog.
3. **Get Scriptable** from the App Store.
4. **Copy the script**, open Scriptable, tap **+**, paste, tap the title at the top and name it **Mizan Payments**,
   then tap **Done**. (The script is served by your Mizan at `/widgets/mizan-payments.js`.)
5. **Connect the widget.** Scriptable opens the script with a one-time code. It saves this Mizan's address and its own
   key in the iPhone's Keychain, and Mizan shows "connected". If the button does nothing, run **Mizan Payments** in
   Scriptable and type the address and code shown in Mizan.
6. **Add it to the Home Screen.** Touch and hold the Home Screen, tap **Edit › Add Widget**, pick **Scriptable**, choose
   the medium or large size and add it. Tap the widget while it jiggles and set **Script** to **Mizan Payments** and
   **When Interacting** to **Run Script**.

Lock Screen widgets work too (rectangular, inline and circular sizes): **Customize** the Lock Screen and add a
Scriptable widget the same way.

### Using it

- **Small:** paid count, a progress bar and the next payments due.
- **Medium (3 rows) and large (9 rows), with big text and tap targets:** unpaid payments first with their status (`Due 20 Nov`, `4 days late`) and
  amount, then the paid ones.
- **Tap a payment** to open its options:
  - **Paid: link Rs 12,340 · 9 Nov · K-Electric** when Mizan found a likely match,
  - **Paid: choose the transaction…** lists that month's unlinked spending, best match first, with a search,
  - **Paid, nothing to link** for cash or another account,
  - **Skip this month**, or **Mark as not paid** to undo.
- **Tap elsewhere on the widget** to open the whole checklist, with ‹ › to look at past months.

A part-paid payment (say school fees paid in two transfers) shows what's left, and you can link another transaction to
it. Everything you do here shows up on the Monthly payments page, and the other way round.

**Updates:** the script checks your Mizan about once an hour and replaces itself when there's a newer version, so you
paste it only once. (Copies added before version 2 have to be pasted once more.)

iOS decides when widgets refresh, usually every 15 to 30 minutes, so a change can take a little while to show on the
widget. The checklist inside Scriptable is always current. Without internet the widget shows the last copy and says
"offline".


## Queued messages widget

When an alert arrives without internet, the Mizan Shortcut saves it in a folder on the iPhone. This widget shows what's
waiting there, and a tap imports it all.

<p align="center"><img src="screenshots/queue-widget-mockup.png" width="860" alt="The queued messages widget: amber with alerts waiting, green when synced, and the Lock Screen circle" /></p>

- **Alerts waiting:** amber, with the count and their total ("3 alerts waiting · Rs 18,450") over a fanned stack of
  the messages, labelled by bank sender. The large size lists them.
- **All synced:** calm green with a check and when you last imported.
- **Tap it:** the Mizan Shortcut imports the queued alerts, then Scriptable comes back and shows what was added
  ("All synced ✓").
- **Lock Screen:** the round widget shows the count; rectangular and inline sizes work too.

### Set it up

1. In Mizan on the iPhone, open **More › Widgets** and tap **Add to Home Screen** on Queued messages. (On a computer,
   the dialog shows a QR code that opens the same steps.)
2. **Get Scriptable**, then **copy the script** and paste it into a new Scriptable script named **Mizan Queue**
   (served at `/widgets/mizan-queue.js`).
3. **Let Scriptable see the queue folder.** In Scriptable, tap the gear › **File Bookmarks** › **+** › **Pick Folder**
   and choose the folder the Shortcut saves offline alerts in, usually **On My iPhone › Mizan › queue-messages**. Name
   the bookmark **Mizan Queue** (naming it **queue-messages**, after the folder, works too). iOS only lets Scriptable read another app's folder through a bookmark you pick.
4. **Connect the widget**, the same as the payments widget. Already connected the Payments widget on this iPhone?
   Skip this; the queue widget uses the same key.
5. **Add it:** pick Scriptable's small or medium widget, set **Script** to **Mizan Queue** and **When Interacting** to
   **Run Script**. For the Lock Screen, add Scriptable's round widget with the same script.

The widget only reads the folder to count and total the alerts; it never sends them. They reach Mizan through the
Shortcut's import, as before. Like the payments script, it updates itself.

## Why a tap opens Scriptable, not Mizan

Tapping a widget runs its script in Scriptable, so everything happens there: marking a payment, picking the
transaction, or starting an import. The widgets never send you to Safari. iOS gives no way to open a web app saved to
the Home Screen from a widget or a link: any web address opens in Safari, where you'd be signed out. To get to Mizan,
use its Home Screen icon.

## Security

- The widget pairs like the Mizan Shortcut: a one-time code that works once, for 10 minutes. Mizan stores only a hash
  of the widget's key.
- **A widget's key can read the monthly payments checklist, mark payments, and start an import of queued alerts, nothing else.** It can't send bank
  alerts or read other data. The endpoints accept the Mizan Shortcut's key from the same iPhone too.
- Widgets are listed on the **Widgets** page and in the **Home Screen widget** dialog, apart from iPhones, with their own limit of 5. **Remove**
  stops a widget's key at once.
- The script itself holds no address or key, so it's the same for everyone and safe to share.

## API

All requests take `Authorization: Bearer <device key>`.

| Request | What it does |
|---|---|
| `GET /api/widgets/monthly?month=YYYY-MM` | The checklist (default this month): `summary`, `items` with `status`, `tone`, formatted `amount`, linked transactions and `suggestion`. |
| `GET /api/widgets/monthly/<id>?month=YYYY-MM&q=…` | That month's unlinked spending to link the payment to, best match first; `q` searches name or amount. |
| `POST /api/widgets/monthly/<id>` `{ "month", "action": "paid" \| "skipped" \| "undo", "transactionId"? }` | Marks it paid (linking the transaction if given, otherwise fully paid), skips the month, or puts it back to not paid. |
| `GET /api/widgets/queue` | `lastImport` (the last finished import with its summary), `lastAlertAt`, `shortcutName`. With `?run=<id>`, that import's state. |
| `POST /api/widgets/queue` | Starts an import and returns `runUrl`: a `shortcuts://` link that runs the Shortcut's import and comes back to Scriptable with `done=<id>` or `failed=<id>`. |

Pairing: `POST /api/devices/code` with `{ "kind": "widget" }` (signed in) returns the code, `runUrl`
(`scriptable:///run/Mizan%20Payments?pair=<pair link>`) and `pairPageUrl` (`/pair/widget#CODE`). The script opens the
pair link, which replies with `kind: "widget"`, `token`, `server` and `confirm`.
