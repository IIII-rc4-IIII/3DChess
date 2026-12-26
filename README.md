# ♟️ Classic 3D Chess

A 3D pass-and-play chess game built for the browser with TypeScript, Three.js, and `chess.js`. Designed mobile-first for passing a phone back and forth, while holding up as a classic wooden set on desktop.

Everything is generated in code: no external 3D models, image textures, or audio files.

🎮 **Live demo:** [Play on GitHub Pages](https://iiii-rc4-iiii.github.io/3DChess/)

![Classic 3D Chess](./docs/screenshot.png)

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

- ⚡ **One-shotting a full 3D app:** This project was built pretty much in one shot. Being clear upfront about what I actually wanted (mobile-first, pass-and-play, classic wooden look, full chess rules) was enough to go from an empty folder to a playable 3D game straight away.
- 🪵 **Generating 3D visuals and sound in code:** You don't need Blender, texture packs, or audio files to get a tactile result. Generating the piece shapes, wood grain, and wooden knock sounds directly in code kept the whole app lightweight and self-contained.
- 📱 **Making 3D feel natural on a phone:** Good mobile UX comes down to small details: scaling the camera so the whole board fits on a narrow screen, flipping the view smoothly between turns, and making sure a quick tap on a piece doesn't get confused with dragging the camera.
- 🧪 **Keeping rules separate from the 3D scene:** Separating the chess logic from the visuals made it easy to run automated tests for tricky moves (like pins, castling, en passant, and promotions) without having to manually play through them on the 3D board.
- 🚀 **Hands-off web publishing:** Hooking the repo up to GitHub Actions and GitHub Pages means every push runs the tests, builds the app, and updates the live site automatically.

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
