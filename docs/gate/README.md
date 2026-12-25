# Is `llms.txt` enough?

Before `doner-tiles-mcp` becomes a server for AI assistants: does an assistant with the checker make fewer mistakes than one that only has
the library's `llms.txt`? Written down before the runs.

- 10 tasks (`tasks.json`), each done once with `llms.txt` alone and once with `llms.txt` and `doner-tiles-mcp check`. Same model, same prompt,
  no other instructions, `run.sh`.
- An error is one of three things (`score.mjs`): an error from `check`, a WCAG 2.2 AA violation found by axe, or something the task and
  `llms.txt` ask for that is not on the page (`expects`). The last two do not depend on the checker. All of them get looked at by hand:
  an `expects` that refuses another correct way does not count, one cause found twice counts once.
- **No server** if with `llms.txt` alone at most 1 task in 10 has an error, or if the checker does not at least halve the number of errors.

## Result, 2026-12-25: no server

20 runs with `claude-sonnet-5-6`, library 4.1.0. `results.json` has the scores as they came out.

| | `llms.txt` | `llms.txt` and `check` |
| --- | --- | --- |
| Tasks with an error, as scored | 1 of 10 | 1 of 10 |
| after looking at them | 0 of 10 | 0 of 10 |
| Pages with a menu that looks wrong, seen by eye | 2 | 1 |

- Both conditions for stopping are met: at most 1 task in 10 has an error, and the checker does not halve anything.
- The error with `llms.txt` alone was a false one: `check` did not see that a `<fieldset>` with a `<legend>` names the switch inside it.
  Fixed, with a test. The assistant with the checker had to work around it.
- The error with the checker is an on/off switch made of two radio buttons, which is another correct way.
- No page had an invented class, a wrong value or a WCAG violation that axe can see.
- The menus are the only real fault: `<nav class="dnr-nav">` around a `<ul>` shows bullets, the class belongs on the `<ul>`. That was not one
  of the three kinds of errors written down before, and neither `check` nor axe sees it, so the difference of 2 to 1 is chance. One sentence
  in `llms.txt` and a rule in `manifest.json` would help more than a server.

What this does not say: one model, one run of each task, new pages of one screen. A weaker model, a long page or an old version of the library
may give another result.

`check` stays as a command for our own pages. A reason to come back to the server: assistants that make mistakes `llms.txt` could not prevent.
