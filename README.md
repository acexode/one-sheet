# One Sheet

A girl gets a letter she refuses to read. So she folds it.

An interactive story told with a single sheet of paper, built with Three.js. You make every fold.

```
npm install
npm run dev
```

Deploy: import the repo in Vercel. It detects Vite; no settings needed.

## Chapters

1. **The General** (done): she is seven, and angry
2. **The Whale** (done): twelve, and nobody answers. Open `/#whale` to start here
3. The Tree: twenty, letting go
4. The Robot: long gone; one missed call in orbit
5. The Tortoise: the cracks are how we know him
6. The letter, unfolded

## How it works

- `src/fold.js`: the folding engine. One continuous sheet, split along real crease lines. Each fold turns part of the already folded sheet, with curl.
- `src/materials.js`: paper, biro, ink and the GPU animation for the armies.
- `src/world.js`: the exercise-book desk, the paper mountains, the two armies.
- `src/chapter2.js`, `src/sea.js`: the whale, the sonar sea, the night sky.
- `src/main.js`: the hand, the camera and the story script.
- `src/audio.js`: every sound is synthesised. There are no audio files.
- `src/letter.js`: the letter. Spoiler.

`?test` exposes a manual clock for screenshots.
