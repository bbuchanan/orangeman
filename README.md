# RoastBot

Sarcastic Discord bot powered by Claude. Talk to it with an @mention (or by replying to it) or use `/roast`, `/ask`, `/verdict`, `/deep`, `/forget`.

## 1. Create the Discord app
1. https://discord.com/developers/applications -> **New Application**.
2. **Bot** tab -> **Reset Token** (this is `DISCORD_TOKEN`). Turn on **Message Content Intent**.
3. **General Information** -> copy **Application ID** (`DISCORD_CLIENT_ID`).
4. **OAuth2 -> URL Generator**: scopes `bot` + `applications.commands`; permissions *View Channels, Send Messages, Read Message History*. Open the URL and add the bot to your server.
5. In Discord, enable Developer Mode, right-click your server -> **Copy Server ID** (`DISCORD_GUILD_ID`).

## 2. Run locally
Install Node.js 20.6+ from nodejs.org, then in this folder:
```bash
cp .env.example .env   # (Windows: copy .env.example .env) then fill it in
npm install
npm start
```
`npm start` registers the slash commands and starts the bot. Leave the window open; closing it stops the bot.

## 3. Deploy (Railway, ~$5/mo or less)
1. Push this folder to a GitHub repo.
2. railway.com -> New Project -> Deploy from GitHub repo (it uses the Dockerfile).
3. Add the variables from `.env.example` under **Variables**.
4. Deploy. Logs should say `Logged in as ...`. Fly.io or any VPS with Docker works too.

The bot needs an always-on process (it holds a gateway connection), so serverless hosts like Vercel won't work for @mentions.

## Tuning
- Deep thoughts: edit `src/deep-thoughts.txt` (one per line).
- Personality: edit `src/persona.js`.
- Cost control: default model is Haiku; there is a per-user cooldown (`COOLDOWN_MS`).
- Memory is in-RAM per channel (last 20 messages) and resets on restart.

## GitHub integration
Set in `.env`: `GITHUB_TOKEN` (fine-grained PAT: Metadata read, Issues r/w, Pull requests r/w, Contents read), `GITHUB_REPOS` (comma-separated `owner/repo`), optional `DEV_CHANNEL_ID`.
Commands: `/issue` (Claude drafts it, you confirm with a button), `/issues`, `/prs`, `/review <number>` (AI code review; optional button posts it as a PR comment). Only repos in `GITHUB_REPOS` are reachable.

## Lore and chaos
- `/remember fact [about]`, `/lore`, `/forgetlore id`: facts the bot works into replies and roasts. Stored in `data/state.json` (git-ignored, so it stays on your machine).
- Random interjections: the bot occasionally reacts, drops a deep thought, or butts in uninvited. `/chaos off|low|medium|high` sets it per channel (default medium). Gated by a 5 min per-channel cooldown and a daily AI cap. It says nothing if the chat looks serious.
- Env knobs: `CHAOS_DEFAULT`, `CHAOS_COOLDOWN_MS`, `CHAOS_DAILY_CAP`.
- Emoji reactions need the **Add Reactions** permission in the channel.
- The persona is R-rated (profanity and crude humor), with hard limits on slurs, hate, threats and real wounds. Edit `src/persona.js` to tune it.

## Impersonate
`/impersonate who:Donald Trump prompt:...` posts a parody of any public figure or character. If `who` matches a server member (name or @mention), it mimics them instead, learned from their recent messages (RAM only, last 40, wiped on restart) plus any `/remember` lore mentioning them. `/forgetme` clears your own stored messages.

## Push and release announcements
Also announces PRs: opened, merged, closed without merging, reopened (each with a roast). Set `ANNOUNCE_CHANNEL_ID` (plus `GITHUB_TOKEN` and `GITHUB_REPOS`). The bot polls GitHub every minute and posts when the default branch gets new commits (with a one-line roast; `ANNOUNCE_ROAST=0` disables it) or a release is published. First run only records the current state, so nothing old is announced. Cursors live in `data/state.json`, so restarts don't repeat announcements. Polling works from a laptop; webhooks would need a public URL.
