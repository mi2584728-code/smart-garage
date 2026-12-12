# City Garage - development list

Working list for this repository. Every item is numbered so a session can
stop and resume without losing its place. `[x]` means done and verified on
the live site at 1440 and 390; `[ ]` means still to do; `[!]` means it needs
something this machine cannot give (a real handset, a video, or the owner's
decision).


## Controls and input

[x] 1. A speed slider instead of the plus and minus buttons
[ ] 2. Arrow keys on the page move the camera, not only drag
[ ] 3. A joystick-style pan pad for touch devices
[ ] 4. Pinch to zoom on touch (already in mobile.js) documented on the page
[x] 5. A keyboard shortcut list shown inside the page, not only in the HUD
[ ] 6. An undo for the last camera move
[ ] 7. A double tap on the canvas to reset the camera to the overview
[ ] 8. A three-finger tap that toggles the rain
[ ] 9. A long press on a bay that parks the nearest car there
[ ] 10. A 'follow this car' button inside the follow banner
[ ] 11. A button that steps the simulation one frame while paused
[ ] 12. A slider for rain intensity
[ ] 13. A toggle that freezes only the cars, not the camera
[ ] 14. A 'send every parked car out' button
[ ] 15. A 'fill the garage' button that spawns cars to capacity
[ ] 16. A 'empty the garage' button for a clean demo
[x] 17. A shortcut that cycles through the eight presets automatically
[ ] 18. A shortcut that jumps to the car nearest the entry gate
[ ] 19. A pad that orbits the camera with one thumb, zoom with two
[ ] 20. A gesture that opens the matrix inspector with two fingers

## Camera and framing

[x] 21. Camera presets named in Arabic alongside their numbers
[x] 22. Saved named camera views stored on the device
[ ] 23. A fly-to animation between presets instead of a cut
[x] 24. A phone-specific opening framing (distance 40, steeper angle)
[ ] 25. A 16:9 letterbox mode for recording
[ ] 26. A portrait-safe framing that keeps the garage out from under the counters
[ ] 27. A camera that never clips through the upper deck
[ ] 28. A 'shot' URL parameter that freezes the camera for a screenshot
[ ] 29. A camera path that orbits the garage once, slowly, for a background loop
[ ] 30. A toggle that locks the camera height for teaching
[ ] 31. A 'look at the ramp' preset
[ ] 32. A 'look at the lift' preset
[ ] 33. A camera reset that also restores the field of view
[ ] 34. An orthographic view that stays centred on the deck
[ ] 35. A minimap click that moves the main camera to that spot

## Performance and robustness

[ ] 36. A first-load progress bar instead of a blank canvas
[x] 37. A clear message when the browser has no WebGL
[ ] 38. Deferred loading of the map, replay and views files
[ ] 39. A frame rate readout that can be switched on
[ ] 40. A quality switch that halves the shadow resolution
[ ] 41. A quality switch that turns the rain off on weak devices
[ ] 42. A quality switch that lowers the canvas resolution
[ ] 43. Measuring the draw call count and showing it in the debug layer
[ ] 44. A cap on the number of cars that keeps the frame rate stable
[ ] 45. Caching the texture canvases so a reload is faster
[ ] 46. A check that the page still runs when localStorage is blocked
[ ] 47. A check that the page still runs when the audio context is blocked
[ ] 48. Handling a lost WebGL context and offering a reload
[ ] 49. A guard against a zero-sized canvas on rotate
[ ] 50. A guard against a NaN camera after a rapid pinch

## Teaching and defence

[x] 51. A panel listing every graded requirement with a button that runs it
[ ] 52. A matrix inspector that can be opened from a button, not only key M
[ ] 53. An axes overlay that shows X, Y and Z at the origin
[ ] 54. A grid overlay on the ground to make translation readable
[ ] 55. A step-by-step demo that walks through every requirement in order
[ ] 56. A caption bar under the scene naming the current demo step
[ ] 57. A one-page command sheet that prints cleanly
[ ] 58. A 'defence mode' that hides the extras and shows only the graded work
[ ] 59. A counter of how many cars are inside, in the demo bar
[ ] 60. A readout of the projection and view matrices as text
[ ] 61. A readout of the car's heading and speed for the follow camera
[ ] 62. A button that shows the collision boxes
[ ] 63. A button that shows the bay occupancy grid as numbers
[ ] 64. A short explanation of why the square needs two triangles, on the page
[ ] 65. A link from the garage to the robot project and back (garage side done, robot side still to do)

## Sharing and presentation

[x] 66. A button that saves a PNG of the scene
[ ] 67. A link that opens a fixed camera angle for sharing
[ ] 68. A link that opens the page already in cinematic mode
[ ] 69. A link that opens the page with the rain off
[x] 70. Page title and share preview image for LinkedIn
[!] 71. A short caption under the title naming the course and the year
[x] 72. A footer credit with the source link
[ ] 73. A link to the API documentation
[ ] 74. A QR-free printable one-pager
[!] 75. A 404 page in the same visual language

## Sound and feel

[ ] 76. Optional sound, muted by default
[ ] 77. A soft engine hum tied to the simulation speed
[ ] 78. A barrier beep when a car enters
[ ] 79. A click when a bay fills
[ ] 80. A mute button that remembers the choice
[ ] 81. A volume that never starts above a whisper

## Data and stats

[ ] 82. Average time a car spends parked, shown live
[ ] 83. Queue length history as a sparkline
[ ] 84. A count of cars turned away when the garage is full
[ ] 85. Time of day shown against the simulation clock
[ ] 86. A reset for the counters
[ ] 87. An export of the counters as CSV
[ ] 88. A record of the longest wait at the gate

## Accessibility

[ ] 89. Buttons reachable by keyboard with a visible focus ring
[ ] 90. Colour contrast checked on the counters
[ ] 91. Reduced motion support: no intro sweep when the OS asks for less
[ ] 92. Labels on every icon-only button
[ ] 93. The canvas described in text for screen readers
[ ] 94. A skip link to the controls
[ ] 95. Text that does not go below 11px on a phone
[ ] 96. Tap targets of at least 44px on the phone
[ ] 97. A high contrast mode for the hall projector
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
