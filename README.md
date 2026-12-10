# Smart Garage — a two-level parking simulation

Live demo: **https://mi2584728-code.github.io/smart-garage/**

![City Garage at night, seen from above](og-garage.jpg)

A car-park simulation written in **raw WebGL** (no three.js, no libraries) for a Computer Graphics course project.

- **Two decks**: a ground level and an upper deck joined by a **spiral ramp** and a **lift**.
- 60 marked bays, with cars arriving at the entry gate, waiting for the barrier, driving in, parking, reversing out and leaving through the exit barrier.
- Pedestrians walk the lanes; rain falls over the whole scene.
- Every transformation (the ramp, the lift, the cars' wheels, the barriers) is a hand-built matrix; the **M** overlay shows the real matrices being used.
- Camera presets (1-8), follow-cam, free camera, cinematic fly-through, orthographic plan view, and a live HUD with free/occupied spaces and barrier states.
- An **overhead map** in the corner: every bay coloured by state (free, reserved, taken) in the same colours as the light strips on the floor, the lift, the barriers, every car on the floor, and the car you are driving picked out in cyan.
- **You can drive too.** "Drive" puts you in a blue car at the kerb outside; the pad drives it, the chase camera follows. The autonomous traffic sees your car and queues behind it, and your car cannot pass through another car, the walls, the lamp masts, the lift shaft or a barrier that is down.

Controls: mouse drag to orbit, right drag to pan, wheel to zoom, **1-8** for camera presets, F to follow a car (F again picks the next one), G free camera, O auto-orbit, **V** cinematic fly-through, P perspective/orthographic, M matrix inspector, X send a car out, R rain, +/- simulation speed, Space pause, H hide the panels.

On a phone the controls collapse to a "Controls" toggle and a tap row along the bottom, and the layout reflows for portrait and landscape: in landscape the tap row wraps to two rows so every button is on screen without swiping, and in portrait the status card becomes a slim strip under the title bar - free, occupied and the occupancy bar - that unfolds the full counters when tapped, so the garage stays the biggest thing on the screen.

Every car in the simulation is checked against every other one, frame by frame: the build runs a 400-second test with 29 cars and reports zero overlapping bodies, and the self test (`index.html#test=180`) reports zero overlaps and zero stuck cars.

Open `index.html` in Chrome (or any WebGL-capable browser). No server or build step needed.
