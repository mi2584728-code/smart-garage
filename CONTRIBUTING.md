# Working on Smart Garage

It is a solo project, but it should be easy to pick up.

## Run it

```bash
git clone https://github.com/mi2584728-code/smart-garage
cd smart-garage
python3 -m http.server 8000     # then open http://localhost:8000
```

There is no build step and no dependency. Opening `index.html` directly works in most browsers; a local server avoids the file:// restrictions some of them apply.

## Where to put things

- The renderer and the simulation live in `script.js`. If you are changing how the garage looks or how a car drives, that is the file.
- Anything that is an extra - a panel, a control, a teaching tool - goes in `views.js`, in its own block, wrapped in its own function, and checks what it needs before it runs. Removing the file must leave a working page.
- Keep the phone layout in mind: every panel you add competes with the scene for the screen. If it can live behind the control sheet, put it there.

## Before you call it done

- Open the page at 1440 wide and at 390 wide.
- Check the browser console is clean.
- If you added a control, add it to `docs/SHORTCUTS.md`.
- If you added a number, say where it comes from in `docs/NUMBERS.md`.
- If it is an idea from `IDEAS.md`, tick it there.
