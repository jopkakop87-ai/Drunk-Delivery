<div align="center">

<img src="cover.png" alt="Drunk Delivery Simulator Banner" width="760" />

# 🍕 Drunk Delivery Simulator

**A chaotic 3D physics-based courier delivery game built with Three.js & Cannon-es.**  
*Keep your balance, dodge angry dogs and tumbleweeds, ride skateboards, and pass ticking bombs to your friends!*

[![Version](https://shields.io)](https://github.com)
[![Platform](https://shields.io)](https://github.com)
[![Engine](https://shields.io)](https://threejs.org)
[![Multiplayer](https://shields.io)](#-multiplayer--hot-potato-mode)
[![Auto-Update](https://shields.io)](#-installation--auto-updates)

[Download Latest Release (v1.2.0)](https://github.com) • [Report a Bug](https://github.com)

</div>

---

## 🎮 About the Game

You are the clumsiest courier in town, and your only job is to deliver fragile stacks of **pizzas, wedding cakes, and slippery watermelons** to the finish arch before time runs out. Every sharp turn, banana peel, trampoline, or gust of wind threatens to send your cargo flying across the street!

---

## ✨ Key Features (v1.2.0)

* **⚖️ Real-Time Stack Physics:** Every box, cake tier, and watermelon reacts independently to momentum, jumps, and collisions.
* **🌐 Multiplayer Lobby & Radmin VPN Support:** Browse active rooms, see host nicknames and player counts (`1/2`), or connect directly via **Server IP** over LAN / Radmin VPN.
* **💣 Co-op "Hot Potato" Mode:** A chaotic 15-second bomb-passing minigame! Shove your friend (`E`) or collide with them to transfer the ticking bomb before it blows up.
* **⚡ Game-Changing Power-Ups:**
  * **Energy Drink:** Boosts movement speed and dynamically speeds up the procedural synth soundtrack.
  * **Skateboard:** Hop on a board for a rapid speed burst across the road.
  * **Balance Magnet:** Stabilizes your cargo stack so you can take aggressive corners without dropping a single box.
* **🌦️ Dynamic Weather & Day/Night Cycle:** In **Endless Mode**, smoothly transition from sunny day to sunset, dark night (with a courier flashlight), and slippery rainstorms every 150 meters.
* **👕 Skins Garage & Running Trails:** Unlock **Ninja, Golden VIP, and Cyborg** outfits alongside **Dust, Fire, and Rainbow** running trails by beating distance records and clearing levels.
* **🎵 Procedural Web Audio Soundtrack:** Built-in dynamic synth music and sound effects with zero external audio files required.

---

## 🗺️ Levels & Cargo

| # | Level | Cargo Type | Main Hazards & Mechanics |
| :- | :--- | :--- | :--- |
| **1** | **Sunny Street** | 🍕 Pizza Boxes | Classic neighborhood run, banana peels, pedestrians |
| **2** | **Narrow Bridge** | 🍕 Pizza Boxes | Tight path over water, bounce trampolines |
| **3** | **Night City** | 🎂 Wedding Cake | Low visibility, open manholes, heavy multi-tier cake |
| **4** | **Ice Rink** | 🍕 Pizza Boxes | Ultra-slippery frozen road, patrolling angry dogs |
| **5** | **Busy Highway** | 🎂 Wedding Cake | High-speed traffic, narrow gaps, strict timer |
| **6** | **Skyscraper Roof** | 🍕 Pizza Boxes | Strong crosswinds pushing your stack off balance |
| **7** | **Wild West** | 🍉 Watermelons | Desert canyon road, cacti, rolling tumbleweeds |
| **∞** | **Endless Mode** | 🎲 Random Cargo | Infinite procedural road + dynamic weather & day/night |

---

## 🕹️ Controls

| Key / Input | Action |
| :--- | :--- |
| **`W` `A` `S` `D`** | Move & steer courier |
| **`Space`** | Jump over obstacles |
| **`Mouse`** | Rotate camera |
| **`E`** | Dash / Shove friend (pass the bomb in Hot Potato!) |

---

## 🚀 Installation & Auto-Updates

1. Go to the [**Releases**](https://github.com) page and download **`DrunkDelivery_Final.exe`**.
2. Double-click the `.exe` to launch the game — no installation required.
3. **Built-in Auto-Updater:** Whenever a new patch is pushed to GitHub, the launcher automatically downloads and applies it in the background on startup!

---

## 🛠️ Running from Source (For Developers)

```bash
# 1. Clone the repository
git clone https://github.com
cd Drunk-Delivery

# 2. Install frontend dependencies & build
npm install
npm run build

# 3. Run the desktop wrapper & WebSocket server
pip install pywebview websockets
python desktop.py
```

---

<div align="center">
Made with ❤️ by <a href="https://github.com">jopkakop87-ai</a>
</div>
