# Great Loop

A 3D sailing game for phones. Plain JavaScript and Three.js (vendored in `vendor/`), no build step.

Run it: `python3 -m http.server 8941` in this folder, then open http://localhost:8941

- **Controls** (from the original Godot prototype): one thumb. Sideways is the tiller, up and down is the sail's rope, which stays where you leave it. No sailing within about 38° of the wind. Arrow keys and space work on a computer.
- **Trim gauge**: the mast, boom and rails glow red in good trim and blue when slow, so the slider can fade away when the rope is still.
- **Float planes**: moored around the sea. Same thumb: sideways turns, up climbs, let go to level out. Tap Land (or L) to glide down, then swap back to the boat on the spot. The air near the water holds the plane up, so it cannot crash.
- **Nine places** on a looping 3 by 3 chart, each with its own islands, animals, skies and songs. `js/realms.js` is the list to edit; challenges borrow their scenery from it.
- **Under the giants**: with 6 stars, about 20 seconds in Giants' Dance brings nightfall and an old submarine. Below, eels are shocking the giants' ankles. Same thumb as the plane, plus Pulse, which does double damage on the heavy beat. Each giant is held by three eels; `tags()` gives the HUD a square for each one with its hits left, and `teach()` says one thing at a time and waits until it is done. With the thumb off, the submarine turns to face the nearest eel. Free three giants, beat the old one, and they waltz from then on. It is one file, `js/deep.js`, with its own scene, shader and low-resolution dithered drawing; the green is Amazon Green Metallic, listed for the 2001 Ford Escort.
- **Skip to the night** on the title screen is for previews only. Remove the lines between the `preview` comments in `index.html` before a public release.
- **Drop**: good trim charges it. Released, it waits for the next bar, builds for one bar, then plays for eight.
- `js/music.js` songs and synths, `js/waves.js` the sea (same maths on CPU and GPU, clocked by the beat), `js/palettes.js` skies, `js/scenery.js` sky, water and flat shading, `js/boat.js` boat and sailing physics, `js/plane.js` the float plane, `js/islands.js` island recipes, `js/creatures.js` animals, `js/world.js` everything placed on the sea, `js/challenges.js` and `js/flights.js` the twelve challenges and their star targets, `js/main.js` loop, input, menus.
- `test/drive.js` runs the game with an autopilot (`drive.challenge(0, 0.3)`; the second number is how sloppy its trim is). `drive.sheet` renders a contact sheet of views. `test/music.html` renders each song offline and measures it, and `soloPart` measures one instrument. `test/make-phone.sh` builds a page that reports frame rate to the server log; add `?tour` to visit every place `?board` to start in a plane, `?deep` to watch the submarine chapter play itself, or `?deep=hands` to play it. `drive.chapter()` plays the chapter quickly and shows stills.
