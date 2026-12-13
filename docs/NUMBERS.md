# The numbers on the page, and where they come from

Every figure is computed from the simulation on the frame it is drawn. Nothing is typed in, and nothing is estimated.

## On the HUD (top right)

| figure | where it comes from |
| --- | --- |
| Free / Occupied | `bays` filtered by `state`: a bay with a car has `state = 2` |
| Cars inside | cars whose `x` is past the entry gate and before the east wall |
| Entered / Exited | counters incremented when a car crosses each gate |
| Waiting at the gate | cars in state `queue` or `arrive` |
| Entry / Exit barrier | the gate's own `open` value, which the barrier animation drives |
| Total spaces / Upper deck free | the length of `bays`, and the same count restricted to rows on the upper deck |

## In the numbers panel (bottom left)

| figure | where it comes from |
| --- | --- |
| The occupancy chart | one sample a second of the occupied count, kept for three minutes |
| Peak | the highest sample since the page loaded |
| Per deck | the same count split by whether the row is on the upper deck |
| Bay finder | the bay list itself; typing `B7` flies the camera to that bay |
| Session log | every entry, park, exit and warning, with filter chips |
| Time to find a bay | the seconds between a car entering and a bay becoming occupied |
| Uptime | the page's own clock |
| Average parked time, cars turned away, longest gate wait | tracked per car id while the page runs |
| The clock | the simulation clock, starting at 08:00 |
| Draw calls and triangles | counted by wrapping `gl.drawArrays` and `gl.drawElements` |

## In the control sheet

| figure | where it comes from |
| --- | --- |
| Frame rate | the real `requestAnimationFrame` rate, measured over two seconds |
| Frame time graph | the last 58 frame durations |
| Bay grid | every bay with its number and state |
| Row fill bars | occupied over total, per row |
| Heat map on the dot map | how many times each bay has been taken since the page loaded |

If a number looks wrong, the number is wrong: it is read, not written.
