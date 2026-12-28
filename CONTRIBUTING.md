# Contributing

Thank you for helping. Be kind and clear, and talk about the game, not the person.

## Report a problem or suggest something

Open an issue and pick the form that fits. For a problem, the device, the browser and the point in the race help the most.

## Send a change

1. Open an issue first if the change is larger than a small fix.
2. Read [AGENTS.md](AGENTS.md). It explains where things are and which rules to keep. It is written for people and for any AI model.
3. Make the change on a new branch. Keep it to one subject.
4. Run `npm test`. If the page, the controls or the picture changed, also run `npm run test:browser`.
5. Add a line under "Next" in [CHANGELOG.md](CHANGELOG.md), and update the documents if they no longer match.
6. Open a pull request and fill in the form.

By sending a change you confirm that it is your own work and agree to share it under the [MIT licence](LICENSE).

## What will not be accepted

- Names, logos, floor plans or other material that belongs to a race organiser, venue or equipment maker.
- Game code that names an AI product or platform, or calls the network, outside a `host.<name>.js` file. [AGENTS.md](AGENTS.md) explains why.
- Tracking, advertising, keys or passwords.
