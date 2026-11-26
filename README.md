# Gustave

Gustave is a custom coding-agent distribution based on [pi](https://pi.dev). It wraps pi with a branded CLI, bundled skills/tools, llama.cpp support, MCP access, subagents, memory, and the [`pi-powerline-footer`](https://pi.dev/packages/pi-powerline-footer) TUI.

## Copy/paste install

One-liner install/update:

```bash
curl -fsSL https://raw.githubusercontent.com/cwygoda/gustave/main/install.sh | sh
```

Private GitHub / non-default SSH key:

```bash
curl -fsSL https://raw.githubusercontent.com/cwygoda/gustave/main/install.sh | \
  GIT_SSH_COMMAND='ssh -i ~/.ssh/id_ed25519_cwygoda -o IdentitiesOnly=yes -o BatchMode=yes' sh
```

The script clones/updates `git@github.com:cwygoda/gustave.git` into `~/.local/src/gustave`, runs `pnpm install --ignore-scripts`, installs the absolute launcher into `~/.local/bin/gustave`, and runs `gustave self-test`. Before cloning/updating GitHub SSH repos, it probes your current `GIT_SSH_COMMAND`, default SSH setup, `~/.ssh/config` `IdentityFile` entries, and `~/.ssh/id_*` keys with a dry-run push to find a key with repository write access.

Script knobs:

```bash
GUSTAVE_REPO=git@github.com:cwygoda/gustave.git \
GUSTAVE_REF=main \
GUSTAVE_INSTALL_DIR=~/.local/src/gustave \
GUSTAVE_BIN_DIR=~/.local/bin \
GUSTAVE_ONLINE_TEST=1 \
  sh install.sh
```

Set `GUSTAVE_SKIP_SSH_DETECT=1` to skip SSH key probing.

Fresh machine manual install with private GitHub checkout:

```bash
GIT_SSH_COMMAND='ssh -i ~/.ssh/id_ed25519_cwygoda -o IdentitiesOnly=yes -o BatchMode=yes' \
  git clone git@github.com:cwygoda/gustave.git ~/.local/src/gustave && \
  cd ~/.local/src/gustave && \
  pnpm install --ignore-scripts && \
  node ./bin/gustave.mjs install-bin && \
  ~/.local/bin/gustave github-ssh --owner cwygoda && \
  ~/.local/bin/gustave self-test
```

From an existing Gustave repo checkout:

```bash
pnpm install --ignore-scripts && pnpm gustave install-bin && gustave self-test
```

If `pnpm gustave` is not available in your shell, use:

```bash
pnpm install --ignore-scripts && node ./bin/gustave.mjs install-bin && ~/.local/bin/gustave self-test
```

This installs `~/.local/bin/gustave` as a tiny launcher with **absolute paths** to the Node executable and this checkout's `bin/gustave.mjs`. That avoids the mise/pnpm failure mode where a repo-local `pnpm` or `node_modules/.bin` shadows or breaks a global pi installation.

Add this to your shell if needed:

```bash
export PATH="$HOME/.local/bin:$PATH"
```

Custom user bin dir:

```bash
node ./bin/gustave.mjs install-bin --dir "$HOME/bin"
```

## Architecture and engineering defaults

Gustave's base prompt and `architecture` skill bias it toward:

- hexagonal architecture / ports-and-adapters and clean architecture boundaries where appropriate
- domain/application logic independent of frameworks, IO, storage, HTTP, queues, and CLIs
- a fast test pyramid: many unit/domain tests, focused integration/contract tests, few high-value e2e tests
- modern fast CLI tools when available (`rg`, `fd`, `jq`, `yq`, `bat`, `eza`, `delta`, `hyperfine`) with portable fallbacks when needed

[Ponytail](https://pi.dev/packages/@dietrichgebert/ponytail) is enabled in `full` mode by default to favor the smallest complete change. Use `/ponytail lite|full|ultra|off`; its review and audit skills are available through `/ponytail-review` and `/ponytail-audit`.

## Commit policy

When Gustave creates commits, it enforces:

- **Conventional Commits only**: `type(scope): summary`
- no agent/AI attribution lines such as `Generated with Claude Code`
- no `Co-Authored-By` / `Signed-off-by` lines naming Claude, Codex, ChatGPT, OpenAI, Anthropic, Gustave, or pi

Gustave enforces this two ways:

1. It appends the rule to pi's system prompt.
2. The `commit-policy` extension validates `git commit -m ...` messages before the
   bash tool runs them and blocks violations. This is agent-side only: Gustave
   never sets `core.hooksPath` in other repositories.

The Gustave repo itself also installs a local `commit-msg` hook (see below) for
human commits; it shares the same policy module as the extension.

## Development tooling with mise

Gustave uses mise to pin local development tools:

```bash
mise install
mise run check
```

Pinned tools in `.mise.toml`:

- Node.js
- pnpm
- ShellCheck
- shfmt

Lint/format commands:

```bash
mise run lint
mise run format
pnpm lint
pnpm format
```

Install repository Git hooks:

```bash
mise run install-hooks
# or
pnpm hooks:install
```

Hooks:

- `pre-commit` runs lint + typecheck through mise when available.
- `commit-msg` enforces Conventional Commits and blocks agent attribution lines.

Bypass pre-commit lint only when necessary:

```bash
GUSTAVE_SKIP_LINT_HOOK=1 git commit ...
```

## Updating with self-tests

```bash
gustave self-update
```

`self-update` does:

1. detects the right GitHub SSH key for `github.com/cwygoda` when this checkout's git remote points there,
2. `git pull --ff-only`,
3. dependency install,
4. local self-tests,
5. reinstalls the absolute user-bin launcher.

Include the live Svelte MCP smoke test and verify the bundled pi package is on npm's latest tag:

```bash
gustave self-update --online
```

Bump pi to its latest release (past the `^` caret in `package.json`) and refresh the lockfile before testing:

```bash
gustave self-update --upgrade
```

Run tests without updating:

```bash
gustave self-test
gustave self-test --online
```

## GitHub SSH detection for `github.com/cwygoda`

On machines where your default SSH key is **not** connected to your private GitHub account, run:

```bash
gustave github-ssh --owner cwygoda
```

Gustave probes `~/.ssh/config` and private keys under `~/.ssh`, asks GitHub which account each key authenticates as, and persists the matching command to `~/.gustave/config.json`:

```json
{
  "env": {
    "GIT_SSH_COMMAND": "ssh -i ~/.ssh/your-cwygoda-key -o IdentitiesOnly=yes -o BatchMode=yes",
    "GUSTAVE_GITHUB_OWNER": "cwygoda"
  }
}
```

You can force it manually:

```bash
GUSTAVE_GITHUB_SSH_COMMAND='ssh -i ~/.ssh/id_ed25519_cwygoda -o IdentitiesOnly=yes' gustave github-ssh --owner cwygoda
```

That persisted `GIT_SSH_COMMAND` is injected into Gustave/pi/subagents, so Git operations against `github.com/cwygoda/...` use the correct identity.

## CLI

```bash
gustave [pi options] [@files...] [messages...]
gustave update [pi update options]      # pi update passthrough
gustave auth [...args]                  # pi auth passthrough
gustave mcp [...args]                   # pi mcp passthrough
gustave self-update [--online] [--upgrade]  # Gustave update + tests (--upgrade bumps pi to latest)
gustave self-test [--online]
gustave install-bin [--dir ~/.local/bin]
gustave github-ssh [--owner cwygoda]
gustave mcp [add|remove|list|login|logout ...]  # manage ~/.gustave/agent/mcp.json
gustave paseo [...args]
gustave pi-help
```

Examples:

```bash
gustave -p "Summarize this repository"
gustave --model sonnet:high "Refactor the auth module"
gustave update --all
gustave mcp list
gustave paseo ls
```

## Configuration

Gustave merges config files in this order:

1. `~/.config/gustave/config.json`
2. `~/.gustave/config.json`
3. `./.gustave/config.json`

Set `GUSTAVE_CONFIG=/path/to/config.json` to load an explicit config first.

Example for Bedrock:

```json
{
  "env": {
    "AWS_PROFILE": "dev",
    "AWS_REGION": "us-east-1"
  },
  "envFiles": ["~/.gustave/env"],
  "piArgs": ["--model", "amazon-bedrock/<model-id>"],
  "theme": "gustave"
}
```

`envFiles` support simple `KEY=value` lines. With Pi 1.x, `--provider` requires an accompanying `--model`; use `--model provider/model-id` in `piArgs` when pinning a provider.

### llama.cpp

Gustave bundles [`pi-llama-cpp`](https://github.com/gsanhueza/pi-llama-cpp). Start a `llama-server`, then use `/models` inside Gustave to discover, load, unload, and select its models. The default server URL is `http://127.0.0.1:9931`.

For a different endpoint, add an environment variable to `~/.gustave/config.json`:

```json
{
  "env": {
    "LLAMA_SERVER_URL": "http://127.0.0.1:8080"
  }
}
```

For multiple named servers and model overrides, configure `llamaSettings` in `~/.gustave/agent/settings.json`:

```json
{
  "llamaSettings": {
    "servers": [
      { "url": "http://127.0.0.1:9931", "id": "local", "name": "Local" },
      { "url": "http://10.0.0.5:9931", "name": "Remote" }
    ]
  }
}
```

Use `/models servers`, `/models settings`, and `/models overrides` to manage the configuration interactively. Use `/login` to add an API key for an authenticated server.

### Subscription usage

Powerline shows the percentage used in the session and weekly quota windows for
the active Codex, Z.AI, or Kimi For Coding model. Open `/usage` for the full
[pi-usage](https://www.npmjs.com/package/pi-usage) panel and reset times when
available. Sign in with `/login` for Codex, or set the provider's API key for
Z.AI or Kimi.

The footer checks on startup, model selection, and after an agent response,
at most once every two minutes per provider. It hides when usage is unavailable
or Gustave starts with `--offline`. To hide it permanently, add
`custom:subscription-usage` to `powerline.disabledSegments`. If you define your
own `powerline.layout.secondary`, add `custom:subscription-usage` to that list
to show it.

### Bedrock credential refresh

When the provider is Amazon Bedrock and a request fails with `401`/`403` or an
AWS login-token error, Gustave first tries to renew the short-lived session from
the cached AWS CLI refresh token. If the refresh token is missing or invalid, it
offers to run browser login and can retry your last message.

- Default profile: `dev` (`GUSTAVE_BEDROCK_AWS_PROFILE` or
  `GUSTAVE_BEDROCK_PROFILE` overrides it; ambient `AWS_PROFILE` is ignored for
  Bedrock auth unless `GUSTAVE_BEDROCK_SET_AWS_PROFILE=0`)
- Cached refresh command:
  `env -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN -u AWS_CREDENTIAL_EXPIRATION aws configure export-credentials --profile=dev --format process`
  (loads fresh short-lived AWS credentials into the running Gustave process)
- Browser login command: `aws login --profile=dev`
- Override browser login with `GUSTAVE_BEDROCK_LOGIN_CMD`
- Override cached refresh with `GUSTAVE_BEDROCK_REFRESH_CMD`
- Disable proactive cached refresh with `GUSTAVE_BEDROCK_AUTO_REFRESH=0`
- Disable Gustave setting `AWS_PROFILE` from the Bedrock profile with
  `GUSTAVE_BEDROCK_SET_AWS_PROFILE=0`
- Trigger manually with `/bedrock-login`; use `/bedrock-login login` to skip the
  cached-refresh attempt

Commands must be real executables (not shell aliases) because they run without a
shell.

## Bundled capabilities

| Area | Tools/commands | Purpose |
|---|---|---|
| TUI | `pi-powerline-footer`, `/powerline`, `/bash-mode`, `/vibe` | fixed-editor powerline, git/context/token/cost segments, stash/history, bash mode, working vibes |
| Output style | `i-have-adhd`, Ponytail skills, `/ponytail ...` | action-first responses and minimal complete implementations |
| Architecture | `architecture` skill | hexagonal/clean architecture judgment, fast test pyramid, modern CLI tool defaults |
| Ask user | `ask_user` | structured human decision handshakes |
| Research | `web_search`, `fetch_url` | web/docs research (`BRAVE_API_KEY` optional) |
| Memory | `memory_save`, `memory_search`, `memory_delete` | durable memory in `~/.gustave/memory` |
| Plans | `plan_annotate`, `plan_read` | markdown plan tracking |
| Subagents | `subagents_list`, `subagent` | isolated specialized pi subprocesses |
| Codemode | `codemode` | Pi 1.x JavaScript tool orchestration enabled by default |
| Safety | `cc-safety-net`, `/cc-safety-net`, `/credential-redactor` | blocks destructive commands and secret access while redacting accidental credential output |
| Bedrock auth | `/bedrock-login`, `GUSTAVE_BEDROCK_*` | renews Amazon Bedrock AWS CLI login sessions from cached refresh tokens, falls back to `aws login --profile=dev`, then offers to retry |
| Models | `pi-llama-cpp`, `/models`, `/model` | uses local llama.cpp servers as model providers |
| Code diagnostics | [`pi-lens`](https://github.com/apmantza/pi-lens), `/lens-health`, `/lens-toggle` | language-server diagnostics, linting, and formatting after edits |
| Subscription usage | `pi-usage`, `/usage` | displays supported subscription quotas in the Powerline footer |
| MCP | Pi `/mcp`, MCP tools, task-backed tool calls, `gustave mcp ...` | task-aware Pi 1.x MCP extension over stdio/HTTP |
| Svelte | bundled Pi MCP server `svelte` | official Svelte documentation and autofix tools |
| Paseo | `gustave paseo ...` | external multi-agent orchestration |
| Browser | `agent_browser` | native browser automation via `pi-agent-browser-native` |

### Browser setup

The browser extension is optional. It supports Apple Silicon macOS and Linux with Node.js `^24.22.3 || >=26.13.1`. Follow the [upstream install guide](https://github.com/fitchmultz/pi-agent-browser-native#install-and-start) to install `agent-browser` 0.45.0 or newer on `PATH` and download Chrome. Gustave already loads the extension when installed, so skip the `pi install` step.

## Safety controls

Gustave bundles [CC Safety Net](https://pi.dev/packages/cc-safety-net) to block destructive commands and secret-file access before tool execution. Run `/cc-safety-net` for its rules, integrations, and diagnostics.

The local credential redactor complements it by filtering accidental secret output before it reaches the model or session. It also blocks explicit credential-export commands that CC Safety Net intentionally allows. Together these layers block actions such as:

```bash
gh auth token
aws configure export-credentials
aws configure get aws_secret_access_key
cat ~/.aws/credentials
cat ~/.config/gh/hosts.yml
```

It also redacts common token shapes from `bash` and `read` tool output before they enter the session. Normal commands such as `gh repo view`, `gh pr list`, `aws s3 ls`, and `aws sts get-caller-identity` remain available.

Check status inside Gustave:

```text
/credential-redactor
```

## MCP servers

Gustave uses a task-aware extension built on Pi 1.x's public MCP API. It preserves Pi's `/mcp` UI, OAuth credentials, resources, exposure modes, and lazy reconnection while adding transparent support for `io.modelcontextprotocol/tasks`: task-backed tool calls are polled until they return a normal tool result. Bundled servers are written to `~/.gustave/agent/mcp.json`:

- `svelte` — official Svelte MCP over HTTP.

Manage servers from `/mcp` inside a session. From a shell, `gustave mcp ...` wraps
`pi mcp ...` and edits `~/.gustave/agent/mcp.json`:

```bash
gustave mcp list
gustave mcp add filesystem -- npx -y @modelcontextprotocol/server-filesystem .
gustave mcp add docs --url https://example.com/mcp
gustave mcp remove docs
```

Servers written for other agents (Cursor, Claude, Codex, VS Code, opencode) can be
copied/converted into Gustave's `mcp.json`. Inside a session, the model reaches
MCP tools through their configured exposure mode.

## Paseo

Gustave bundles `@getpaseo/cli`:

```bash
gustave paseo --help
gustave paseo run "implement user authentication"
gustave paseo ls
gustave paseo attach <id>
gustave paseo send <id> "also add tests"
```

## Pi package

This repository is also a pi package. Pi discovers resources from:

- `extensions/`
- `skills/`
- `prompts/`
- `themes/`

The wrapper writes initial Gustave settings into `~/.gustave/agent/settings.json`, Pi MCP config into `~/.gustave/agent/mcp.json`, and keeps paths absolute. Gustave enables Pi 1.x `codemode` by default. Gustave bundles `pi-powerline-footer` and `pi-llama-cpp` as dependencies and loads their extensions directly; the local `gustave-ui` extension only publishes a small `gustave` status item for the powerline.
