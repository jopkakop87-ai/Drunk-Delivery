<div align="center">

<img src="cover.png" alt="Drunk Delivery Simulator Banner" width="760" />

# 🍕 Drunk Delivery Simulator

**A chaotic 3D physics-based courier delivery game built with Three.js & Cannon-es.**  
*Keep your balance, outrun a Cyber Boss, carry fragile aquariums and fireworks, unlock 3D hats, and link up with friends!*

[![Version](https://shields.io)](https://github.com)
[![Platform](https://shields.io)](https://github.com)
[![Engine](https://shields.io)](https://threejs.org)
[![Multiplayer](https://shields.io)](#-key-features-v200)
[![Auto-Update](https://shields.io)](#-installation--auto-updates)

[Download Latest Release (v2.0.0)](https://github.com) • [Report a Bug](https://github.com)

</div>

---

## 🎮 About the Game

You are the clumsiest courier in town, and your only job is to deliver fragile stacks of **pizzas, wedding cakes, slippery watermelons, goldfish aquariums, and fireworks** to the finish arch before time runs out. Every sharp turn, banana peel, trampoline, or rival robot threatens to send your cargo flying!

---

## ✨ Key Features (v2.0.0)

* **⚖️ Real-Time Stack Physics & PBR Visuals:** Procedural asphalt textures, enhanced lighting, and an expressive courier with a thermal backpack, blinking eyes, and dynamic body-lean physics.
* **🗺️ Level Select & Star Ratings:** Jump straight into any of the **8 handcrafted levels** and earn up to **3 stars** per run based on surviving cargo.
* **🤖 Cyber Boss Rival Race:** Race head-to-head against an AI Cyber Courier down neon streets while dodging energy traps.
* **🌐 Multiplayer Lobby, Rope Tether & Hot Potato:** Browse active rooms or connect via **Radmin VPN / LAN**, link up with your friend using an elastic **3D Co-op Rope**, pass a ticking 15-second bomb in **Hot Potato**, and flash quick emotes (`1`–`4`).
* **🪙 Tip Coins, Upgrades Shop & 3D Hats:** Collect gold tip coins along the road to buy permanent perks (**Magnetic Tray**, **Spring Boots**, **Super Thermos**) and equip **3D Hats** (Chef Hat, Cowboy Hat, Spinning Propeller Cap, and Golden Crown) over any skin.
* **⚡ Game-Changing Power-Ups:** Grab the **Energy Drink**, ride the **Skateboard** for a speed burst, or activate the **Balance Magnet** to stabilize your stack on sharp turns.
* **🌦️ Dynamic Weather, Skins & Running Trails:** Experience day, sunset, night (with a flashlight), and rainstorms in **Endless Mode**, plus unlockable outfits (**Ninja, Golden VIP, Cyborg**) and running trails (**Dust, Fire, Rainbow**).
* **⚙️ Modern Tabbed Settings & Procedural Audio:** Clean settings menu with **Audio**, **Graphics & Camera**, and **Controls & Language** tabs, backed by a dynamic Web Audio synth soundtrack.

---

## 🗺️ Levels & Cargo

| # | Level | Cargo Type | Main Hazards & Mechanics |
| :- | :--- | :--- | :--- |
| **1** | **Sunny Street** | 🍕 Pizza Boxes | Classic neighborhood run, banana peels, pedestrians |
| **2** | **Narrow Bridge** | 🍕 Pizza Boxes | Tight path over water, bounce trampolines |
| **3** | **Night City** | 🎂 Wedding Cake | Low visibility, open manholes, heavy multi-tier cake |
| **4** | **Ice Rink** | 🐠 Goldfish Aquarium | Ultra-slippery frozen road, angry dogs, sloshing glass tank |
| **5** | **Busy Highway** | 🎂 Wedding Cake | High-speed traffic, narrow gaps, strict timer |
| **6** | **Skyscraper Roof** | 🍕 Pizza Boxes | Strong crosswinds pushing your stack off balance |
| **7** | **Wild West** | 🍉 Watermelons | Desert canyon road, cacti, rolling tumbleweeds |
| **8** | **Cyber City** | 🧨 Firework Boxes | Neon road, energy traps, rival **Cyber Boss** race |
| **∞** | **Endless Mode** | 🎲 Random Cargo | Infinite procedural road + dynamic weather & day/night |

---

## 🕹️ Controls

| Key / Input | Action |
| :--- | :--- |
| **`W` `A` `S` `D`** | Move & steer courier |
| **`Space`** | Jump over obstacles |
| **`Mouse`** | Rotate camera |
| **`E`** | Dash / Shove friend (pass the bomb in Hot Potato) |
| **`1` `2` `3` `4`** | Flash quick co-op emotes in Multiplayer |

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
