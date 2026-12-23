# Contributing

Thank you for looking at this. Muri is meant to be a room, so the rules are about keeping it one.

## The rules

1. **Everything is a thing.** A feature is an object in the room that you touch, not a panel that opens over it. If a feature needs words, use one small bar at the bottom.
2. **No numbers in red circles.** Show "more" the way a room does: a higher pile, a lit lamp.
3. **It has to do its job.** An object that only looks nice goes on the shelf, not on the bench.
4. **Costs nothing at rest.** Draw a frame only when something moves. If you add a light, turn it off when it isn't used.
5. **Works in the blueprint room.** Look at your object with `?lines` in the address before you send it.
6. **Private stays private.** Nothing leaves the computer unless the person set it up.

## Running it

```
npm install
npm start
```

Reload the room from the tray menu after a change in `room/`. Restart the app after a change in a `.cjs` file or `desk-helper.ps1`. For the room alone, `npx serve room` and a browser are enough.

## Sending a change

- One change per pull request, with a picture of what it looks like by day, by night, and as a blueprint.
- Say what you tested it on: Windows version, graphics card, one screen or two.
- Plain JavaScript, no build step, no new dependency unless there's no other way.
- Only add textures, fonts and models you made, or whose licence allows it. Say which.

## Reporting a problem

Run `CHECK-UP.bat` and attach `report.json`. Look at the pictures it took before you share any: they can show your windows and file names.
