/* The place the game runs in. This is the only door between the game and any platform or AI product around it: no other
   file may name one. What is written here is the plain web page: no lobby, no hand-over, nothing to invite with, and the
   game is complete without them. A platform is connected from outside this folder: see connect/README.md. */
window.Host = {
  name: 'web',

  // A shared lobby for live teammates, or null when there is none. A room has:
  //   peers()        everyone in it: [{ peer: 'their id', mine: true for this very page, presence: { what they shared } }]
  //   presence(o)    share these fields of mine with the others; a field set to null is taken back. Returns a promise. Keep it under 4 KB.
  //   onPeers(fn)    call fn whenever somebody comes, goes or shares; returns a function that stops it
  //   join(name)     a promise of another room of the same kind; only the lobby needs it
  //   leave()        go out of it
  //   connected()    true while the line is open
  async room() { return null; },

  // Some platforms swap the page for a newer version while somebody is playing. keep gets a function that returns the race
  // under way; ready starts the game, and passes on what keep's function returned in the old page, if there was one.
  keep(snapshot) {},
  ready(start) { start(null); },

  // A button that asks friends to join. It stays hidden unless the platform can share the page.
  invite(button) {}
};
