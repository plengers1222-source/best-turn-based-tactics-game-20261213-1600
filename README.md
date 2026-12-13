# best-turn-based-tactics-game-20261213-1600

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/plengers1222-source/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/plengers1222-source/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

## Overview

**EMBERBANNER** is an original turn-based tactics game set in a gritty fantasy realm. Lead your party through tactical grid-based skirmishes, master positioning and class abilities, and vanquish the encroaching darkness.

### Chapters
1. **The Ford** - Secure the river crossing against advancing vanguard forces.
2. **Pinefall Ambush** - Navigate dense woodlands and outmaneuver hidden traps and skirmishers.
3. **The Ashen Warden** - Breach the citadel and defeat the supreme commander in epic final combat.

### Heroes vs. Enemies
- **Heroes:**
  - *Ser Branna* - Valiant knight wielding heavy armor and reliable melee strikes.
  - *Pell* - Agile scout with high mobility and ranged bow attacks.
  - *Ysolde* - Arcane scholar capable of devastating area-of-effect mage splash damage.
  - *Tam* - Devoted cleric providing essential healing, buffs, and cleansing support.
- **Enemies:**
  - *Husk* - Shambling foot soldier.
  - *Stinger* - Fast, erratic skirmisher.
  - *Brute* - Heavily armored frontline tank.
  - *Hexer* - Cunning spellcaster unleashing dark curses.
  - *Ashen Warden* - Formidable chapter boss possessing immense power and resilience.

---

## How to Play

### Controls
- **Mouse:** Click units to select movement/attack targets, interact with UI buttons and menus.
- **Keyboard:** Hotkeys for ending turns (`Space`), canceling actions (`Esc`), and camera/menu navigation.

### Terrain Effects
| Terrain | Movement Cost | Defense Bonus | Special Effect |
| :--- | :---: | :---: | :--- |
| **Plain** | 1 | 0% | Standard ground |
| **Forest** | 2 | +20% | Provides cover against ranged attacks |
| **Hill** | 2 | +10% | Grants attack range bonus |
| **Water** | 3 | -10% | Slows movement, vulnerable to lightning |
| **Bridge** | 1 | 0% | Chokepoint crossing |
| **Fort** | 1 | +30% | Strong defensive stronghold |

### Classes & Abilities
- **Melee (Knight / Brute):** High single-target physical damage and damage mitigation.
- **Ranged (Scout):** Distance engagement with line-of-sight consideration.
- **Mage:** Area-of-effect elemental splash damage hitting multiple clustered targets.
- **Cleric:** Restores ally HP, heals wounded party members, and grants tactical buffs.

### Difficulty Settings
- **Story:** For players focused on narrative and relaxed tactical progression.
- **Normal:** Balanced challenge requiring thoughtful positioning and resource management.
- **Hard:** Unforgiving enemy AI, tighter turn limits, and lethal encounters.

### Win / Lose / Rating
- **Victory:** Complete objectives such as routing all enemy forces or surviving specific turns.
- **Defeat:** All heroes fall in battle or critical objective is destroyed.
- **Rating:** Final chapter score is graded with star ratings (1 to 3 stars) based on turns taken and heroes surviving.

---

## Running Locally

1. Install dependencies (if any) and start the local test server:
   ```bash
   node serve.ts
   ```
2. Open your web browser and navigate to:
   ```
   http://localhost:8080
   ```
   *(Alternatively, open `game/index.html` directly or via any static HTTP server).*

---

## Screenshots

- `1-play.png`
- `2-battle.png`
- `3-title.png`
- `4-victory.png`

---

## License

This project is licensed under the **MIT License**. See the [LICENSE](LICENSE) file for details.
