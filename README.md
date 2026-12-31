# Noir Journal

## Run it (one click)

**Windows: double-click `Noir Journal.exe`** (in the top folder, with
the N logo). The journal opens in **its own app window** — not a
browser. No installs, no console window, nothing to set up. Closing
the window closes the app. Pin it to your taskbar or send a shortcut
to the desktop and it behaves like any other program.

Your journals live in the **`data` folder inside `resources\app`**
(back that folder up to keep your data). Moving from the older pack:
copy the contents of your old `data` folder into `resources\app\data`
before the first launch and everything carries over.

If Windows SmartScreen shows a warning the first time (the exe is
unsigned), click **More info → Run anyway**.

Fallback (opens in a browser instead; needs Node.js 22+): inside
`resources\app`, double-click `Launch.bat` (Windows), `Launch.command`
(Mac) or run `./Launch.sh` (Linux). If you downloaded the source from
GitHub instead of the app pack, those same launchers are in the top
folder — they install and build on first run, and your data then lives
in the `data` folder beside them.

## Look

The logo is a single-stroke **N** — up, diagonal, up, like the legs of a
balance curve — in a rounded square; it also serves as the favicon.
The mark and wordmark sit in the header on every page.

Noir is **dark theme only** — true black, with green/red reserved for
profit and loss. Use **Make it yours** in the header to pick from 30
bundled backgrounds and set the panel material (Solid / Frosted / Clear
glass) and picture strength. Your choice is saved between launches, and
everything floats in rounded translucent panels over the picture.

Press **Ctrl+K** (or "Jump to…" in the header) to jump straight to a
section or an account journal. In an account, the trades table sorts by
any column and filters by result or search text.

## Accounts & sign-in

Noir has full user accounts: **sign up** (name, email, password with
confirm + show/hide toggles, minimum 10 characters), **log in**, and
**log out**. Passwords are hashed with scrypt; sessions are database-backed,
30-day, http-only cookies. Login and signup are rate-limited
(20 attempts per 15 minutes per email + IP), and failed logins always
return the same generic message.

Every journal account belongs to one user — accounts, trades and rules
are fully isolated: another user cannot see, open or post to yours
(they get a 404, as if it didn't exist). Opening the app while signed
out takes you straight to the login page.

A dark trading journal. Green is profit, red is loss — nothing else shouts.

Your data lives in a local SQLite database on your machine — it never leaves it.

## What's in this build

- **Accounts first.** Create one journal per trading account: name,
  starting balance + currency, daily drawdown limit (%), max drawdown
  limit (%), and a drawdown type:
  - **Static** — the breach floor is fixed against the starting balance.
  - **Trailing** — the breach floor follows the highest balance reached.
- **Account page** with balance, peak balance, both limits in % and $,
  the breach floor, and how much drawdown room is left.
- **Trade logging** (button at the top right of each account): date, pair,
  direction, win / loss / breakeven, amount won or lost, a main chart link
  plus separate 15m / 1H / 4H chart links, mood, confluences, notes.
- **Balance graph** with the high water mark and low water mark, plus
  two drawdown lines: the **daily drawdown line** (each day's loss
  limit, off that day's starting balance) and the **max drawdown line**
  (the breach floor itself, stepping up with the peak on trailing
  accounts). Plus Expected RR, win rate, highest win and highest loss.
- **Auto-sync (sidebar).** The **Auto-sync** button in the header opens
  a slide-in panel: paste a free [MetaAPI](https://metaapi.cloud) token
  (from app.metaapi.cloud/token), your MT4/MT5 login, broker server and
  the read-only **investor password** — Noir provisions the account
  with MetaAPI and then imports your closed trades automatically
  whenever you open that journal (and any time you hit **Sync now**).
  Net P&L per position includes commission and swap; re-syncs never
  duplicate. The investor password is sent to MetaAPI once and never
  stored; the MetaAPI token is kept encrypted with a key that lives
  only in `data/.secret`. Read-only means Noir can never place a trade.
- **Mobile friendly.** The whole journal — accounts, graph, calendar,
  rules, forms and the auto-sync panel — is usable on a phone browser
  at the same address (on your home network, open
  `http://<your-pc-ip>:3000` from the phone while the app runs).
- **Calendar tab**: green profitable days, red losing days, trades per
  day, and the month's P&L with its highest winning and losing days.
- **Account setup for prop firms**: Phase 1 / Phase 2 / Funded, an
  optional profit target (tracked live on the account page), and a
  consistency rule — or explicitly "No consistency". When a rule is set,
  the account page shows your best day's share of total profit and flags
  it red when it passes the cap.
- **Rules tab**: add your own trading rules, each with a checkbox.
  Ticking a rule as followed raises your **discipline score**; marking
  it broken lowers it. The score also shows in the account header.
- Dark theme only; green/red reserved for profit and loss.
