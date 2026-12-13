# City Garage - development list

Working list for this repository. Every item is numbered so a session can
stop and resume without losing its place. `[x]` means done and verified on
the live site at 1440 and 390; `[ ]` means still to do; `[!]` means it needs
something this machine cannot give (a real handset, a video, or the owner's
decision).


## Controls and input

[x] 1. A speed slider instead of the plus and minus buttons
[x] 2. Arrow keys on the page move the camera, not only drag
[x] 3. A joystick-style pan pad for touch devices
[ ] 4. Pinch to zoom on touch (already in mobile.js) documented on the page
[x] 5. A keyboard shortcut list shown inside the page, not only in the HUD
[x] 6. An undo for the last camera move
[x] 7. A double tap on the canvas to reset the camera to the overview
[x] 8. A three-finger tap that toggles the rain
[ ] 9. A long press on a bay that parks the nearest car there
[x] 10. A 'follow this car' button inside the follow banner
[x] 11. A button that steps the simulation one frame while paused
[x] 12. A slider for rain intensity
[x] 13. A toggle that freezes only the cars, not the camera
[x] 14. A 'send every parked car out' button
[x] 15. A 'fill the garage' button that spawns cars to capacity
[x] 16. A 'empty the garage' button for a clean demo
[x] 17. A shortcut that cycles through the eight presets automatically
[x] 18. A shortcut that jumps to the car nearest the entry gate
[x] 19. A pad that orbits the camera with one thumb, zoom with two
[ ] 20. A gesture that opens the matrix inspector with two fingers

## Camera and framing

[x] 21. Camera presets named in Arabic alongside their numbers
[x] 22. Saved named camera views stored on the device
[x] 23. A fly-to animation between presets instead of a cut
[x] 24. A phone-specific opening framing (distance 40, steeper angle)
[x] 25. A 16:9 letterbox mode for recording
[ ] 26. A portrait-safe framing that keeps the garage out from under the counters
[ ] 27. A camera that never clips through the upper deck
[ ] 28. A 'shot' URL parameter that freezes the camera for a screenshot
[x] 29. A camera path that orbits the garage once, slowly, for a background loop
[x] 30. A toggle that locks the camera height for teaching
[x] 31. A 'look at the ramp' preset
[x] 32. A 'look at the lift' preset
[x] 33. A camera reset that also restores the field of view
[x] 34. An orthographic view that stays centred on the deck
[ ] 35. A minimap click that moves the main camera to that spot

## Performance and robustness

[ ] 36. A first-load progress bar instead of a blank canvas
[x] 37. A clear message when the browser has no WebGL
[x] 38. Deferred loading of the map, replay and views files
[x] 39. A frame rate readout that can be switched on
[ ] 40. A quality switch that halves the shadow resolution
[x] 41. A quality switch that turns the rain off on weak devices
[ ] 42. A quality switch that lowers the canvas resolution
[ ] 43. Measuring the draw call count and showing it in the debug layer
[ ] 44. A cap on the number of cars that keeps the frame rate stable
[ ] 45. Caching the texture canvases so a reload is faster
[ ] 46. A check that the page still runs when localStorage is blocked
[ ] 47. A check that the page still runs when the audio context is blocked
[x] 48. Handling a lost WebGL context and offering a reload
[ ] 49. A guard against a zero-sized canvas on rotate
[x] 50. A guard against a NaN camera after a rapid pinch

## Teaching and defence

[x] 51. A panel listing every graded requirement with a button that runs it
[x] 52. A matrix inspector that can be opened from a button, not only key M
[ ] 53. An axes overlay that shows X, Y and Z at the origin
[ ] 54. A grid overlay on the ground to make translation readable
[ ] 55. A step-by-step demo that walks through every requirement in order
[x] 56. A caption bar under the scene naming the current demo step
[x] 57. A one-page command sheet that prints cleanly
[x] 58. A 'defence mode' that hides the extras and shows only the graded work
[x] 59. A counter of how many cars are inside, in the demo bar
[x] 60. A readout of the projection and view matrices as text
[x] 61. A readout of the car's heading and speed for the follow camera
[ ] 62. A button that shows the collision boxes
[x] 63. A button that shows the bay occupancy grid as numbers
[x] 64. A short explanation of why the square needs two triangles, on the page
[ ] 65. A link from the garage to the robot project and back (garage side done, robot side still to do)

## Sharing and presentation

[x] 66. A button that saves a PNG of the scene
[x] 67. A link that opens a fixed camera angle for sharing
[x] 68. A link that opens the page already in cinematic mode
[x] 69. A link that opens the page with the rain off
[x] 70. Page title and share preview image for LinkedIn
[!] 71. A short caption under the title naming the course and the year
[x] 72. A footer credit with the source link
[ ] 73. A link to the API documentation
[x] 74. A QR-free printable one-pager
[!] 75. A 404 page in the same visual language

## Sound and feel

[x] 76. Optional sound, muted by default
[x] 77. A soft engine hum tied to the simulation speed
[x] 78. A barrier beep when a car enters
[x] 79. A click when a bay fills
[x] 80. A mute button that remembers the choice
[x] 81. A volume that never starts above a whisper

## Data and stats

[x] 82. Average time a car spends parked, shown live
[ ] 83. Queue length history as a sparkline
[x] 84. A count of cars turned away when the garage is full
[x] 85. Time of day shown against the simulation clock
[ ] 86. A reset for the counters
[ ] 87. An export of the counters as CSV
[x] 88. A record of the longest wait at the gate

## Accessibility

[x] 89. Buttons reachable by keyboard with a visible focus ring
[x] 90. Colour contrast checked on the counters
[ ] 91. Reduced motion support: no intro sweep when the OS asks for less
[x] 92. Labels on every icon-only button
[x] 93. The canvas described in text for screen readers
[x] 94. A skip link to the controls
[x] 95. Text that does not go below 11px on a phone
[x] 96. Tap targets of at least 44px on the phone
[x] 97. A high contrast mode for the hall projector
[ ] 98. The page readable at 200% zoom

Total so far: 98 items.

## Added this round

[x] 99. A numbers panel with the occupancy chart for the last three minutes
[x] 100. A free and occupied split for each deck, with a bar for each
[x] 101. A bay finder: type a bay number and the camera flies to it
[x] 102. A nearest free bay button that measures from where the camera looks
[x] 103. A share link that carries the camera position in the URL
[x] 104. The peak occupancy since the page loaded
[x] 105. The panel opens on wide screens and stays behind a button on phones

## Cars and the simulation

[x] 106. A car that hesitates at the gate instead of driving straight through
[x] 107. A horn when two cars meet at the ramp
[ ] 108. A patrol drone that follows a fixed route with a lamp
[x] 109. Cars that queue in a real line instead of overlapping
[x] 110. A car that gives up and leaves when the garage is full
[x] 111. A statistics line for the average time a car spends inside
[x] 112. A 'rush hour' mode that triples the arrival rate for a minute
[x] 113. A 'quiet night' mode with two cars an hour
[x] 114. A weather switch that makes cars drive slower in the rain
[x] 115. Wet tyres that leave a short track on the floor
[x] 116. A car that parks badly on purpose, as a joke, in one bay
[x] 117. A tow truck that clears a bay
[ ] 118. A pedestrian who walks to a car and drives away
[x] 119. A lift that carries a car between decks, animated
[x] 120. A ramp that shows the height as the car climbs
[x] 121. A barrier that lifts only after the car stops
[x] 122. A ticket printed at the entry, drawn as a small sprite
[ ] 123. A clock on the wall that follows the simulation time
[x] 124. Day and night in the garage, not only outside
[x] 125. Lamps that switch on one by one at dusk
[x] 126. A flickering lamp as a small detail
[x] 127. A puddle that ripples when a car passes
[x] 128. A speed bump that makes a car pitch slightly
[x] 129. A car that reverses into a bay instead of driving in nose first
[x] 130. A bay that stays reserved with a cone
[x] 131. A 'reserved' state shown in a different colour
[x] 132. A disabled bay near the lift, marked on the floor
[x] 133. An electric car that charges in one bay with a cable
[x] 134. A car wash that a car can enter, as an extra building
[x] 135. A second exit that opens when the queue is long
[x] 136. A queue length shown above the gate
[x] 137. A per-row fill level in the map panel
[x] 138. A car type mix that can be changed from the page
[x] 139. A big car that needs two bays and cannot fit
[x] 140. A motorcycle bay row for the corner spaces


## Rendering, light and weather

[x] 141. A sun position that follows the time of day
[x] 142. Shadows that soften as the sun goes down
[ ] 143. A wet floor that reflects the neon signs
[ ] 144. Rain that splashes on the deck floor
[x] 145. A fog distance slider
[x] 146. Bloom strength that can be changed from the page
[x] 147. A 'no bloom' switch for slow machines
[x] 148. A wireframe view of the whole garage
[x] 149. A normals view that colours each face by its direction
[x] 150. A depth view, useful in a graphics class
[x] 151. A grid overlay that shows the bay spacing
[x] 152. The frustum drawn as lines for the current camera
[ ] 153. A light helper that shows where each lamp points
[ ] 154. A texture switch that shows the raw bay texture
[ ] 155. A mipmap toggle, to show what it changes
[x] 156. An antialiasing note in the HUD when it is off
[x] 157. A sky that turns from blue to orange to black over a minute
[x] 158. Stars at night, drawn as points
[x] 159. A moon that moves
[x] 160. Headlights that light the floor in front of each car
[x] 161. Brake lights that come on when a car slows
[x] 162. Indicators that blink before a turn
[x] 163. A reflection of the car colours on the wet floor
[x] 164. A camera shake when a car passes close
[x] 165. A cheap ambient occlusion pass in the bay corners
[x] 166. A colour grading switch (warm, cold, neutral)
[x] 167. A vignette that can be turned off
[x] 168. A screenshot mode that hides every overlay
[x] 169. A resolution scale slider for slow machines
[x] 170. A frame-time graph in a corner
[x] 171. A draw-call counter, as a teaching number
[x] 172. A triangle counter, likewise
[x] 173. A shader source viewer for the object shader
[ ] 174. A matrix inspector that follows the selected car
[ ] 175. A second light colour preset for the lamps


## HUD, numbers and data

[x] 176. A line for the average occupancy over the session
[x] 177. A line for the busiest hour so far
[ ] 178. A 'free on this deck' number in the deck view
[x] 179. A bay list that can be sorted by how long it has been occupied
[x] 180. A table of the cars inside, with the bay each one took
[x] 181. An export of the session numbers as CSV
[x] 182. An export of the occupancy chart as PNG
[x] 183. A small log of the last ten events (entered, parked, left)
[ ] 184. A filter on that log by car type
[ ] 185. A pause that freezes the numbers as well as the scene
[ ] 186. A reset of the counters without reloading the page
[x] 187. A note that says how long the page has been open
[x] 188. A warning row when the garage is over ninety percent full
[x] 189. A row that counts the cars waiting outside
[x] 190. A per-gate count of cars through the entry and the exit
[x] 191. A 'time to find a bay' average
[x] 192. A comparison of the two decks on one bar
[x] 193. A tiny map that shows occupied bays as dots
[x] 194. A click on that map that flies the camera to that bay
[x] 195. A heat map of where cars park most
[ ] 196. A daily figure shown as if it were a real garage
[x] 197. A 'demo day' preset that sets a busy garage and a good camera
[ ] 198. A URL that carries the deck and the filter, for sharing a state
[x] 199. A quiet mode that hides the numbers for a clean screenshot
[x] 200. A legend under the chart explaining the line


## Phone and touch

[ ] 201. A landscape layout that keeps the strip to one row
[x] 202. A safe-area inset under the strip on iPhones
[ ] 203. A haptic tick when a bay is found
[ ] 204. A swipe on the strip to reach the second page of buttons
[ ] 205. A 'more' button that opens the rest in a sheet
[ ] 206. A one-hand layout that moves the main three buttons to the right
[ ] 207. A double tap on a bay that follows the car in it
[x] 208. A pinch guard so the page does not zoom while orbiting
[x] 209. A drag that does not select text on the page
[x] 210. A tap target audit on every button under 40 pixels
[ ] 211. A tablet layout between the phone and the desktop widths
[ ] 212. A reduced strip on very small screens, five buttons only
[x] 213. A first-run hint that shows the strip once and then hides
[ ] 214. A check that the numbers panel scrolls inside itself on a small phone
[!] 215. A real handset test of the strip and the panel, which needs his phone


## Accessibility

[ ] 216. Labels on every icon-only button
[ ] 217. A focus ring that is visible on the dark theme
[ ] 218. Tab order that follows the panel order
[x] 219. A 'reduce motion' switch that stops the tour and the orbit
[x] 220. A caption strip that names the current camera view for screen readers
[ ] 221. Keyboard access to the bay finder without a mouse
[x] 222. A text alternative for the occupancy chart
[x] 223. Colour-blind safe colours for free and occupied
[x] 224. A larger font option for the HUD
[x] 225. A skip link that jumps to the canvas


## Performance

[x] 226. A device-pixel-ratio cap on phones
[ ] 227. A lower shadow map on small screens
[x] 228. A stop to the render loop when the tab is hidden
[ ] 229. A check that buffers are freed when the page unloads
[x] 230. A cap on the number of cars so the frame rate holds
[ ] 231. A 'low quality' switch that turns off bloom and rain
[ ] 232. A first-paint panel that reports real progress
[ ] 233. A console with no warnings, checked file by file
[ ] 234. A memory note in the README about the textures
[!] 235. A real frame-rate reading on a mid-range phone

## Code, structure and tests

[ ] 236. Split script.js into the files it already implies (geometry, shaders, cars, camera, HUD)
[ ] 237. A single config object for every tunable number instead of scattered constants
[ ] 238. A comment at the top of each file saying what it owns
[x] 239. A guard so each extras file can be removed without breaking the page
[ ] 240. A tiny test page that runs the maths helpers and prints pass or fail
[x] 241. A test for the bay id parser
[x] 242. A test for the camera fly, checking the end position
[x] 243. A test that the numbers panel reads the same counts as the HUD
[ ] 244. A lint pass with no unused variables
[x] 245. A strict mode check on every file
[ ] 246. A note in the README about the load order of the scripts
[x] 247. A version stamp in the page, so a cached copy is obvious
[x] 248. A cache-busting query on the script tags
[ ] 249. A single place that knows the bay list, used by the map and the finder
[ ] 250. A check that no file reads a global that another file might not define
[ ] 251. A debug page that draws every bay with its id on the floor
[x] 252. A debug overlay that shows the camera numbers live
[ ] 253. A seed control so the simulation can be reproduced exactly
[ ] 254. A record and replay of a session as a list of events
[ ] 255. A small harness that plays a recorded session back at ten times speed


## The repository and the docs

[x] 256. A README section for each file and what it owns
[ ] 257. A screenshot in the README taken from the live site
[ ] 258. A GIF of the tour in the README
[x] 259. A short changelog per round
[x] 260. A note on how the garage is laid out, with the row diagram
[x] 261. A section on the shaders and what each one does
[x] 262. A section on the maths: the view matrix, the projection, the ramp arc
[x] 263. A section on the collision and the bay choice
[x] 264. A section on the HUD numbers and where they come from
[x] 265. A section on the mobile layout and why the strip exists
[x] 266. A note about the draw order and the transparency
[x] 267. A note about the texture sizes and why they were chosen
[x] 268. A CONTRIBUTING note, even for a solo project, saying how to run it
[x] 269. A licence line
[x] 270. A link from the repo to the live demo at the top
[x] 271. A link from the live demo to the repo, which the credit block already has
[x] 272. A page that lists every keyboard shortcut, linked from the README
[x] 273. A page that explains the numbers panel for a visitor
[x] 274. An issue template for ideas, matching this file
[x] 275. A note on the browser versions tested
[!] 276. A note naming the course, the year and the supervisor, which needs his words


## Teaching and the course story

[ ] 277. A guided mode that walks through one concept at a time
[ ] 278. A step that shows a single triangle before the whole scene
[ ] 279. A step that shows the square as two triangles
[ ] 280. A step that shows translation only, with the matrix on screen
[ ] 281. A step that shows rotation only
[ ] 282. A step that shows scaling only
[ ] 283. A step that composes all three and shows the order matters
[ ] 284. A step that shows the view matrix moving the world, not the camera
[ ] 285. A step that shows the projection changing the field of view
[ ] 286. A step that shows orthographic next to perspective
[ ] 287. A step that shows a texture being sampled
[ ] 288. A step that shows the light calculation on one face
[ ] 289. A step that shows the shadow map as a texture
[ ] 290. A step that shows the bloom pass as three images
[ ] 291. A caption under each step, one sentence long
[ ] 292. A 'next' and 'back' pair that never leaves the scene broken
[ ] 293. A resume point, so a demo can stop and pick up later
[ ] 294. A presenter view with the notes for each step
[ ] 295. A timer that shows how long the demo has been running
[ ] 296. A checklist of what to show in the five-minute demo
[ ] 297. A print sheet of the demo steps
[!] 298. The demo script in his own words, which he has to approve
[!] 299. A recording of the demo for the portfolio entry
[!] 300. A decision on whether the teaching mode ships on the public page or a second page


## Sharing, portfolio and the video

[ ] 301. A short video of the tour, sixty seconds at most
[ ] 302. A poster frame for that video, taken from the scene
[ ] 303. A GIF of the cars parking, for the README
[ ] 304. An Open Graph image that shows the numbers panel too
[ ] 305. A share link that carries the deck and the bay
[ ] 306. A copy-link button in the panel that says what it copied
[ ] 307. A QR code image for the demo link, for the hall
[ ] 308. A one-page PDF about the project, generated from the README
[ ] 309. A cross-link to Lumi on the garage page, which the credit block has
[ ] 310. A cross-link from Lumi back to the garage
[ ] 311. A short caption under the canvas naming the author and the course
[!] 312. The public description of the project in his voice
[!] 313. His approval of the copy before it goes anywhere public

## Small details and polish

[ ] 314. Bay numbers painted on the floor in the right font
[ ] 315. Arrow markings that point the right way at every turn
[ ] 316. A no-entry sign at the exit lane
[ ] 317. A speed limit sign of five, as a joke
[ ] 318. A 'full' sign that lights up at the gate
[ ] 319. A clock that reads the simulation time
[ ] 320. A poster on the wall for a made-up brand
[ ] 321. A fire extinguisher box in the corner
[ ] 322. A drain grate in the floor with a slight shine
[ ] 323. Tyre marks on the ramp
[ ] 324. A cone that gets knocked over once and stays down
[ ] 325. A trolley parked in a corner
[ ] 326. A lift door that opens and closes
[ ] 327. A lift button panel that lights up
[ ] 328. A camera dome in the ceiling corner that turns
[ ] 329. A speaker on a mast with a slight glow
[ ] 330. A 'level 1' and 'level 2' sign on the columns
[ ] 331. Handrails on the ramp wall
[ ] 332. A painted line that guides cars to the ramp
[ ] 333. A bin near the lift
[ ] 334. A pipe run along the ceiling
[ ] 335. A vent that breathes a little steam
[ ] 336. A puddle that dries over a minute
[ ] 337. A light that flickers when the rain starts
[ ] 338. A first-drop ripple on the floor when the rain starts
[ ] 339. A distant city glow above the walls
[ ] 340. A bird that crosses the sky once in a while
[ ] 341. A cat that sits on a wall, as an easter egg
[ ] 342. A subtle grain on the camera, off by default
[ ] 343. A slight barrel distortion, off by default
[ ] 344. Dust motes in the lamp beams
[ ] 345. A sound of rain that can be muted
[ ] 346. A barrier beep, muted by default
[ ] 347. A tyre squeal when a car turns fast
[ ] 348. An idle engine hum that fades with the camera distance
[ ] 349. A mute button that remembers the choice
[ ] 350. A caption for each sound in the README
[ ] 351. A consistent corner radius on every panel
[ ] 352. A consistent shadow on every panel
[ ] 353. A single spacing scale for every panel
[ ] 354. A single colour palette documented in the CSS
[ ] 355. A check that no two panels overlap at any width from 320 to 1920
[ ] 356. Every string in one place, ready for translation
[ ] 357. An English and an Arabic switch for the whole HUD
[ ] 358. A check that the Arabic reads right to left in the panels
[ ] 359. A font stack that renders Arabic numerals the same on Windows and Android
[ ] 360. A print stylesheet that prints the numbers panel alone


## Things to measure and check

[ ] 361. The frame rate at 1920 wide on this machine
[ ] 362. The frame rate at 1440 wide
[ ] 363. The frame rate at 390 wide
[ ] 364. The time from request to first paint on the live site
[ ] 365. The total download size of the page
[ ] 366. The number of draw calls in a normal frame
[ ] 367. The number of triangles in the scene
[ ] 368. The memory the textures take
[ ] 369. The time the page takes to reach the first interactive frame
[ ] 370. Whether the intro can be skipped, and how quickly
[ ] 371. Whether the strip fits on a 320 wide screen
[ ] 372. Whether the panel fits under 600 pixels of height
[ ] 373. Whether every button can be reached with the keyboard
[ ] 374. Whether the page works with the mouse wheel only
[ ] 375. Whether the page works with touch only
[ ] 376. Whether the camera can be lost outside the walls
[ ] 377. Whether a car can get stuck at the ramp
[ ] 378. Whether a car can park on an occupied bay
[ ] 379. Whether the counters ever disagree with the bay list
[ ] 380. Whether the page survives a tab left open for an hour
[ ] 381. Whether the page survives a resize while the tour runs
[ ] 382. Whether the page survives a reload mid-tour
[ ] 383. Whether the saved views survive a private window
[ ] 384. Whether the share link works when the hash is edited by hand
[ ] 385. Whether the numbers panel updates while the tab is in the background
[ ] 386. Whether the page works with the reduced-motion setting on
[ ] 387. Whether the page works with a screen reader announcing the panels
[ ] 388. Whether every Arabic string renders without a missing glyph
[ ] 389. Whether the page loads from a plain file path with no server
[ ] 390. Whether the console stays clean for a full minute
[ ] 391. Whether the WebGL context is ever lost, and what the page does then
[ ] 392. Whether a second tab of the same page slows the first
[ ] 393. Whether the garage still runs when one extras file is missing
[ ] 394. Whether the tour stops when the visitor touches anything
[ ] 395. Whether the undo ever steps into a state that breaks the camera


## Ideas that need him, a device or a video

[!] 396. A real phone test of the strip, the panel and the double tap
[!] 397. A real phone test in landscape
[!] 398. A check on a 1366x768 projector, the size of the hall screen
[!] 399. A check in Firefox, which draws this scene differently
[!] 400. A check in Safari on an iPhone, which has its own WebGL limits
[!] 401. A check on a laptop with no dedicated graphics card
[!] 402. A sixty-second screen recording for the portfolio
[!] 403. A decision on whether the video lives in the repository or elsewhere
[!] 404. The course name, the year and the supervisor's name for the credit block
[!] 405. His approval of the public description of the project
[!] 406. A decision on whether to show the teaching mode on the public page
[!] 407. A decision on whether the garage should carry the Lumi link in the HUD or only in the credit
[!] 408. A decision on the Arabic or English first language for the interface
[!] 409. A decision on whether to keep the sound on by default or off
[!] 410. A decision on the licence for the code
[!] 411. A decision on whether the repository stays public
[!] 412. A decision on whether to publish the numbers panel as a separate demo
[!] 413. A decision on how much of the course material may be shown publicly
[!] 414. His own sentence about what he learned, for the README
[!] 415. A photograph of the project being presented, if one exists


## Long shots

[ ] 416. A second garage layout generated from a small description
[ ] 417. A day cycle that runs the whole simulation faster
[ ] 418. A traffic light at the ramp mouth
[ ] 419. A car that follows a path drawn by the visitor
[ ] 420. A 'park it yourself' mini game
[ ] 421. A drone camera that flies a fixed cinematic route
[ ] 422. A recorded camera path that can be played back
[ ] 423. A comparison of two camera paths side by side
[ ] 424. A tiny physics bounce when a car hits the barrier
[ ] 425. A tyre skid sound tied to the physics
[ ] 426. A weather system with three states and a transition
[ ] 427. A night mode with only the headlights visible
[ ] 428. A 'time lapse' export of a busy hour
[ ] 429. A second scene: the street outside the garage
[ ] 430. A walkthrough in first person from the entry gate
[ ] 431. A bay reservation board that staff could use
[ ] 432. A live feed panel that shows the same numbers over a network
[ ] 433. A web worker that runs the simulation apart from the drawing
[ ] 434. A version of the scene in WebGPU, as a comparison
[ ] 435. A side-by-side of the raw WebGL scene and a library version, for the report
[ ] 436. A poster image made from a high-resolution render
[ ] 437. A 3D printed model of the garage from the same layout data
[ ] 438. A test that renders the scene headless and compares pixels
[ ] 439. A small CLI that prints the layout from the constants
[ ] 440. A page that draws the bay layout as an SVG plan
[ ] 441. An API that reports the live numbers for a second screen
[ ] 442. A second screen view for the hall projector, numbers only
[ ] 443. A QR code on the projector that opens the demo
[ ] 444. A short 'how it was built' page with three diagrams
[ ] 445. A diagram of the ramp arc with the formula on it
[ ] 446. A diagram of the shadow map pass
[ ] 447. A diagram of the bloom pass
[ ] 448. A list of every shader with one line each
[ ] 449. A glossary of the graphics terms used on the page
[ ] 450. A page that answers the ten questions a marker usually asks

## Added in later rounds

[x] 451. Chips that filter the event log by what happened
[x] 452. A clear button for the event log
[x] 453. An empty state that says so instead of showing nothing
[x] 454. The panel is one screen too tall at 900 pixels; move the two export buttons into the header row
[ ] 455. Show the last event on one line when the panel is collapsed


## More ideas, to reach five hundred

[ ] 456. A compare-two-runs panel: park the same car twice and compare the times
[ ] 457. A per-bay history strip showing the last five cars that used that bay
[ ] 458. A walk-through-the-code mode that highlights the shader line being explained
[x] 459. A colour picker for the car paint that updates the material live
[ ] 460. A hard mode where the two lanes share one ramp
[ ] 461. A traffic light cycle at the entry with a countdown ring
[ ] 462. Two breakdowns at once, so the tow truck has a queue
[ ] 463. A slow-motion camera that follows the car up the ramp
[ ] 464. A night shift where only one lamp is on and cars creep
[ ] 465. An occupancy heat map over the last hour
[ ] 466. A bay that floods when it rains and cannot be used
[ ] 467. A valet mode: cars take the first free bay instead of a random one
[ ] 468. A measure tool: click two points and read the distance in metres
[x] 469. A ruler overlay that draws the bay width on the floor
[ ] 470. A log of the last ten simulation events in a list
[ ] 471. A shortcut that copies the current camera state as JSON
[ ] 472. A box that restores the camera from JSON
[ ] 473. A compare-FOV split screen with two field-of-view values side by side
[ ] 474. A shadows-only view that hides everything but the planar shadows
[ ] 475. A key-light-only view for a lighting lesson
[ ] 476. A texture-at-1:1 view that zooms the floor texture to one bay
[x] 477. A draw-call budget bar that turns red above four hundred calls
[x] 478. A triangle budget bar the same way
[x] 479. A long-frame marker that flashes when a frame takes over fifty milliseconds
[ ] 480. A warm-up button that runs sixty frames and reports the average
[ ] 481. A button that forces the context loss on purpose, to test the overlay
[ ] 482. A reset-everything button that clears the saved settings
[ ] 483. A safe-mode URL flag that turns off the heavy extras
[ ] 484. A print-the-HUD button that prints only the counters
[x] 485. A button that copies the counters as text for a report
[ ] 486. A paste-a-seed box to reproduce a run exactly
[ ] 487. A compare-seeds button that runs two seeds for thirty seconds each
[ ] 488. A car colour legend panel
[ ] 489. A why-did-this-car-stop tooltip: click a car and read the blocking reason
[x] 490. A lane occupancy strip for the two lanes
[ ] 491. A ramp speed readout for the car climbing
[ ] 492. A deck weight joke counter that adds up the car weights
[ ] 493. A car list panel with each car's state and time inside
[ ] 494. A jump-to-car input by number
[x] 495. A freeze-this-car button for a screenshot
[ ] 496. A ghost trail for the followed car
[ ] 497. A replay of the last thirty seconds of the followed car only
[ ] 498. A reduced-data mode that thins the rain and the cars
[ ] 499. A keyboard-only pass that walks every control with Tab
[x] 500. A handover note inside the page that says what is still unfinished
