/**
 * EMBERBANNER - Turn-Based Tactical Strategy Game
 * Built for 1280x800 Canvas with WebAudio Synth & Procedural Graphics
 */

// ============================================================================
// 1. CONSTANTS & CONFIGURATION
// ============================================================================
const SCREEN_W = 1280;
const SCREEN_H = 800;
const TILE_SIZE = 84;
const COLS = 11;
const ROWS = 8;
const BOARD_X = 28;
const BOARD_Y = 88;
const PANEL_X = 974;
const PANEL_Y = 88;
const PANEL_W = 278;
const PANEL_H = 672;

// Terrain definitions
const TERRAIN = {
  '.': { name: 'Plain', cost: 1, def: 0, evade: 0, color: '#314832', desc: 'Open ground. Easy to cross.' },
  'F': { name: 'Forest', cost: 2, def: 2, evade: 15, color: '#213824', desc: 'Dense trees. +2 DEF, -15% enemy hit.' },
  'H': { name: 'Hill', cost: 2, def: 0, evade: 5, color: '#4d4536', desc: 'High ground. +1 ATK & +1 max range for ranged.' },
  '~': { name: 'Water', cost: 99, def: 0, evade: 0, color: '#18344e', desc: 'Deep water. Impassable.' },
  '=': { name: 'Bridge', cost: 1, def: 0, evade: 0, color: '#5b4636', desc: 'Stone bridge over water.' },
  '+': { name: 'Fort', cost: 1, def: 3, evade: 10, color: '#4a4d52', desc: 'Watchtower ruin. +3 DEF, heals 4 HP at phase start.' }
};

// Class definitions for units
const CLASS_DEF = {
  Knight: { hp: 30, atk: 9, def: 5, mov: 4, rngMin: 1, rngMax: 1, desc: 'Heavy melee tank.' },
  Archer: { hp: 20, atk: 8, def: 2, mov: 5, rngMin: 2, rngMax: 3, desc: 'Ranged sniper.' },
  Mage:   { hp: 18, atk: 11, def: 1, mov: 4, rngMin: 1, rngMax: 2, desc: 'Area magic striker (50% splash).' },
  Cleric: { hp: 22, atk: 5, def: 3, mov: 5, rngMin: 1, rngMax: 2, desc: 'Support healer (+12 HP).' },
  Husk:   { hp: 18, atk: 7, def: 2, mov: 4, rngMin: 1, rngMax: 1, desc: 'Corrupted foot soldier.' },
  Stinger:{ hp: 14, atk: 8, def: 1, mov: 6, rngMin: 1, rngMax: 1, desc: 'Swift skirmisher (+15% crit).' },
  Brute:  { hp: 34, atk: 10, def: 4, mov: 3, rngMin: 1, rngMax: 1, desc: 'Heavy armored beast.' },
  Hexer:  { hp: 16, atk: 9, def: 1, mov: 4, rngMin: 1, rngMax: 2, desc: 'Dark sorcerer.' },
  Warden: { hp: 55, atk: 12, def: 6, mov: 3, rngMin: 1, rngMax: 2, desc: 'Ashen Warden Boss.' }
};

// ============================================================================
// 2. DETERMINISTIC RNG & STATE
// ============================================================================
class SeededRNG {
  constructor(seed = 1) {
    this.seed = seed;
  }
  next() {
    let t = this.seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  range(min, max) {
    return min + Math.floor(this.next() * (max - min + 1));
  }
}

let rng = new SeededRNG(1);

// Game state variables
let gameState = 'title'; // title, chapterIntro, playerPhase, enemyPhase, victory, defeat
let difficulty = 'Normal'; // Story, Normal, Hard
let currentChapter = 1;
let turnCount = 1;
let unitsLostTotal = 0;
let units = [];
let selectedUnit = null;
let cursor = { c: 2, r: 2 };
let reachableTiles = [];
let attackableTiles = [];
let battleLog = [];
let floatingTexts = [];
let particles = [];
let screenShakeTimer = 0;
let screenShakeIntensity = 0;
let muted = false;
let shotMode = null;
let animTimer = 0;

// ============================================================================
// 3. AUDIO SYNTH (WebAudio)
// ============================================================================
let audioCtx = null;
let ambientOsc1 = null;
let ambientOsc2 = null;
let ambientGain = null;

function initAudio() {
  if (audioCtx) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    startAmbientPad();
  } catch (e) {
    console.warn('WebAudio not supported', e);
  }
}

function playSound(type) {
  if (muted || !audioCtx) return;
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  if (type === 'select') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.start(now);
    osc.stop(now + 0.08);
  } else if (type === 'move') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(150, now + 0.05);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.start(now);
    osc.stop(now + 0.05);
  } else if (type === 'hit') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.15);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.start(now);
    osc.stop(now + 0.15);
  } else if (type === 'bow') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.exponentialRampToValueAtTime(200, now + 0.12);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.start(now);
    osc.stop(now + 0.12);
  } else if (type === 'magic') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(900, now + 0.25);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.start(now);
    osc.stop(now + 0.25);
  } else if (type === 'heal') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.setValueAtTime(659.25, now + 0.1);
    osc.frequency.setValueAtTime(783.99, now + 0.2);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.start(now);
    osc.stop(now + 0.4);
  } else if (type === 'death') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(100, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.4);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.start(now);
    osc.stop(now + 0.4);
  } else if (type === 'victory') {
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, idx) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.connect(g);
      g.connect(audioCtx.destination);
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, now + idx * 0.15);
      g.gain.setValueAtTime(0.2, now + idx * 0.15);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.15 + 0.3);
      o.start(now + idx * 0.15);
      o.stop(now + idx * 0.15 + 0.3);
    });
  } else if (type === 'defeat') {
    const notes = [220, 196, 164.81, 130.81];
    notes.forEach((freq, idx) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.connect(g);
      g.connect(audioCtx.destination);
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq, now + idx * 0.2);
      g.gain.setValueAtTime(0.2, now + idx * 0.2);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.2 + 0.4);
      o.start(now + idx * 0.2);
      o.stop(now + idx * 0.2 + 0.4);
    });
  }
}

function startAmbientPad() {
  if (!audioCtx) return;
  try {
    ambientOsc1 = audioCtx.createOscillator();
    ambientOsc2 = audioCtx.createOscillator();
    ambientGain = audioCtx.createGain();
    
    ambientOsc1.type = 'sine';
    ambientOsc2.type = 'triangle';
    ambientOsc1.frequency.setValueAtTime(110, audioCtx.currentTime); // A2
    ambientOsc2.frequency.setValueAtTime(164.81, audioCtx.currentTime); // E3
    
    ambientGain.gain.setValueAtTime(muted ? 0 : 0.03, audioCtx.currentTime);
    
    ambientOsc1.connect(ambientGain);
    ambientOsc2.connect(ambientGain);
    ambientGain.connect(audioCtx.destination);
    
    ambientOsc1.start();
    ambientOsc2.start();
  } catch (e) {
    console.warn('Ambient audio init failed', e);
  }
}

function updateAmbientMute() {
  if (ambientGain && audioCtx) {
    ambientGain.gain.setValueAtTime(muted ? 0 : 0.03, audioCtx.currentTime);
  }
}

// ============================================================================
// 4. MAPS & CHAPTER DATA
// ============================================================================
const MAPS = {
  1: ["F...F~..F..","..H..~....F","....F~.H...",".F...=...+.","....H~....F","F....~..H..","..F..=.....",".H...~.F..."],
  2: ["FF..F...FF.","F..H..F..F.","..FF...~~..",".F....F~~.H","....FF...F.","H..F...FF..",".F...H...F.","FF..F....FF"],
  3: ["F....+++.F.","..H..+...+F","....F+...++",".F.......+.","....H....+.","F....+...+.","..F..+++.F.",".H....F...."]
};

const CHAPTER_INFO = {
  1: {
    name: "Chapter 1: The Ford",
    subtitle: "Secure the river crossing against scout patrols.",
    playerSpawns: [{c: 2, r: 3}, {c: 2, r: 4}, {c: 1, r: 2}, {c: 1, r: 5}],
    enemies: [
      { type: 'Husk', c: 8, r: 1 },
      { type: 'Husk', c: 9, r: 6 },
      { type: 'Stinger', c: 7, r: 3 },
      { type: 'Hexer', c: 10, r: 4 },
      { type: 'Husk', c: 7, r: 5 }
    ]
  },
  2: {
    name: "Chapter 2: Pinefall Ambush",
    subtitle: "Navigate the dense forest swarmed by agile foes.",
    playerSpawns: [{c: 2, r: 3}, {c: 2, r: 4}, {c: 0, r: 4}, {c: 0, r: 6}],
    enemies: [
      { type: 'Stinger', c: 9, r: 1 },
      { type: 'Stinger', c: 9, r: 6 },
      { type: 'Brute', c: 7, r: 4 },
      { type: 'Brute', c: 8, r: 5 },
      { type: 'Hexer', c: 10, r: 2 },
      { type: 'Husk', c: 10, r: 5 }
    ]
  },
  3: {
    name: "Chapter 3: The Ashen Warden",
    subtitle: "Breach the fortified stronghold and defeat the Warden.",
    playerSpawns: [{c: 2, r: 3}, {c: 2, r: 4}, {c: 1, r: 2}, {c: 1, r: 5}],
    enemies: [
      { type: 'Warden', c: 8, r: 3 },
      { type: 'Brute', c: 7, r: 2 },
      { type: 'Brute', c: 7, r: 5 },
      { type: 'Hexer', c: 8, r: 1 },
      { type: 'Hexer', c: 8, r: 5 },
      { type: 'Stinger', c: 6, r: 3 },
      { type: 'Stinger', c: 6, r: 4 }
    ]
  }
};

function initChapter(chNum) {
  currentChapter = chNum;
  turnCount = 1;
  units = [];
  selectedUnit = null;
  reachableTiles = [];
  attackableTiles = [];
  
  // Scaling factors based on difficulty
  let statMul = 1.0;
  if (difficulty === 'Story') statMul = 0.8;
  if (difficulty === 'Hard') statMul = 1.2;

  // Create player units
  const pData = [
    { name: 'Ser Branna', class: 'Knight', c: CHAPTER_INFO[chNum].playerSpawns[0].c, r: CHAPTER_INFO[chNum].playerSpawns[0].r, isPlayer: true },
    { name: 'Pell', class: 'Archer', c: CHAPTER_INFO[chNum].playerSpawns[1].c, r: CHAPTER_INFO[chNum].playerSpawns[1].r, isPlayer: true },
    { name: 'Ysolde', class: 'Mage', c: CHAPTER_INFO[chNum].playerSpawns[2].c, r: CHAPTER_INFO[chNum].playerSpawns[2].r, isPlayer: true },
    { name: 'Tam', class: 'Cleric', c: CHAPTER_INFO[chNum].playerSpawns[3].c, r: CHAPTER_INFO[chNum].playerSpawns[3].r, isPlayer: true }
  ];

  pData.forEach((pd, idx) => {
    const base = CLASS_DEF[pd.class];
    units.push({
      id: 'p_' + idx,
      name: pd.name,
      class: pd.class,
      isPlayer: true,
      c: pd.c,
      r: pd.r,
      hp: base.hp,
      maxHp: base.hp,
      atk: base.atk,
      def: base.def,
      mov: base.mov,
      rngMin: base.rngMin,
      rngMax: base.rngMax,
      acted: false
    });
  });

  // Create enemies
  CHAPTER_INFO[chNum].enemies.forEach((ed, idx) => {
    const base = CLASS_DEF[ed.type];
    const hp = Math.round(base.hp * statMul);
    const atk = Math.round(base.atk * statMul);
    units.push({
      id: 'e_' + idx,
      name: ed.type + ' ' + (idx + 1),
      class: ed.type,
      isPlayer: false,
      c: ed.c,
      r: ed.r,
      hp: hp,
      maxHp: hp,
      atk: atk,
      def: base.def,
      mov: base.mov,
      rngMin: base.rngMin,
      rngMax: base.rngMax,
      acted: false
    });
  });

  logMessage(`${CHAPTER_INFO[chNum].name} started.`);
}

function healPartyBetweenChapters() {
  units.filter(u => u.isPlayer).forEach(u => {
    const healAmount = Math.round(u.maxHp * 0.5);
    u.hp = Math.min(u.maxHp, u.hp + healAmount);
    u.acted = false;
  });
  logMessage("Party healed 50% HP between chapters.");
}

// ============================================================================
// 5. GAME LOGIC & PATHFINDING (BFS)
// ============================================================================
function getTerrain(c, r) {
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return '~';
  const rowStr = MAPS[currentChapter][r];
  return rowStr ? (rowStr[c] || '.') : '.';
}

function getUnitAt(c, r) {
  return units.find(u => u.hp > 0 && u.c === c && u.r === r);
}

function findReachableTiles(unit) {
  let visited = {};
  let queue = [{ c: unit.c, r: unit.r, cost: 0 }];
  let key = `${unit.c},${unit.r}`;
  visited[key] = 0;
  let reachable = [];

  while (queue.length > 0) {
    let curr = queue.shift();
    
    // Check neighbors
    const neighbors = [
      { c: curr.c + 1, r: curr.r },
      { c: curr.c - 1, r: curr.r },
      { c: curr.c, r: curr.r + 1 },
      { c: curr.c, r: curr.r - 1 }
    ];

    for (let nb of neighbors) {
      if (nb.c < 0 || nb.c >= COLS || nb.r < 0 || nb.r >= ROWS) continue;
      const tChar = getTerrain(nb.c, nb.r);
      const tDef = TERRAIN[tChar];
      if (!tDef || tDef.cost >= 90) continue; // impassable

      let newCost = curr.cost + tDef.cost;
      if (newCost > unit.mov) continue;

      let occupant = getUnitAt(nb.c, nb.r);
      // Can pass through allies, but cannot stop on occupied tile unless it's own starting tile
      let isOccupiedByEnemy = occupant && occupant.isPlayer !== unit.isPlayer;
      let isOccupiedByAlly = occupant && occupant.isPlayer === unit.isPlayer && (nb.c !== unit.c || nb.r !== unit.r);

      if (isOccupiedByEnemy) continue; // cannot pass or stop on enemy

      let nbKey = `${nb.c},${nb.r}`;
      if (visited[nbKey] === undefined || newCost < visited[nbKey]) {
        visited[nbKey] = newCost;
        queue.push({ c: nb.c, r: nb.r, cost: newCost });
        
        // Can only stop on unoccupied tiles (or own starting tile)
        if (!occupant || (nb.c === unit.c && nb.r === unit.r)) {
          if (!reachable.some(pt => pt.c === nb.c && pt.r === nb.r)) {
            reachable.push({ c: nb.c, r: nb.r });
          }
        }
      }
    }
  }
  return reachable;
}

function findAttackableTiles(fromC, fromR, unit) {
  let attackable = [];
  let minR = unit.rngMin;
  let maxR = unit.rngMax;
  
  // Hill bonus for ranged units
  const tChar = getTerrain(fromC, fromR);
  if (tChar === 'H' && maxR > 1) {
    maxR += 1;
  }

  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      let dist = Math.abs(c - fromC) + Math.abs(r - fromR);
      if (dist >= minR && dist <= maxR) {
        let target = getUnitAt(c, r);
        if (target && target.isPlayer !== unit.isPlayer) {
          attackable.push({ c, r, target });
        } else if (unit.class === 'Cleric' && target && target.isPlayer && target.hp < target.maxHp && dist >= minR && dist <= maxR) {
          // Cleric can heal wounded allies
          attackable.push({ c, r, target, isHeal: true });
        }
      }
    }
  }
  return attackable;
}

function calculateCombat(attacker, defender) {
  const atkTerrain = getTerrain(attacker.c, attacker.r);
  const defTerrain = getTerrain(defender.c, defender.r);
  
  let atkBonus = (atkTerrain === 'H' && attacker.rngMax > 1) ? 1 : 0;
  let defBonus = TERRAIN[defTerrain].def || 0;
  let defEvade = TERRAIN[defTerrain].evade || 0;
  if (defTerrain === 'F') defEvade += 15;

  let hitChance = Math.max(55, Math.min(98, 90 - defEvade));
  let dmg = Math.max(1, (attacker.atk + atkBonus) - (defender.def + defBonus));
  
  let critChance = 10;
  if (attacker.class === 'Stinger') critChance += 15;

  return { hitChance, dmg, critChance, defBonus, defEvade };
}

function executeAttack(attacker, defender, isSplash = false) {
  const combat = calculateCombat(attacker, defender);
  const roll = rng.next() * 100;
  const isHit = roll < combat.hitChance;

  if (!isHit) {
    addFloatingText(defender.c, defender.r, "MISS", "#a0aec0");
    logMessage(`${attacker.name}'s attack missed ${defender.name}!`);
    return { damageDealt: 0, isCrit: false };
  }

  const critRoll = rng.next() * 100;
  const isCrit = critRoll < combat.critChance;
  let finalDmg = isCrit ? Math.round(combat.dmg * 1.8) : combat.dmg;
  if (isSplash) {
    finalDmg = Math.max(1, Math.ceil(finalDmg / 2));
  }

  defender.hp = Math.max(0, defender.hp - finalDmg);
  addFloatingText(defender.c, defender.r, isCrit ? `CRIT! -${finalDmg}` : `-${finalDmg}`, isCrit ? '#f6e05e' : '#fc8181');
  playSound(attacker.class === 'Archer' ? 'bow' : (attacker.class === 'Mage' ? 'magic' : 'hit'));
  
  if (isCrit || defender.hp === 0) {
    triggerScreenShake(0.3, 10);
  }

  logMessage(`${attacker.name} deals ${finalDmg} dmg to ${defender.name}${isCrit ? ' (CRIT!)' : ''}${isSplash ? ' (Splash)' : ''}.`);

  // Particle burst
  for (let i = 0; i < 8; i++) {
    particles.push({
      x: (defender.c + 0.5) * TILE_SIZE + BOARD_X,
      y: (defender.r + 0.5) * TILE_SIZE + BOARD_Y,
      vx: (rng.next() - 0.5) * 6,
      vy: (rng.next() - 0.5) * 6,
      life: 25,
      color: isCrit ? '#f6e05e' : '#fc8181'
    });
  }

  if (defender.hp === 0) {
    playSound('death');
    logMessage(`${defender.name} was defeated!`);
    if (!defender.isPlayer) {
      // Check win condition
      checkWinCondition();
    } else {
      unitsLostTotal++;
    }
  }

  return { damageDealt: finalDmg, isCrit };
}

function executeHeal(healer, target) {
  const healAmt = 12;
  target.hp = Math.min(target.maxHp, target.hp + healAmt);
  addFloatingText(target.c, target.r, `+${healAmt} HP`, '#48bb78');
  playSound('heal');
  logMessage(`${healer.name} healed ${target.name} for ${healAmt} HP.`);
  
  for (let i = 0; i < 6; i++) {
    particles.push({
      x: (target.c + 0.5) * TILE_SIZE + BOARD_X,
      y: (target.r + 0.5) * TILE_SIZE + BOARD_Y,
      vx: (rng.next() - 0.5) * 4,
      vy: -rng.next() * 3 - 1,
      life: 30,
      color: '#48bb78'
    });
  }
}

function checkWinCondition() {
  const enemiesAlive = units.some(u => !u.isPlayer && u.hp > 0);
  if (!enemiesAlive) {
    if (currentChapter < 3) {
      playSound('victory');
      logMessage(`Chapter ${currentChapter} Cleared!`);
      gameState = 'chapterIntro';
      currentChapter++;
      healPartyBetweenChapters();
    } else {
      playSound('victory');
      gameState = 'victory';
      logMessage("Campaign Complete! Victory!");
    }
  }
}

function checkDefeatCondition() {
  const playerAlive = units.some(u => u.isPlayer && u.hp > 0);
  if (!playerAlive) {
    playSound('defeat');
    gameState = 'defeat';
    logMessage("All player units have fallen. Defeat.");
  }
}

// ============================================================================
// 6. ENEMY AI
// ============================================================================
function runEnemyPhase() {
  gameState = 'enemyPhase';
  selectedUnit = null;
  reachableTiles = [];
  attackableTiles = [];
  logMessage(`--- Turn ${turnCount}: Enemy Phase ---`);

  let enemies = units.filter(u => !u.isPlayer && u.hp > 0);
  let enemyIndex = 0;

  function processNextEnemy() {
    if (gameState !== 'enemyPhase') return;
    if (enemyIndex >= enemies.length) {
      // End enemy phase, back to player phase
      turnCount++;
      // Fort healing at player phase start
      units.filter(u => u.isPlayer && u.hp > 0).forEach(u => {
        if (getTerrain(u.c, u.r) === '+') {
          u.hp = Math.min(u.maxHp, u.hp + 4);
          addFloatingText(u.c, u.r, "+4 FORT", '#48bb78');
          logMessage(`${u.name} healed 4 HP at Fort.`);
        }
        u.acted = false;
      });
      gameState = 'playerPhase';
      logMessage(`--- Turn ${turnCount}: Player Phase ---`);
      checkDefeatCondition();
      return;
    }

    let enemy = enemies[enemyIndex++];
    if (enemy.hp <= 0) {
      setTimeout(processNextEnemy, 200);
      return;
    }

    // AI logic: find best target among players
    let players = units.filter(u => u.isPlayer && u.hp > 0);
    if (players.length === 0) {
      setTimeout(processNextEnemy, 200);
      return;
    }

    // Sort players by distance / lowest HP
    players.sort((a, b) => {
      let distA = Math.abs(a.c - enemy.c) + Math.abs(a.r - enemy.r);
      let distB = Math.abs(b.c - enemy.c) + Math.abs(b.r - enemy.r);
      if (distA !== distB) return distA - distB;
      return a.hp - b.hp;
    });

    let targetPlayer = players[0];

    // Find reachable tiles for enemy
    let eReachable = findReachableTiles(enemy);
    eReachable.push({ c: enemy.c, r: enemy.r }); // can stay put

    // Find best tile to move to (closest to targetPlayer and within range)
    let bestTile = { c: enemy.c, r: enemy.r };
    let bestDist = 999;

    for (let pt of eReachable) {
      let dist = Math.abs(pt.c - targetPlayer.c) + Math.abs(pt.r - targetPlayer.r);
      if (dist < bestDist) {
        bestDist = dist;
        bestTile = pt;
      }
    }

    // Move enemy to bestTile
    enemy.c = bestTile.c;
    enemy.r = bestTile.r;

    // Check if can attack target or any player from new position
    setTimeout(() => {
      let eAttackable = findAttackableTiles(enemy.c, enemy.r, enemy);
      if (eAttackable.length > 0) {
        // attack preferred target if in range, otherwise first available
        let validAtk = eAttackable.find(a => a.target.id === targetPlayer.id) || eAttackable[0];
        
        // Lunge visual or flash
        executeAttack(enemy, validAtk.target);
        
        // Counterattack if player can retaliate
        setTimeout(() => {
          if (validAtk.target.hp > 0) {
            let pRange = Math.abs(validAtk.target.c - enemy.c) + Math.abs(validAtk.target.r - enemy.r);
            if (pRange >= validAtk.target.rngMin && pRange <= validAtk.target.rngMax) {
              const counterDmg = Math.max(1, Math.floor(calculateCombat(validAtk.target, enemy).dmg * 0.5));
              enemy.hp = Math.max(0, enemy.hp - counterDmg);
              addFloatingText(enemy.c, enemy.r, `-${counterDmg} (Counter)`, '#ed8936');
              logMessage(`${validAtk.target.name} counterattacks for ${counterDmg} dmg!`);
              if (enemy.hp === 0) {
                playSound('death');
                logMessage(`${enemy.name} was defeated by counterattack!`);
                checkWinCondition();
              }
            }
          }
          setTimeout(processNextEnemy, 400);
        }, 400);
      } else {
        setTimeout(processNextEnemy, 300);
      }
    }, 300);
  }

  setTimeout(processNextEnemy, 500);
}

// ============================================================================
// 7. RENDERING ENGINE
// ============================================================================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function addFloatingText(c, r, text, color) {
  floatingTexts.push({
    x: (c + 0.5) * TILE_SIZE + BOARD_X,
    y: (r + 0.3) * TILE_SIZE + BOARD_Y,
    text: text,
    color: color,
    life: 40,
    vy: -1.5
  });
}

function logMessage(msg) {
  battleLog.unshift(msg);
  if (battleLog.length > 20) battleLog.pop();
}

function triggerScreenShake(duration, intensity) {
  screenShakeTimer = duration;
  screenShakeIntensity = intensity;
}

function drawTerrainTile(c, r, char) {
  let x = c * TILE_SIZE + BOARD_X;
  let y = r * TILE_SIZE + BOARD_Y;
  
  if (char === '.') {
    ctx.fillStyle = ((c + r) % 2 === 0) ? '#3d6b35' : '#35602e';
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#4c8243';
    ctx.fillRect(x + 15, y + 20, 3, 3);
    ctx.fillRect(x + 55, y + 50, 3, 3);
    ctx.fillRect(x + 35, y + 60, 2, 2);
  } else if (char === 'F') {
    ctx.fillStyle = ((c + r) % 2 === 0) ? '#3d6b35' : '#35602e';
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
    for (let i = 0; i < 3; i++) {
      let tx = x + 16 + i * 22;
      let ty = y + 12 + (i % 2) * 8;
      ctx.fillStyle = '#4a3b2c';
      ctx.fillRect(tx + 6, ty + 36, 4, 16);
      ctx.fillStyle = '#1e4d2b';
      ctx.beginPath();
      ctx.moveTo(tx + 8, ty);
      ctx.lineTo(tx, ty + 38);
      ctx.lineTo(tx + 16, ty + 38);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2a6b3a';
      ctx.beginPath();
      ctx.moveTo(tx + 8, ty + 6);
      ctx.lineTo(tx + 3, ty + 28);
      ctx.lineTo(tx + 13, ty + 28);
      ctx.closePath();
      ctx.fill();
    }
  } else if (char === 'H') {
    ctx.fillStyle = ((c + r) % 2 === 0) ? '#3d6b35' : '#35602e';
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#8a7a4a';
    ctx.beginPath();
    ctx.arc(x + TILE_SIZE / 2, y + TILE_SIZE / 2 + 10, 32, Math.PI, 0, false);
    ctx.fill();
    ctx.fillStyle = '#a89a6a';
    ctx.beginPath();
    ctx.arc(x + TILE_SIZE / 2 - 5, y + TILE_SIZE / 2 + 2, 22, Math.PI, 0, false);
    ctx.fill();
  } else if (char === '~') {
    ctx.fillStyle = (Math.floor(animTimer * 4 + c + r) % 2 === 0) ? '#1d4e6b' : '#256a8f';
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 15, y + 25);
    ctx.quadraticCurveTo(x + 25, y + 20, x + 35, y + 25);
    ctx.moveTo(x + 45, y + 55);
    ctx.quadraticCurveTo(x + 55, y + 50, x + 65, y + 55);
    ctx.stroke();
  } else if (char === '=') {
    ctx.fillStyle = '#1d4e6b';
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#6b4f35';
    ctx.fillRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
    ctx.fillStyle = '#4a3524';
    ctx.fillRect(x + 4, y + 4, TILE_SIZE - 8, 8);
    ctx.fillRect(x + 4, y + TILE_SIZE - 12, TILE_SIZE - 8, 8);
    ctx.strokeStyle = '#3d2b1c';
    ctx.lineWidth = 2;
    for (let i = 16; i < TILE_SIZE - 10; i += 16) {
      ctx.beginPath();
      ctx.moveTo(x + 12, y + i);
      ctx.lineTo(x + TILE_SIZE - 12, y + i);
      ctx.stroke();
    }
  } else if (char === '+') {
    ctx.fillStyle = '#3d6b35';
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#4a5568';
    ctx.fillRect(x + 4, y + 12, TILE_SIZE - 8, TILE_SIZE - 16);
    ctx.fillStyle = '#718096';
    for (let cx = x + 6; cx < x + TILE_SIZE - 8; cx += 16) {
      ctx.fillRect(cx, y + 6, 10, 8);
    }
    ctx.fillStyle = '#dd6b20';
    ctx.beginPath();
    ctx.moveTo(x + TILE_SIZE / 2, y + 16);
    ctx.lineTo(x + TILE_SIZE / 2 + 12, y + 24);
    ctx.lineTo(x + TILE_SIZE / 2, y + 32);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#3d6b35';
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  }

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);
}

function drawUnitToken(u) {
  let x = u.c * TILE_SIZE + BOARD_X + TILE_SIZE / 2;
  let y = u.r * TILE_SIZE + BOARD_Y + TILE_SIZE / 2;
  let radius = 28;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + radius + 4, radius * 0.75, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (selectedUnit && selectedUnit.id === u.id) {
    ctx.strokeStyle = '#f6e05e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, radius + 6 + Math.sin(animTimer * 8) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = u.isPlayer ? '#2b6cb0' : '#9b2c2c';
  if (u.acted) ctx.fillStyle = '#4a5568';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = u.isPlayer ? '#63b3ed' : '#feb2b2';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  let cType = u.class;
  if (cType === 'Knight') {
    ctx.beginPath();
    ctx.moveTo(-10, 14); ctx.lineTo(10, -14);
    ctx.moveTo(6, -14); ctx.lineTo(10, -14); ctx.lineTo(10, -10);
    ctx.moveTo(-4, 10); ctx.lineTo(-14, 10); ctx.lineTo(-14, -2); ctx.quadraticCurveTo(-14, -10, -4, -14);
    ctx.stroke();
  } else if (cType === 'Archer') {
    ctx.beginPath();
    ctx.arc(0, 0, 16, -Math.PI*0.6, Math.PI*0.6, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-16, 0); ctx.lineTo(16, 0);
    ctx.moveTo(10, -5); ctx.lineTo(16, 0); ctx.lineTo(10, 5);
    ctx.stroke();
  } else if (cType === 'Mage') {
    ctx.beginPath();
    ctx.moveTo(-4, 18); ctx.lineTo(-4, -8);
    ctx.stroke();
    ctx.fillStyle = '#63b3ed';
    ctx.beginPath();
    ctx.arc(-4, -14, 6, 0, Math.PI*2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  } else if (cType === 'Cleric') {
    ctx.beginPath();
    ctx.moveTo(0, -16); ctx.lineTo(0, 16);
    ctx.moveTo(-10, -4); ctx.lineTo(10, -4);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-14, -14); ctx.lineTo(-10, -10);
    ctx.moveTo(14, -14); ctx.lineTo(10, -10);
    ctx.stroke();
  } else if (cType === 'Husk') {
    ctx.fillStyle = '#1a202c';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI*2);
    ctx.fill();
    ctx.strokeStyle = '#e53e3e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#feb2b2';
    ctx.fillRect(-8, -4, 5, 5);
    ctx.fillRect(3, -4, 5, 5);
    ctx.beginPath();
    ctx.moveTo(-10, 8); ctx.lineTo(-5, 4); ctx.lineTo(0, 8); ctx.lineTo(5, 4); ctx.lineTo(10, 8);
    ctx.stroke();
  } else if (cType === 'Stinger') {
    ctx.strokeStyle = '#9ae6b4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, 12);
    ctx.quadraticCurveTo(14, 12, 12, -8);
    ctx.quadraticCurveTo(10, -16, 4, -14);
    ctx.stroke();
    ctx.fillStyle = '#48bb78';
    ctx.beginPath();
    ctx.moveTo(4, -14); ctx.lineTo(8, -20); ctx.lineTo(0, -16); ctx.closePath();
    ctx.fill();
  } else if (cType === 'Brute') {
    ctx.fillStyle = '#2d3748';
    ctx.beginPath();
    ctx.arc(0, 4, 14, Math.PI, 0, false);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e0';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-12, -2); ctx.lineTo(-20, -14); ctx.lineTo(-10, -8);
    ctx.moveTo(12, -2); ctx.lineTo(20, -14); ctx.lineTo(10, -8);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
    ctx.stroke();
  } else if (cType === 'Hexer') {
    ctx.fillStyle = '#2d3748';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI*2);
    ctx.fill();
    ctx.strokeStyle = '#b794f4';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#d6bcfa';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI*2);
    ctx.fill();
    ctx.fillStyle = '#1a202c';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI*2);
    ctx.fill();
  } else if (cType === 'Warden') {
    ctx.fillStyle = '#d69e2e';
    ctx.beginPath();
    ctx.moveTo(-14, 10);
    ctx.lineTo(-16, -8);
    ctx.lineTo(-8, 2);
    ctx.lineTo(0, -12);
    ctx.lineTo(8, 2);
    ctx.lineTo(16, -8);
    ctx.lineTo(14, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#feebc8';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();

  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  let displayName = u.name || u.class;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3;
  ctx.strokeText(displayName, x, y + radius + 5);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(displayName, x, y + radius + 5);

  let barW = 46;
  let barH = 5;
  let barX = x - barW / 2 - 10;
  let barY = y - radius - 14;
  ctx.fillStyle = '#1a202c';
  ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
  ctx.fillStyle = '#e53e3e';
  ctx.fillRect(barX, barY, barW, barH);
  let hpRatio = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = u.isPlayer ? '#48bb78' : '#ed8936';
  ctx.fillRect(barX, barY, barW * hpRatio, barH);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${u.hp}/${u.maxHp}`, barX + barW + 4, barY + barH / 2);

  if (u.acted) {
    let badgeX = x + radius * 0.7;
    let badgeY = y - radius * 0.7;
    ctx.fillStyle = '#319355';
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(badgeX - 4, badgeY);
    ctx.lineTo(badgeX - 1, badgeY + 3);
    ctx.lineTo(badgeX + 5, badgeY - 3);
    ctx.stroke();
  }
}

function drawSidePanel() {
  ctx.fillStyle = '#161b22';
  ctx.fillRect(PANEL_X, PANEL_Y, PANEL_W, PANEL_H);
  ctx.strokeStyle = '#30363d';
  ctx.lineWidth = 2;
  ctx.strokeRect(PANEL_X, PANEL_Y, PANEL_W, PANEL_H);

  let px = PANEL_X + 16;
  let py = PANEL_Y + 16;

  // Section 1: Selected Unit / Hovered Info
  ctx.fillStyle = '#f0f6fc';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("UNIT & TERRAIN", px, py);
  py += 24;

  let targetUnit = getUnitAt(cursor.c, cursor.r) || selectedUnit;
  if (targetUnit) {
    ctx.fillStyle = '#8b949e';
    ctx.font = '13px sans-serif';
    ctx.fillText(`Name: ${targetUnit.name} (${targetUnit.class})`, px, py);
    py += 20;
    ctx.fillText(`HP: ${targetUnit.hp} / ${targetUnit.maxHp}`, px, py);
    py += 20;
    ctx.fillText(`ATK: ${targetUnit.atk} | DEF: ${targetUnit.def} | MOV: ${targetUnit.mov}`, px, py);
    py += 20;
    ctx.fillText(`Range: ${targetUnit.rngMin}-${targetUnit.rngMax}`, px, py);
    py += 24;
  } else {
    let tChar = getTerrain(cursor.c, cursor.r);
    let tDef = TERRAIN[tChar];
    ctx.fillStyle = '#8b949e';
    ctx.font = '13px sans-serif';
    ctx.fillText(`Terrain: ${tDef.name} (${cursor.c},${cursor.r})`, px, py);
    py += 20;
    ctx.fillText(tDef.desc, px, py, PANEL_W - 32);
    py += 36;
  }

  // Section 2: Combat Forecast (if hovering attackable enemy)
  ctx.fillStyle = '#f0f6fc';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText("COMBAT FORECAST", px, py);
  py += 22;

  let hoverEnemy = getUnitAt(cursor.c, cursor.r);
  let canAttackHover = selectedUnit && selectedUnit.isPlayer && hoverEnemy && !hoverEnemy.isPlayer && attackableTiles.some(at => at.c === cursor.c && at.r === cursor.r);

  if (canAttackHover) {
    const combat = calculateCombat(selectedUnit, hoverEnemy);
    ctx.fillStyle = '#ff7b72';
    ctx.font = '13px sans-serif';
    ctx.fillText(`Hit Chance: ${combat.hitChance}%`, px, py); py += 18;
    ctx.fillText(`Est. Dmg: ${combat.dmg} (Crit: ${combat.critChance}%)`, px, py); py += 18;
    // Counter check
    let cRange = Math.abs(hoverEnemy.c - selectedUnit.c) + Math.abs(hoverEnemy.r - selectedUnit.r);
    let willCounter = cRange >= hoverEnemy.rngMin && cRange <= hoverEnemy.rngMax;
    ctx.fillText(`Enemy Counter: ${willCounter ? 'Yes' : 'No'}`, px, py); py += 24;
  } else {
    ctx.fillStyle = '#484f58';
    ctx.font = '13px sans-serif';
    ctx.fillText("Select unit & hover enemy", px, py);
    py += 36;
  }

  // Section 3: Objective
  ctx.fillStyle = '#f0f6fc';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText("OBJECTIVE", px, py); py += 20;
  ctx.fillStyle = '#8b949e';
  ctx.font = '12px sans-serif';
  ctx.fillText(CHAPTER_INFO[currentChapter].subtitle, px, py, PANEL_W - 32);
  py += 36;

  // Section 4: Battle Log
  ctx.fillStyle = '#f0f6fc';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText("BATTLE LOG", px, py); py += 20;
  ctx.font = '11px sans-serif';
  ctx.fillStyle = '#8b949e';
  let maxLogLines = 5;
  let logCount = 0;
  for (let i = 0; i < battleLog.length; i++) {
    if (py + 16 > PANEL_Y + PANEL_H - 170 || logCount >= maxLogLines) break;
    ctx.fillText(battleLog[i], px, py, PANEL_W - 32);
    py += 16;
    logCount++;
  }
  py += 8;

  // Section 5: PARTY
  ctx.fillStyle = '#f0f6fc';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText("PARTY", px, py); py += 18;

  let playerUnits = units.filter(u => u.isPlayer);
  playerUnits.forEach(u => {
    ctx.font = '12px sans-serif';
    ctx.fillStyle = u.hp <= 0 ? '#484f58' : '#f0f6fc';
    ctx.fillText(u.name, px, py);

    let barX = px + 85;
    let barY = py - 9;
    let barW = 90;
    let barH = 9;
    ctx.fillStyle = '#21262d';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.strokeStyle = '#30363d';
    ctx.strokeRect(barX, barY, barW, barH);

    let hpRatio = Math.max(0, Math.min(1, u.hp / u.maxHp));
    ctx.fillStyle = u.hp <= 0 ? '#484f58' : (hpRatio < 0.3 ? '#f85149' : '#238636');
    ctx.fillRect(barX, barY, barW * hpRatio, barH);

    ctx.fillStyle = '#8b949e';
    ctx.font = '10px sans-serif';
    ctx.fillText(`${u.hp}/${u.maxHp}`, barX + barW + 6, py);

    if (u.acted && u.hp > 0) {
      ctx.fillStyle = '#58a6ff';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText("✓", barX + barW + 48, py);
    }

    py += 17;
  });

  py += 4;
  // Section 6: FOES LEFT
  let foesAliveCount = units.filter(u => !u.isPlayer && u.hp > 0).length;
  ctx.fillStyle = '#f0f6fc';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`FOES LEFT: ${foesAliveCount} — ${CHAPTER_INFO[currentChapter].name}`, px, py, PANEL_W - 32);

  // Controls footer pinned at PANEL_Y + PANEL_H - 58
  let footerY = PANEL_Y + PANEL_H - 58;
  ctx.fillStyle = '#161b22';
  ctx.fillRect(PANEL_X, footerY - 6, PANEL_W, 64);
  ctx.strokeStyle = '#30363d';
  ctx.lineWidth = 1;
  ctx.strokeRect(PANEL_X, footerY - 6, PANEL_W, 64);

  ctx.fillStyle = '#8b949e';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("Click: select / move / attack", px, footerY + 10);
  ctx.fillText("Arrows+Enter · Esc cancel · Tab next", px, footerY + 26);
  ctx.fillText("E End Turn · M mute · ? help", px, footerY + 42);
}

function drawTopBar() {
  ctx.fillStyle = '#161b22';
  ctx.fillRect(0, 0, SCREEN_W, 72);
  ctx.strokeStyle = '#30363d';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, SCREEN_W, 72);

  ctx.fillStyle = '#f0f6fc';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("EMBERBANNER", 30, 42);

  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#8b949e';
  ctx.fillText(`${CHAPTER_INFO[currentChapter].name} | Turn ${turnCount} | Diff: ${difficulty}`, 240, 42);

  ctx.fillStyle = gameState === 'playerPhase' ? '#58a6ff' : '#f85149';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(gameState === 'playerPhase' ? 'YOUR PHASE' : 'ENEMY PHASE', 620, 42);

  // Buttons in top bar
  drawButton("End Turn (E)", 780, 20, 110, 34, gameState === 'playerPhase');
  drawButton(muted ? "Unmute (M)" : "Mute (M)", 905, 20, 100, 34, true);
  drawButton("Help (?)", 1020, 20, 85, 34, true);
}

function drawButton(text, x, y, w, h, active) {
  ctx.fillStyle = active ? '#21262d' : '#161b22';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = active ? '#30363d' : '#21262d';
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = active ? '#f0f6fc' : '#484f58';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2);
}

function renderScene() {
  // Screen shake offset
  let shakeX = 0;
  let shakeY = 0;
  if (screenShakeTimer > 0) {
    shakeX = (rng.next() - 0.5) * screenShakeIntensity;
    shakeY = (rng.next() - 0.5) * screenShakeIntensity;
  }

  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Clear background
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  if (gameState === 'title') {
    drawTitleScreen();
    ctx.restore();
    return;
  }

  if (gameState === 'victory') {
    drawVictoryScreen();
    ctx.restore();
    return;
  }

  if (gameState === 'defeat') {
    drawDefeatScreen();
    ctx.restore();
    return;
  }

  // Draw board terrain
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      drawTerrainTile(c, r, getTerrain(c, r));
    }
  }

  // Highlight reachable tiles (blue)
  reachableTiles.forEach(pt => {
    let x = pt.c * TILE_SIZE + BOARD_X;
    let y = pt.r * TILE_SIZE + BOARD_Y;
    ctx.fillStyle = 'rgba(88, 166, 255, 0.35)';
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
    ctx.strokeStyle = '#58a6ff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);
  });

  // Highlight attackable tiles (red outline)
  attackableTiles.forEach(at => {
    let x = at.c * TILE_SIZE + BOARD_X;
    let y = at.r * TILE_SIZE + BOARD_Y;
    ctx.fillStyle = 'rgba(248, 81, 73, 0.4)';
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
    ctx.strokeStyle = '#f85149';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);
  });

  // Draw cursor box
  let cx = cursor.c * TILE_SIZE + BOARD_X;
  let cy = cursor.r * TILE_SIZE + BOARD_Y;
  ctx.strokeStyle = '#f6e05e';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(cx + 2, cy + 2, TILE_SIZE - 4, TILE_SIZE - 4);

  // Draw units
  units.forEach(u => {
    if (u.hp > 0) drawUnitToken(u);
  });

  // Draw particles
  particles.forEach(p => {
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 5, 5);
  });

  // Draw floating texts
  floatingTexts.forEach(ft => {
    ctx.fillStyle = ft.color;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
  });

  // Draw top bar & side panel
  drawTopBar();
  drawSidePanel();

  ctx.restore();
}

function drawBackdrop(bright) {
  // Vertical gradient sky (dusk navy to ember orange horizon; brighter gold if bright)
  let skyGrad = ctx.createLinearGradient(0, 0, 0, SCREEN_H);
  if (bright) {
    skyGrad.addColorStop(0, '#1c1f26');
    skyGrad.addColorStop(0.5, '#d97706');
    skyGrad.addColorStop(1, '#f6e05e');
  } else {
    skyGrad.addColorStop(0, '#0b0e14');
    skyGrad.addColorStop(0.6, '#3a1619');
    skyGrad.addColorStop(1, '#b84227');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // Two pine-silhouette hill layers (triangles row)
  ctx.fillStyle = bright ? '#16221c' : '#141820';
  ctx.beginPath();
  ctx.moveTo(0, SCREEN_H * 0.7);
  for (let x = 0; x <= SCREEN_W; x += 60) {
    ctx.lineTo(x, SCREEN_H * 0.7 - 80 - ((x * 17) % 40));
    ctx.lineTo(x + 30, SCREEN_H * 0.7);
  }
  ctx.lineTo(SCREEN_W, SCREEN_H);
  ctx.lineTo(0, SCREEN_H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = bright ? '#0d1612' : '#0e1117';
  ctx.beginPath();
  ctx.moveTo(0, SCREEN_H * 0.75);
  for (let x = 0; x <= SCREEN_W; x += 80) {
    ctx.lineTo(x, SCREEN_H * 0.75 - 50 - ((x * 23) % 30));
    ctx.lineTo(x + 40, SCREEN_H * 0.75);
  }
  ctx.lineTo(SCREEN_W, SCREEN_H);
  ctx.lineTo(0, SCREEN_H);
  ctx.closePath();
  ctx.fill();

  // Ground band
  ctx.fillStyle = '#090d12';
  ctx.fillRect(0, SCREEN_H * 0.82, SCREEN_W, SCREEN_H * 0.18);

  // Tall banner pole left-of-center with waving orange banner (bezier, darker emblem circle)
  let poleX = SCREEN_W * 0.38;
  let poleTopY = SCREEN_H * 0.25;
  let poleBottomY = SCREEN_H * 0.85;

  ctx.strokeStyle = '#21262d';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(poleX, poleTopY);
  ctx.lineTo(poleX, poleBottomY);
  ctx.stroke();

  ctx.fillStyle = bright ? '#f6e05e' : '#ff7b72';
  ctx.beginPath();
  ctx.arc(poleX, poleTopY - 4, 6, 0, Math.PI * 2);
  ctx.fill();

  // Waving orange banner
  ctx.fillStyle = bright ? '#f97316' : '#d9480f';
  ctx.beginPath();
  ctx.moveTo(poleX, poleTopY);
  ctx.bezierCurveTo(poleX + 50, poleTopY - 10, poleX + 110, poleTopY + 20, poleX + 160, poleTopY + 5);
  ctx.bezierCurveTo(poleX + 110, poleTopY + 35, poleX + 50, poleTopY + 20, poleX, poleTopY + 30);
  ctx.closePath();
  ctx.fill();

  // Darker emblem circle
  ctx.fillStyle = '#7f1d1d';
  ctx.beginPath();
  ctx.arc(poleX + 80, poleTopY + 14, 10, 0, Math.PI * 2);
  ctx.fill();

  // ~40 ember particles deterministic positions (use pseudo-random from index, no rng state change)
  for (let i = 0; i < 40; i++) {
    let px = (i * 37.5 + 13) % SCREEN_W;
    let py = (i * 53.2 + 19) % (SCREEN_H * 0.8);
    let size = (i % 3) + 2;
    ctx.fillStyle = (i % 2 === 0) ? (bright ? '#f6e05e' : '#ff7b72') : '#ffa657';
    ctx.fillRect(px, py, size, size);
  }

  // Soft vignette
  let vig = ctx.createRadialGradient(SCREEN_W / 2, SCREEN_H / 2, SCREEN_W * 0.35, SCREEN_W / 2, SCREEN_H / 2, SCREEN_W * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
}

function drawTitleScreen() {
  drawBackdrop(false);

  // Translucent panel for readability
  ctx.fillStyle = 'rgba(11, 14, 20, 0.82)';
  ctx.fillRect(SCREEN_W / 2 - 290, 140, 580, 500);
  ctx.strokeStyle = '#30363d';
  ctx.lineWidth = 2;
  ctx.strokeRect(SCREEN_W / 2 - 290, 140, 580, 500);

  ctx.fillStyle = '#f0f6fc';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText("EMBERBANNER", SCREEN_W / 2, 220);

  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#8b949e';
  ctx.fillText("A Turn-Based Tactical Strategy Campaign", SCREEN_W / 2, 280);

  // Difficulty buttons
  const diffs = ['Story', 'Normal', 'Hard'];
  diffs.forEach((d, idx) => {
    let bx = SCREEN_W / 2 - 180 + idx * 130;
    let by = 360;
    let active = difficulty === d;
    ctx.fillStyle = active ? '#238636' : '#21262d';
    ctx.fillRect(bx, by, 110, 45);
    ctx.strokeStyle = active ? '#2ea043' : '#30363d';
    ctx.strokeRect(bx, by, 110, 45);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(d, bx + 55, by + 23);
  });

  // Start button
  ctx.fillStyle = '#238636';
  ctx.fillRect(SCREEN_W / 2 - 110, 440, 220, 55);
  ctx.strokeStyle = '#2ea043';
  ctx.strokeRect(SCREEN_W / 2 - 110, 440, 220, 55);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText("START CAMPAIGN", SCREEN_W / 2, 473);

  // How to play summary
  ctx.fillStyle = '#8b949e';
  ctx.font = '14px sans-serif';
  ctx.fillText("Controls: Click/WASD/Arrows to move cursor, Enter/Space to select/action.", SCREEN_W / 2, 560);
  ctx.fillText("E: End Turn | M: Mute Audio | Tab: Cycle Units | Esc: Cancel", SCREEN_W / 2, 590);
}

function drawVictoryScreen() {
  drawBackdrop(true);

  // Translucent panel for readability
  ctx.fillStyle = 'rgba(11, 14, 20, 0.82)';
  ctx.fillRect(SCREEN_W / 2 - 260, 170, 520, 470);
  ctx.strokeStyle = '#30363d';
  ctx.lineWidth = 2;
  ctx.strokeRect(SCREEN_W / 2 - 260, 170, 520, 470);

  ctx.fillStyle = '#f6e05e';
  ctx.font = 'bold 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText("VICTORY!", SCREEN_W / 2, 240);

  ctx.fillStyle = '#f0f6fc';
  ctx.font = '22px sans-serif';
  ctx.fillText(`Campaign Completed in ${turnCount} Turns`, SCREEN_W / 2, 320);
  ctx.fillText(`Player Units Lost: ${unitsLostTotal}`, SCREEN_W / 2, 370);

  let rating = 'S';
  if (unitsLostTotal > 0 || turnCount > 35) rating = 'A';
  if (unitsLostTotal > 2 || turnCount > 50) rating = 'B';
  if (unitsLostTotal > 4) rating = 'C';

  ctx.font = 'bold 64px sans-serif';
  ctx.fillStyle = '#58a6ff';
  ctx.fillText(`Rating: ${rating}`, SCREEN_W / 2, 480);

  ctx.fillStyle = '#21262d';
  ctx.fillRect(SCREEN_W / 2 - 110, 560, 220, 50);
  ctx.strokeStyle = '#30363d';
  ctx.strokeRect(SCREEN_W / 2 - 110, 560, 220, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText("PLAY AGAIN", SCREEN_W / 2, 591);
}

function drawDefeatScreen() {
  drawBackdrop(false);

  // Translucent panel for readability
  ctx.fillStyle = 'rgba(11, 14, 20, 0.82)';
  ctx.fillRect(SCREEN_W / 2 - 260, 190, 520, 340);
  ctx.strokeStyle = '#30363d';
  ctx.lineWidth = 2;
  ctx.strokeRect(SCREEN_W / 2 - 260, 190, 520, 340);

  ctx.fillStyle = '#f85149';
  ctx.font = 'bold 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText("DEFEAT", SCREEN_W / 2, 260);

  ctx.fillStyle = '#8b949e';
  ctx.font = '20px sans-serif';
  ctx.fillText("All forces have fallen in battle.", SCREEN_W / 2, 340);

  ctx.fillStyle = '#21262d';
  ctx.fillRect(SCREEN_W / 2 - 110, 440, 220, 50);
  ctx.strokeStyle = '#30363d';
  ctx.strokeRect(SCREEN_W / 2 - 110, 440, 220, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText("RETRY CHAPTER", SCREEN_W / 2, 471);
}

// ============================================================================
// 8. INPUT & INTERACTION
// ============================================================================
canvas.addEventListener('click', (e) => {
  initAudio();
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const mouseX = (e.clientX - rect.left) * scaleX;
  const mouseY = (e.clientY - rect.top) * scaleY;

  if (gameState === 'title') {
    // Check difficulty buttons
    const diffs = ['Story', 'Normal', 'Hard'];
    diffs.forEach((d, idx) => {
      let bx = SCREEN_W / 2 - 180 + idx * 130;
      let by = 360;
      if (mouseX >= bx && mouseX <= bx + 110 && mouseY >= by && mouseY <= by + 45) {
        difficulty = d;
        playSound('select');
      }
    });

    // Check Start button
    let sx = SCREEN_W / 2 - 110;
    let sy = 440;
    if (mouseX >= sx && mouseX <= sx + 220 && mouseY >= sy && mouseY <= sy + 55) {
      playSound('select');
      initChapter(1);
      gameState = 'playerPhase';
    }
    return;
  }

  if (gameState === 'victory' || gameState === 'defeat') {
    let bx = SCREEN_W / 2 - 110;
    let by = (gameState === 'victory') ? 560 : 440;
    if (mouseX >= bx && mouseX <= bx + 220 && mouseY >= by && mouseY <= by + 50) {
      playSound('select');
      if (gameState === 'defeat') {
        initChapter(currentChapter);
        gameState = 'playerPhase';
      } else {
        gameState = 'title';
      }
    }
    return;
  }

  // Top bar buttons
  if (mouseY <= 72) {
    // End Turn
    if (mouseX >= 780 && mouseX <= 890) {
      if (gameState === 'playerPhase') {
        playSound('select');
        runEnemyPhase();
      }
    }
    // Mute
    if (mouseX >= 905 && mouseX <= 1005) {
      muted = !muted;
      updateAmbientMute();
      playSound('select');
    }
    // Help
    if (mouseX >= 1020 && mouseX <= 1105) {
      alert("EMBERBANNER - Controls:\n- Click / WASD / Arrows to move cursor\n- Enter / Space to select & act\n- E: End Turn, M: Mute, Tab: Cycle Units\n- Defeat all enemies to win chapter.");
    }
    return;
  }

  // Board clicks
  if (mouseX >= BOARD_X && mouseX <= BOARD_X + COLS * TILE_SIZE && mouseY >= BOARD_Y && mouseY <= BOARD_Y + ROWS * TILE_SIZE) {
    let c = Math.floor((mouseX - BOARD_X) / TILE_SIZE);
    let r = Math.floor((mouseY - BOARD_Y) / TILE_SIZE);
    cursor.c = c;
    cursor.r = r;

    handleBoardClick(c, r);
  }
});

function handleBoardClick(c, r) {
  if (gameState !== 'playerPhase') return;

  let clickedUnit = getUnitAt(c, r);

  if (selectedUnit) {
    // Check if clicked an attackable enemy or healable ally
    let attackTarget = attackableTiles.find(at => at.c === c && at.r === r);
    if (attackTarget) {
      if (attackTarget.isHeal) {
        executeHeal(selectedUnit, attackTarget.target);
      } else {
        executeAttack(selectedUnit, attackTarget.target);
        if (selectedUnit.class === 'Mage') {
          // Splash 50% to adjacent enemies
          const adjs = [{c: c+1, r}, {c: c-1, r}, {c, r: r+1}, {c, r: r-1}];
          adjs.forEach(adj => {
            let adjUnit = getUnitAt(adj.c, adj.r);
            if (adjUnit && !adjUnit.isPlayer && adjUnit.id !== attackTarget.target.id) {
              executeAttack(selectedUnit, adjUnit, true);
            }
          });
        }
      }
      selectedUnit.acted = true;
      selectedUnit = null;
      reachableTiles = [];
      attackableTiles = [];
      checkWinCondition();
      return;
    }

    // Check if clicked a reachable tile to move
    let isReachable = reachableTiles.some(pt => pt.c === c && pt.r === r);
    if (isReachable) {
      selectedUnit.c = c;
      selectedUnit.r = r;
      playSound('move');
      reachableTiles = [];
      attackableTiles = findAttackableTiles(selectedUnit.c, selectedUnit.r, selectedUnit);
      // If no attack targets, auto end action
      if (attackableTiles.length === 0) {
        selectedUnit.acted = true;
        selectedUnit = null;
      }
      return;
    }

    // If clicked own unit, switch selection
    if (clickedUnit && clickedUnit.isPlayer && !clickedUnit.acted) {
      selectedUnit = clickedUnit;
      reachableTiles = findReachableTiles(selectedUnit);
      attackableTiles = findAttackableTiles(selectedUnit.c, selectedUnit.r, selectedUnit);
      playSound('select');
      return;
    }

    // Deselect
    selectedUnit = null;
    reachableTiles = [];
    attackableTiles = [];
  } else {
    // Select own unacted unit
    if (clickedUnit && clickedUnit.isPlayer && !clickedUnit.acted) {
      selectedUnit = clickedUnit;
      reachableTiles = findReachableTiles(selectedUnit);
      attackableTiles = findAttackableTiles(selectedUnit.c, selectedUnit.r, selectedUnit);
      playSound('select');
    }
  }
}

// Keyboard controls
window.addEventListener('keydown', (e) => {
  initAudio();
  if (e.key === 'm' || e.key === 'M') {
    muted = !muted;
    updateAmbientMute();
    return;
  }
  if (e.key === 'e' || e.key === 'E') {
    if (gameState === 'playerPhase') {
      runEnemyPhase();
    }
    return;
  }
  if (e.key === 'Escape') {
    selectedUnit = null;
    reachableTiles = [];
    attackableTiles = [];
    return;
  }
  if (e.key === 'Tab') {
    e.preventDefault();
    let pUnits = units.filter(u => u.isPlayer && !u.acted && u.hp > 0);
    if (pUnits.length > 0) {
      let nextU = pUnits[0];
      if (selectedUnit) {
        let idx = pUnits.findIndex(u => u.id === selectedUnit.id);
        if (idx >= 0 && idx < pUnits.length - 1) {
          nextU = pUnits[idx + 1];
        }
      }
      selectedUnit = nextU;
      cursor.c = selectedUnit.c;
      cursor.r = selectedUnit.r;
      reachableTiles = findReachableTiles(selectedUnit);
      attackableTiles = findAttackableTiles(selectedUnit.c, selectedUnit.r, selectedUnit);
    }
    return;
  }

  // Cursor movement
  if (gameState === 'playerPhase' || gameState === 'title') {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      cursor.r = Math.max(0, cursor.r - 1);
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      cursor.r = Math.min(ROWS - 1, cursor.r + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      cursor.c = Math.max(0, cursor.c - 1);
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      cursor.c = Math.min(COLS - 1, cursor.c + 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (gameState === 'title') {
        initChapter(1);
        gameState = 'playerPhase';
      } else {
        handleBoardClick(cursor.c, cursor.r);
      }
    }
  }
});

// ============================================================================
// 9. SCREENSHOT & INIT MODES
// ============================================================================
function setupScreenshotMode() {
  const params = new URLSearchParams(window.location.search);
  const seedParam = params.get('seed');
  if (seedParam) {
    rng = new SeededRNG(parseInt(seedParam, 10) || 1);
  }

  shotMode = params.get('shot');
  if (shotMode) {
    muted = true;
    if (shotMode === 'title') {
      gameState = 'title';
    } else if (shotMode === 'play') {
      initChapter(1);
      gameState = 'playerPhase';
      selectedUnit = units[0]; // Ser Branna
      cursor.c = selectedUnit.c;
      cursor.r = selectedUnit.r;
      reachableTiles = findReachableTiles(selectedUnit);
      attackableTiles = findAttackableTiles(selectedUnit.c, selectedUnit.r, selectedUnit);
      units[4].c = 3;
      units[4].r = 3;
      cursor.c = 3;
      cursor.r = 3;
      attackableTiles = findAttackableTiles(selectedUnit.c, selectedUnit.r, selectedUnit);
      logMessage("Pell spotted Husk patrol across the ford.");
      logMessage("Ysolde: The banner still burns. Hold the bridge!");
      logMessage("Select a unit, then a blue tile to move.");
    } else if (shotMode === 'battle') {
      initChapter(2);
      gameState = 'playerPhase';
      turnCount = 4;
      selectedUnit = units[1]; // Pell
      units[6].c = 4;
      units[6].r = 4;
      units[2].hp = 14;
      units[6].hp = 25;
      cursor.c = 4;
      cursor.r = 4;
      reachableTiles = findReachableTiles(selectedUnit);
      attackableTiles = findAttackableTiles(selectedUnit.c, selectedUnit.r, selectedUnit);
      addFloatingText(4, 3, "CRIT! -16", "#f6e05e");
      addFloatingText(4, 4, "-9", "#ffffff");
      addFloatingText(9, 1, "-6", "#ffffff");
      logMessage("Ser Branna took 12 damage from Brute.");
      logMessage("Pell hit Stinger for 6.");
      logMessage("Tam healed Ysolde for 12.");
      logMessage("Hexer missed Ser Branna.");
      logMessage("Turn 4: Pinefall Ambush continues.");
    } else if (shotMode === 'victory') {
      gameState = 'victory';
      turnCount = 18;
      unitsLostTotal = 1;
    }
  }
}

// ============================================================================
// 10. MAIN LOOP
// ============================================================================
function update(dt) {
  animTimer += dt;

  if (screenShakeTimer > 0) {
    screenShakeTimer -= dt;
  }

  // Update floating texts
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    let ft = floatingTexts[i];
    ft.y += ft.vy;
    ft.life--;
    if (ft.life <= 0) {
      floatingTexts.splice(i, 1);
    }
  }

  // Update particles
  for (let i = particles.length - 1; i >= 0; i--) {
    let p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

let lastTime = performance.now();
function gameLoop(time) {
  let dt = (time - lastTime) / 1000;
  lastTime = time;

  update(dt);
  renderScene();

  if (!shotMode) {
    requestAnimationFrame(gameLoop);
  }
}

// Initialize
setupScreenshotMode();
if (shotMode) {
  // Render static frame for screenshot mode
  renderScene();
} else {
  requestAnimationFrame(gameLoop);
}
