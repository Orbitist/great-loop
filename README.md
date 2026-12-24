# Great Loop

A 3D sailing game for phones. Plain JavaScript and Three.js (vendored in `vendor/`), no build step.

Run it: `python3 -m http.server 8941` in this folder, then open http://localhost:8941

- **Controls** (from the original Godot prototype): one thumb. Sideways is the tiller, up and down is the sail's rope, which stays where you leave it. No sailing within about 38° of the wind. Arrow keys and space work on a computer.
- **Drop**: good trim charges it. Released, it waits for the next bar, builds for one bar, then plays for eight.
- `js/music.js` songs and synths, `js/waves.js` the sea (same maths on CPU and GPU, clocked by the beat), `js/palettes.js` skies, `js/scenery.js` sky, water and flat shading, `js/boat.js` boat and sailing physics, `js/world.js` islands, wildlife and rivals, `js/challenges.js` the six challenges and their star targets, `js/main.js` loop, input, menus.
- `test/drive.js` runs the game with an autopilot (`drive.challenge(0, 0.3)`; the second number is how sloppy its trim is). `test/music.html` renders each song offline and measures it. `test/make-phone.sh` builds a page that reports frame rate to the server log.
