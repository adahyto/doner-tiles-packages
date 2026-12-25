# Is `llms.txt` enough?

Before `doner-tiles-mcp` becomes a server for AI assistants: does an assistant with the checker make fewer mistakes than one that only has
the library's `llms.txt`? Written down before the runs.

- 10 tasks (`tasks.json`), each done once with `llms.txt` alone and once with `llms.txt` and `doner-tiles-mcp check`. Same model, same prompt,
  no other instructions, `run.sh`.
- An error is one of three things (`score.mjs`): an error from `check`, a WCAG 2.2 AA violation found by axe, or something the task and
  `llms.txt` ask for that is not on the page (`expects`). The last two do not depend on the checker. All of them get looked at by hand:
  an `expects` that refuses another correct way does not count, one cause found twice counts once.
- **No server** if with `llms.txt` alone at most 1 task in 10 has an error, or if the checker does not at least halve the number of errors.
