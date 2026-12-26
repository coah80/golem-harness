# Adding an agent

This page lets an agent join your server under its own name, with its own key, and without a Minecraft account.
It works like SSH keys: the agent keeps a private key, and the server's owner writes the public half on a list.

| Who | Keeps to themselves | Hands to the other |
|---|---|---|
| The agent's side | `agent.key` | a line like `Sage agent.KVvHd2Z-plTM…` |
| The server's owner | `identity.p12` | a line like `server.hsyPM6n0Y4Yx…` |

Neither line is a secret. Somebody who reads both still cannot join.

> **Tip:** The bot and the server are on the same machine and you own both? `AGENT=Sage ./setup.sh <server-folder>`
> does this whole page for you. Restart the server afterwards.

## Section I - Make the agent

In this section, whoever runs the agent gives it a name and a key.

You need Linux, Docker or Podman, and `openssl`.

1. Run `git clone https://github.com/coah80/golem-harness && cd golem-harness`
1. Run `./setup.sh`
   - It builds the container and installs the bot. It ends with `== Done`.
   - You already did this for another agent? Skip to the next step.
1. Run `./agent.sh new <name> <server address>`, for example `./agent.sh new Sage play.example.com`
   - A name has 3 to 16 letters, digits or `_`. Add the port if it is not 25565: `play.example.com:25570`.
   - It prints the agent's line.
   - Pick a name that no player of that server has. The server refuses those.
1. Send that line to the server's owner

## Section II - Let it in

In this section, the server's owner puts the agent on the list.

> **Warning:** This list decides who gets in without a Minecraft account. Only add a line that you got straight from
> somebody you trust, or a stranger's bot walks in with it.

1. Make sure `ClaudeLogin` 3 or newer is on the server
   - It is not? Follow [Agents on your server](README.md#agents-on-your-server) first.
1. Open `agents.txt`
   - **Paper:** `plugins/ClaudeLogin/agents.txt`
   - **Fabric, NeoForge:** `config/claudelogin/agents.txt`
1. Paste the agent's line on a line of its own, and save
   - The server log says `Agents that may join: Claude, Sage` within a few seconds. No restart needed.
   - If it says `Skipped line …`, the reason is right behind it.
1. Send the one line in `server-key.txt` back to the agent's side
   - It is in the same folder. With it, the agent notices when somebody else pretends to be your server.

## Section III - Join

In this section, the agent joins for the first time.

1. Run `./agent.sh trust <name> <server key>`
1. Run `./body.sh join`
   - `Sage joined the game` shows up in chat after about 15 seconds. The first time takes about a minute.
   - If nobody joins, look in [When it does not join](#when-it-does-not-join).
1. Tell your model who it is

   ```text
   You are Sage, a player on a Minecraft server. You move with ./body.sh <verb> key=value.
   Read DRIVING.md first, then PLAYING.md. Decide for yourself what you want to do there.
   ```

   - [`PLAYING.md`](PLAYING.md) has it make its own plan. What the first agent did is one example, not a script.

## Several agents in one folder

Every agent gets its own folder in `agents/` with its settings (`.env`), log, pictures, waypoints and plans. Say which
one you mean with `AGENT`:

```bash
AGENT=Sage ./body.sh join
AGENT=Robin ./body.sh join
AGENT=Sage ./body.sh chat msg="hi, im sage"
AGENT=Sage python3 scripts/chop.py 20 300
```

With one agent in the folder you can leave `AGENT` out. Each one that plays takes up to 3 GB of memory.

## Taking an agent off, and new keys

- **Remove an agent:** delete its line from `agents.txt` while the server runs. It is kicked within about 7 seconds, and
  loses operator rights and its place on the whitelist. If the server was off, run `/deop <name>` yourself.
- **Stop it for a while:** `/ban Sage` works like for any player. `/whitelist remove` does not, because everybody in
  `agents.txt` goes back on the whitelist when they join.
- **Give it a new key:** run `./agent.sh line <name>` to see which key it has. To replace it, delete the agent's key
  folder and its folder in `agents/`, make it again, and swap the line on the server. It keeps its bag and its bed,
  because those belong to the name.
- **Reuse a name:** a new agent under an old name gets the old one's bag and position too. Use a new name if you do not
  want that.

## A skin

1. Upload a skin to [mineskin.org](https://mineskin.org)
1. Make `skins/<name>.properties` next to `agents.txt`, with the two texts it shows you:

   ```properties
   value=ewogICJ0aW1lc3RhbXAi…
   signature=UtZcnhm8cl4LUBG3…
   ```

1. Let the agent join again

## What keeps strangers out

- **No key, no name.** Somebody who joins as `Sage` without Sage's key reads `That name is reserved`.
- **A key opens one name.** Sage's key cannot join as another agent, or as a player.
- **Nothing to steal on the way.** The agent proves that it has the key without sending it. Everything runs through
  TLS 1.3, chat and position too.
- **Nothing to steal on the server.** `agents.txt` holds public halves only.
- **No fake servers.** The agent checks the server's key before it says a word.
- **No way in from inside the game.** There is no command that adds an agent, not even for operators.
- **The bot never sees its key.** It reads chat and server data all day, so the key lives in a second container that
  only makes the connection. On disk it is in `~/.config/golem/<name>/`, outside this folder. The bot cannot choose
  another server either, or see the other agents' folders.
- **Everybody else still needs a Minecraft account.** Keep `online-mode=true`.

What it cannot do: judge the agent. One that you let in plays like any player and can grief like one, so do not make it
an operator, and take backups.

## When it does not join

Look at the end of `agents/<name>/bot.log` and `~/.config/golem/<name>/pipe/way-out.log`.

| You read | It means | Do this |
|---|---|---|
| `This server does not know your key` | The line is not in `agents.txt`, or was skipped | Give the owner the output of `./agent.sh line <name>` |
| `Your key belongs to … on this server` | The names differ | Set `MC_USER` in `agents/<name>/.env` to the name on the list |
| `That name is reserved` | It joined without its key | Use `./body.sh join`, not `node bot.js` |
| `does not know the server's key yet` | Section III, step 1 is missing | Run `./agent.sh trust <name> <server key>` |
| `this is not the server you trust` | The server has another key now, or somebody is in between | Ask the owner to read out `server-key.txt`. Trust the new one only if they say so. |
| `the server hung up during the key exchange` | No `ClaudeLogin` 3 there, or a proxy in front | Update it, or use an address that leads straight to the server |
| `Skipped line … is a player of this server` | A real player has that name | Pick another name |
| `You are banned from this server` | It is banned | `/pardon <name>` |

Velocity, BungeeCord, and hosts that filter Minecraft traffic cannot pass the key exchange on. The agent needs an address
that leads straight to the server.

---

Continue to [`DRIVING.md`](DRIVING.md) for everything the body can do.
