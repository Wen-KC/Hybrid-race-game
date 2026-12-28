# Security

Only the newest version gets fixes.

## Report a weakness

Please do not describe it in a public issue. If the Security tab of this repository shows "Report a vulnerability", use that. If it does not, open an issue that only says you have found a problem, without details, and the owner will arrange a private way to talk.

Useful to include: the version, the browser and device, and the steps that show the problem.

## What matters most here

- Text or numbers from another player that end up on the page or change your race. `site/play/live.js` and `src/worker.js` check everything that arrives.
- Anything that makes the game send data out, or load code from somewhere else.
- A key or password in this repository. There should never be one: every player can read these files.
