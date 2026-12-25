# ♟️ Classic 3D Chess

A 3D pass-and-play chess game built for the browser with TypeScript, Three.js, and `chess.js`. Designed mobile-first for passing a phone back and forth, while holding up as a classic wooden set on desktop.

Everything is generated in code: no external 3D models, image textures, or audio files.

🎮 **Live demo:** [Play on GitHub Pages](https://iiii-rc4-iiii.github.io/3DChess/)

---

## 🛠️ What I Built

- 🪵 **Procedural 3D pieces and board:** All six Staunton pieces are built in Three.js using `LatheGeometry` for turned bodies and `ExtrudeGeometry` with Bézier curves for the Knight. The board uses canvas-generated maple and walnut wood textures (with per-tile UV offsets so adjacent squares don't repeat), a mahogany frame, brass inlay, and 4-sided coordinates.
- ⚖️ **Full chess rules:** Powered by `chess.js` with legal-move validation, pins, check, checkmate, stalemate, threefold repetition, insufficient material, and the 50-move rule. Castling, en passant, and pawn promotion are all animated on the board.
- ✨ **Clear board feedback:** Tapping a piece lifts it slightly and marks legal moves (dots for standard moves, red rings for captures, double rings for castling), plus a pulsing red ring when a King is in check.
- 📱 **Responsive camera and controls:** Camera distance scales to the viewport aspect ratio so the full board fits cleanly on portrait phones and wide monitors. Turns auto-flip smoothly (toggleable), and a view button cycles between your side, top-down, and the opposite side.
- 🎛️ **Game controls and persistence:** Undo, captured pieces with material advantage, a move history drawer (bottom sheet on mobile, docked right on desktop), and automatic `localStorage` saving for PGN state and preferences.
- 🔊 **Synthesised audio:** Wooden knocks, capture double-knocks, check chimes, and a game-over triad built directly with the Web Audio API.

---

## 💡 What I Learnt

- 🧊 **Procedural 3D in Three.js:** You can build a clean 3D set without touching Blender or shipping heavy assets. Combining `LatheGeometry` profiles, extruded 2D shapes, shared geometry caching, and `CanvasTexture` wood grain kept the bundle small while still looking solid under soft shadows and warm lighting.
- 📐 **Viewport-driven camera math:** Hardcoded camera positions clip on narrow phones. Deriving camera distance from viewport aspect ratio and FOV solved framing across screen sizes. Interpolating turn flips in spherical coordinates (`THREE.Spherical`) with shortest-angle wrapping stops the board spinning the wrong way, and cancelling the tween on `OrbitControls` input keeps the camera responsive.
- 👆 **Separating taps from drags on touchscreens:** Piece selection and board orbiting share the same canvas. Adding a lightweight tap filter (cancelling on multi-touch, drags over 10px, or long presses) and raycasting 3D pieces before board tiles stopped misclicks on taller pieces like the King and Queen.
- 🧪 **Decoupling rules from rendering:** Wrapping `chess.js` in a standalone `ChessEngine` class with injectable storage let me unit-test pins, en passant's offset captured square, castling rook movement, promotion choices, and save/load directly in Node with Vitest (no browser or WebGL required).
- 🎵 **Web Audio synthesis:** Pairing a fast pitch-dropping triangle oscillator with a short bandpass-filtered noise burst produces a convincing wooden knock without any audio files.
- 🚀 **Framework-free UI and automated deploys:** Native `<dialog>` elements (with a small fallback for browsers without `closedby="any"`), `100dvh`, and safe-area insets kept the HUD simple. A GitHub Actions workflow runs tests and type-checking before deploying to GitHub Pages on every push to `main`.

---

## 🧰 Tech Stack

TypeScript | Three.js | `chess.js` | Web Audio API | Vite | Vitest | GitHub Actions & Pages

---

## 💻 Running Locally

```bash
npm install
npm run dev       # Start local dev server (accessible on your local network)
npm test          # Run Vitest unit tests
npm run build     # Type-check and build for production
npm run preview   # Preview the production build
```
