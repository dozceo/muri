# Your own 3D model

Muri comes without a character. Add any 3D model of your own and it lives in the room. It is small, and you choose its size in Settings. It floats about the room, comes along to where you work, and stays at the edge of what you see.

| It carries | When |
| --- | --- |
| a letter | something waits in the inbox |
| a book | it is at the shelves |
| a marker | it is at the whiteboard |
| a laptop, a phone, a camera or a clipboard | you are in Build, Sell, Create or Ops. The clipboard shows today's first thing |
| headphones | music is on |

It sleeps while a timer runs, throws paper when the day's three are done, and says one useful thing when you tap it. The light over its head is yellow when there is a letter and green when the day is done.

Turn it off, or keep it in one place, in Settings → Look.

## Add it

**A model.** Settings → Look → *Add a 3D model* takes a `.glb` file. If it has movements, names such as `Idle`, `Look`, `Wave`, `Jump`, `Celebrate` and `Sleep` are found by themselves. One without movements hops and sways as a whole. The file stays on your computer. *Take it out* removes it again.

**A module.** For a character with code of its own, put a file next to `index.html` and name it in `room/config.js`:

```js
export default { /* ... */ pet: 'my-pet.js' };
```

```js
// my-pet.js
export default async function (THREE) {
  const root = new THREE.Group(); // one unit tall, standing on y = 0, looking along +z
  return {
    root,
    top: 1,                                     // where the speech bubble and the light go
    head: { o: root, y: 0.9, r: 0.25, ears: 0.2 }, // for headphones: the crown, half the width, how low the ears are
    do(name) {},                                // wave, jump, glad, look
    talk(text) {},                              // it says this; move the mouth if there is one
    tint(colour) {},                            // null: its own colour
    step(dt, o) {},                             // o: sleepy, speed, look, cam, camera, hold, beat, light
  };
}
```


## Its own rooms

Tap your model and you are with it: a bath, a kitchen, a place to hang out, a garden and a bed, side by side. Swipe between them.

- Tap it, or stroke it with the pointer held down.
- Feed it, soap and shower it, catch falling stars with it, dance, dress it up, take its picture.
- Press the microphone and talk. When you stop, it says your words back in the voice you chose. What it hears is played once and thrown away; it is not saved and it does not leave your computer.

Any `.glb` works. A module of your own can do more if its object also has these, all optional:

| | |
|---|---|
| `moods`, `mood(name)` | names of feelings, and showing one |
| `acts`, `do(name)` | names of movements, and doing one |
| `mouth(v)` | opens the mouth, 0 to 1; `null` lets go |
| `fit` | where a hat, glasses and a scarf go: `{ o, k, crown, eye, neck, lift(h) }` |
