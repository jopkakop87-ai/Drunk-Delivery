# 🍕 Drunk Delivery Simulator

A hilarious 3D physics-based delivery game built with **Three.js**, **Cannon-es**, and **Python (pywebview)**. Balance unstable orders, dodge chaotic obstacles, and race against a friend in local or tunneled co-op!

## 🎮 Features
* **Physics-Based Balancing & Unstable Cargo.** Deliver not only stacks of pizza boxes, but also a three-tier wedding cake and a tray of takeaway coffee cups.
* **6 Unique Levels:**
  1. **Daytime Street** — Classic obstacle course with bananas, barrels, and pigeons.
  2. **Narrow Bridge** — Tight pathway with no guardrails.
  3. **Night City** — Dark streets lit by glowing streetlamps and faster hazards.
  4. **Ice Rink** — Slippery surface with high inertia and sliding obstacles.
  5. **Busy Highway** — 4-lane road with speeding traffic.
  6. **Skyscraper Roof** — High-altitude sprint with strong crosswinds.
* **Endless Mode (`∞`).** Procedurally generated track with increasing difficulty and local high-score tracking.
* **2-Player Co-op.** Room-based multiplayer with a built-in WebSocket server and a shoulder-shove mechanic to knock your friend off balance.
* **Settings & Localization.** Instant switching between **English** and **Russian**, plus persistent volume and mouse sensitivity controls.

## 🕹️ Controls
* **`W A S D`** — Move
* **`Space`** — Jump
* **`Mouse`** — Rotate camera
* **`E`** — Shoulder dash / Shove friend in multiplayer
* **`R`** — Quick restart level

## 🚀 Getting Started

### Windows Executable (Recommended)
1. Go to the [**Releases**](../../releases) section and download `DrunkDelivery_Final.exe`.
2. Double-click the executable to launch the game (includes a built-in multiplayer server).

### Run from Source
```bash
# Install frontend dependencies and start dev server
npm install
npm run dev

# Build and run the desktop wrapper
pip install pywebview websockets pillow
npm run build
python desktop.py
```
