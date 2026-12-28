// Shared by the tests: where the game is, and a browser. Test another copy of the game with G=/path/to/copy.
const path = require('path');
exports.GAME = process.env.G || path.join(__dirname, '..', 'site', 'play');
Object.defineProperty(exports, 'chromium', { get() {
  for (const n of [process.env.PLAYWRIGHT, 'playwright', '/opt/node-tools/node_modules/playwright']) { try { return require(n).chromium; } catch {} }
  throw Error('The browser tests need Playwright: npm install --no-save playwright && npx playwright install chromium');
} });
