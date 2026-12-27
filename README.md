# Noir Journal

A private trading journal that runs entirely on your own computer. No cloud, no account with anyone else, no tracking — your accounts, trades and rules live in a local SQLite database on your machine.

Green is profit. Red is loss. Nothing else shouts.

## What it does

- **Multiple account journals** — starting balance and currency, daily and max drawdown limits, trailing or static breach floors, phase (Phase 1 / Phase 2 / Funded), optional profit target and consistency rule
- **Trade logging** — pair, direction, win/loss/breakeven, amount, chart links (main + 15m/1H/4H), mood, confluences, notes
- **Overview** — equity curve with high/low water marks and drawdown lines, Expected RR, win rate, highest win/loss, live risk card
- **Calendar** — daily and monthly P&L at a glance
- **Rules and discipline score** — write your rules, tick followed/broken, watch the score
- **Weekly logger and reports** — every account in one week view; breakdowns by pair, account, weekday and direction
- **Optional MT4/MT5 auto-sync** — connect a broker account through MetaAPI and closed trades import themselves
- **Dark and light themes**, statue wallpaper with floating translucent panels

## Run it locally

You need [Node.js](https://nodejs.org) **22 or newer** (the journal uses Node's built-in SQLite). Nothing else.

### One-click launcher

Download this repository (Code → Download ZIP, or `git clone`), unzip it, then:

- **Windows:** double-click `Launch.bat`
- **macOS:** double-click `Launch.command`
- **Linux:** run `./Launch.sh`

The first run installs dependencies and builds the app, then opens it in your browser at <http://localhost:3000>. Later runs start straight away. Keep the terminal window open while you use the journal; close it to stop.

### Manual

```sh
npm install
npm run build
npm start
```

Then open <http://localhost:3000>. (On Node 22, start with `NODE_OPTIONS=--experimental-sqlite npm start`; Node 23+ needs no flag. The launcher handles this for you.)

## First run

Create your account on the sign-up page — it exists only in your local database. Then add your first trading account and log a trade.

## Where your data lives

Everything is stored in the `data/` folder next to the app (`data/noir.db`, plus a local encryption key in `data/.secret` if you use auto-sync). Back up that folder and you have backed up your journal. Deleting it deletes your journal. It is excluded from git by `.gitignore`, so your data is never committed or uploaded anywhere.

Updating: download the new version, then copy your old `data/` folder into it before first launch — or extract the new version over the old folder, keeping `data/` untouched.

## Notes

- The app listens on port 3000 on your machine only by default through the launcher flow; don't expose it to the internet — it is designed as a single-user local app.
- Auto-sync is optional and uses your own free MetaAPI token; your broker investor password is never stored.
