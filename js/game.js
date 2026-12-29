(function () {
  const TILE = 48;
  const COLS = 20;
  const ROWS = 12;
  const WIDTH = COLS * TILE;
  const HEIGHT = ROWS * TILE;

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  // UI elements
  const hudLevel = document.getElementById("hud-level");
  const hudLoot = document.getElementById("hud-loot");
  const hudScore = document.getElementById("hud-score");
  const hudAlarm = document.getElementById("hud-alarm");
  const hudAlarmText = document.getElementById("hud-alarm-text");
  const hudSmoke = document.getElementById("hud-smoke");
  const hudDash = document.getElementById("hud-dash");
  const hudTime = document.getElementById("hud-time");
  const statusTip = document.getElementById("status-tip");
  const banner = document.getElementById("banner");

  const overlayStart = document.getElementById("overlay-start");
  const overlayPause = document.getElementById("overlay-pause");
  const overlayCaught = document.getElementById("overlay-caught");
  const overlayClear = document.getElementById("overlay-clear");
  const startBest = document.getElementById("start-best");

  const pauseLevelName = document.getElementById("pause-level-name");
  const caughtReason = document.getElementById("caught-reason");
  const caughtLoot = document.getElementById("caught-loot");
  const caughtScore = document.getElementById("caught-score");
  const caughtTime = document.getElementById("caught-time");
  const caughtWing = document.getElementById("caught-wing");
  const clearEyebrow = document.getElementById("clear-eyebrow");
  const clearTitle = document.getElementById("clear-title");
  const clearScore = document.getElementById("clear-score");
  const clearTotal = document.getElementById("clear-total");
  const clearTime = document.getElementById("clear-time");
  const clearRating = document.getElementById("clear-rating");
  const clearBonus = document.getElementById("clear-bonus");
  const btnNext = document.getElementById("btn-next");
  const btnMute = document.getElementById("btn-mute");

  // Game state
  let mode = "menu"; // menu | playing | paused | caught | clear
  let levelIndex = 0;
  let level = null;
  let elapsed = 0;
  let levelTime = 0;
  let lastFrame = 0;
  let bannerTimer = 0;
  let screenShake = 0;
  let alarmState = "calm"; // calm | caution | alarm
  let alarmTimer = 0;
  let alarmBeepTimer = 0;
  let everAlarmed = false;
  let exitOpenAnim = 0; // 0 (locked/closed) -> 1 (fully open)
  let exitProgress = 0; // 0 -> 1 extraction progress
  let wingScore = 0;
  let totalScore = 0;
  let bestScore = Number(localStorage.getItem("museum_heist_best") || 0);

  let player = null;
  let partner = null;
  let artifacts = [];
  let guards = [];
  let lasers = [];
  let switches = [];
  let chimes = [];
  let soundWaves = [];
  let particles = [];
  let smokeClouds = [];

  const keys = Object.create(null);
  const directionStack = []; // Tracks held 4-direction inputs (last pressed wins)

  const DIR_MAP = {
    KeyW: "up",
    ArrowUp: "up",
    KeyS: "down",
    ArrowDown: "down",
    KeyA: "left",
    ArrowLeft: "left",
    KeyD: "right",
    ArrowRight: "right",
  };

  const DIR_VECTORS = {
    up: { x: 0, y: -1, angle: -Math.PI / 2 },
    down: { x: 0, y: 1, angle: Math.PI / 2 },
    left: { x: -1, y: 0, angle: Math.PI },
    right: { x: 1, y: 0, angle: 0 },
  };

  function clearInputState() {
    for (const k of Object.keys(keys)) delete keys[k];
    directionStack.length = 0;
  }

  function pushDirection(dir) {
    const idx = directionStack.indexOf(dir);
    if (idx !== -1) directionStack.splice(idx, 1);
    directionStack.push(dir);
  }

  function removeDirectionIfReleased(dir) {
    const stillHeld = Object.entries(DIR_MAP).some(
      ([code, mapped]) => mapped === dir && keys[code]
    );
    if (!stillHeld) {
      const idx = directionStack.indexOf(dir);
      if (idx !== -1) directionStack.splice(idx, 1);
    }
  }

  // ---------- Helpers ----------
  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function showBanner(text, duration = 2.0) {
    banner.textContent = text;
    banner.classList.remove("hidden");
    bannerTimer = duration;
  }

  function setOverlay(active) {
    overlayStart.classList.toggle("hidden", active !== "start");
    overlayPause.classList.toggle("hidden", active !== "pause");
    overlayCaught.classList.toggle("hidden", active !== "caught");
    overlayClear.classList.toggle("hidden", active !== "clear");
  }

  function tileAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return "#";
    return level.map[ty][tx];
  }

  function isWallTile(tx, ty) {
    const ch = tileAt(tx, ty);
    return ch === "#" || ch === "P";
  }

  function isSolidStructure(tx, ty) {
    return tileAt(tx, ty) === "#";
  }

  function isSolidAt(x, y) {
    return isWallTile(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  function getObstacleRect(tx, ty) {
    const ch = tileAt(tx, ty);
    if (ch === "#") {
      return { x: tx * TILE, y: ty * TILE, w: TILE, h: TILE };
    }
    if (ch === "P") {
      // Matches the drawn marble column plinth (TILE - 12 square centered in tile)
      const inset = 6;
      return {
        x: tx * TILE + inset,
        y: ty * TILE + inset,
        w: TILE - inset * 2,
        h: TILE - inset * 2,
      };
    }
    return null;
  }

  function resolveCircleRect(entity, radius, rx, ry, rw, rh) {
    const closestX = Math.max(rx, Math.min(entity.x, rx + rw));
    const closestY = Math.max(ry, Math.min(entity.y, ry + rh));
    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq >= radius * radius) return false;

    if (distSq > 0.00001) {
      const dist = Math.sqrt(distSq);
      const overlap = radius - dist;
      entity.x += (dx / dist) * overlap;
      entity.y += (dy / dist) * overlap;
    } else {
      // Center is inside the obstacle rect: push out along the nearest face
      const leftPen = entity.x - rx;
      const rightPen = rx + rw - entity.x;
      const topPen = entity.y - ry;
      const botPen = ry + rh - entity.y;
      const minPen = Math.min(leftPen, rightPen, topPen, botPen);
      if (minPen === leftPen) entity.x = rx - radius;
      else if (minPen === rightPen) entity.x = rx + rw + radius;
      else if (minPen === topPen) entity.y = ry - radius;
      else entity.y = ry + rh + radius;
    }
    return true;
  }

  function resolveCircleWalls(entity, radius) {
    let hitAny = false;

    // Multi-pass resolution prevents corner pushes from clipping into adjacent obstacles
    for (let pass = 0; pass < 3; pass++) {
      let hitThisPass = false;
      const minTx = Math.floor((entity.x - radius) / TILE);
      const maxTx = Math.floor((entity.x + radius) / TILE);
      const minTy = Math.floor((entity.y - radius) / TILE);
      const maxTy = Math.floor((entity.y + radius) / TILE);

      for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          const rect = getObstacleRect(tx, ty);
          if (!rect) continue;
          if (resolveCircleRect(entity, radius, rect.x, rect.y, rect.w, rect.h)) {
            hitAny = true;
            hitThisPass = true;
          }
        }
      }
      if (!hitThisPass) break;
    }

    // Hard clamp inside outer museum boundary as a final invariant
    const minX = TILE + radius;
    const maxX = WIDTH - TILE - radius;
    const minY = TILE + radius;
    const maxY = HEIGHT - TILE - radius;
    if (entity.x < minX) { entity.x = minX; hitAny = true; }
    if (entity.x > maxX) { entity.x = maxX; hitAny = true; }
    if (entity.y < minY) { entity.y = minY; hitAny = true; }
    if (entity.y > maxY) { entity.y = maxY; hitAny = true; }

    return hitAny;
  }

  function moveWithCollision(entity, radius, dx, dy) {
    const totalDist = Math.hypot(dx, dy);
    const maxStep = 4; // Sub-step <= 4px prevents high-speed dash tunneling
    const steps = Math.max(1, Math.ceil(totalDist / maxStep));
    const stepX = dx / steps;
    const stepY = dy / steps;

    let hitX = false;
    let hitY = false;

    for (let i = 0; i < steps; i++) {
      if (stepX !== 0) {
        const prevX = entity.x;
        entity.x += stepX;
        if (resolveCircleWalls(entity, radius)) {
          // If net X progress was blocked, mark X collision
          if (Math.abs(entity.x - (prevX + stepX)) > 0.25) hitX = true;
        }
      }
      if (stepY !== 0) {
        const prevY = entity.y;
        entity.y += stepY;
        if (resolveCircleWalls(entity, radius)) {
          if (Math.abs(entity.y - (prevY + stepY)) > 0.25) hitY = true;
        }
      }
    }

    return { hitX, hitY };
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function castRay(ox, oy, angle, maxDist) {
    const step = 4; // Finer step for crisp shadows behind columns and doorway corners
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (let d = step; d <= maxDist; d += step) {
      const px = ox + cos * d;
      const py = oy + sin * d;
      if (isSolidAt(px, py)) {
        return { x: px, y: py, dist: d, hitWall: true };
      }
      // Smoke clouds block guard sightlines
      for (const s of smokeClouds) {
        if (Math.hypot(px - s.x, py - s.y) < s.radius * 0.85) {
          return { x: px, y: py, dist: d, hitWall: true };
        }
      }
    }
    return { x: ox + cos * maxDist, y: oy + sin * maxDist, dist: maxDist, hitWall: false };
  }

  function hasLineOfSight(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const ray = castRay(x1, y1, angle, dist);
    return !ray.hitWall || ray.dist >= dist - 8;
  }

  function spawnParticles(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 45 + Math.random() * 110;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
        size: 2.5 + Math.random() * 3,
        color,
      });
    }
  }

  function getGuidedStepInfo() {
    if (!level || !level.guided || !player) return null;
    const collected = artifacts.filter((a) => a.collected).length;
    const remaining = artifacts.filter((a) => !a.collected);
    const nearArtifact = remaining.some((a) => Math.hypot(player.x - a.x, player.y - a.y) < 75);

    if (collected === artifacts.length) {
      return {
        step: "STEP 4/4 · ESCAPE",
        text: "Slip to the glowing green EXIT door & hold [F]",
        color: "#6effcb",
      };
    }
    if (nearArtifact) {
      return {
        step: `STEP ${collected + 1}/4 · STEAL`,
        text: "Stand close or hold [F] to lift the glass case",
        color: "#ffd97d",
      };
    }
    if (collected === 0) {
      return {
        step: "STEP 1/4 · MOVE",
        text: "Follow the golden trail with WASD / Arrows",
        color: "#ffd97d",
      };
    }
    if (collected === 1) {
      return {
        step: "STEP 2/4 · STEALTH",
        text: "Use pillars for cover, [C] Sneak, or [Space] Smoke",
        color: "#ffbd5c",
      };
    }
    return {
      step: "STEP 3/4 · FINAL TARGET",
      text: `Grab ${remaining[0].name} to unlock the EXIT`,
      color: "#ffd97d",
    };
  }

  function updateBestDisplay() {
    if (!startBest) return;
    if (bestScore > 0) {
      startBest.textContent = `Best Heist Score: ${bestScore.toLocaleString()}`;
      startBest.classList.remove("hidden");
    } else {
      startBest.classList.add("hidden");
    }
  }

  function updateHud() {
    const collected = artifacts.filter((a) => a.collected).length;
    hudLevel.textContent = `${levelIndex + 1} / ${window.MUSEUM_LEVELS.length}`;
    hudLoot.textContent = `${collected} / ${artifacts.length}`;
    if (hudScore) {
      hudScore.textContent = (totalScore + wingScore).toLocaleString();
    }
    hudSmoke.textContent =
      player && player.smokeCharges > 0
        ? "● ".repeat(player.smokeCharges).trim()
        : "EMPTY";
    if (hudDash) {
      hudDash.textContent =
        player && player.dashCharges > 0
          ? "◆ ".repeat(player.dashCharges).trim()
          : "EMPTY";
    }
    const timeLimit = level && level.timeLimit ? level.timeLimit : 90;
    const timeLeft = Math.max(0, timeLimit - levelTime);
    hudTime.textContent = formatTime(timeLeft);
    hudTime.classList.toggle("warn", timeLeft <= 25 && timeLeft > 12);
    hudTime.classList.toggle("danger", timeLeft <= 12);

    if (hudAlarm && hudAlarmText) {
      hudAlarm.className = `alarm-pill ${alarmState}`;
      hudAlarmText.textContent =
        alarmState === "alarm"
          ? "ALARM!"
          : alarmState === "caution"
          ? "CAUTION"
          : "STEALTH";
    }

    const guided = getGuidedStepInfo();
    if (alarmState === "alarm") {
      statusTip.textContent = "ALARM ACTIVE! Break line of sight or drop smoke (Space)!";
    } else if (guided) {
      statusTip.textContent = `${guided.step}: ${guided.text}`;
    } else if (collected === artifacts.length) {
      statusTip.textContent = "EXIT unlocked! Head to the glowing green door.";
    } else if (switches.some((sw) => !sw.active)) {
      statusTip.textContent = "Step on the blue floor terminal to disable linked lasers.";
    } else {
      statusTip.textContent = "Collect all artifacts to unlock the EXIT door.";
    }
  }

  // ---------- Level Loading ----------
  function loadLevel(idx) {
    levelIndex = Math.max(0, Math.min(window.MUSEUM_LEVELS.length - 1, idx));
    level = window.MUSEUM_LEVELS[levelIndex];
    levelTime = 0;
    particles = [];
    smokeClouds = [];
    screenShake = 0;
    alarmState = "calm";
    alarmTimer = 0;
    alarmBeepTimer = 0;
    everAlarmed = false;
    exitOpenAnim = 0;
    exitProgress = 0;
    wingScore = 0;

    player = {
      x: level.spawn.x * TILE,
      y: level.spawn.y * TILE,
      vx: 0,
      vy: 0,
      radius: 13,
      angle: 0,
      targetAngle: 0,
      facing: "right",
      smokeCharges: level.smokeCharges,
      dashCharges: level.dashCharges !== undefined ? level.dashCharges : 2,
      stamina: 1,
      exhausted: false,
      dashTimer: 0,
      dashCooldown: 0,
      dashDir: { x: 1, y: 0 },
      stepTimer: 0,
      dustTimer: 0,
      moving: false,
      sprinting: false,
      sneaking: false,
    };

    partner = level.hasPartner
      ? {
          x: player.x - 18,
          y: player.y,
          radius: 11,
          angle: 0,
          moving: false,
          walkPhase: 0,
        }
      : null;

    artifacts = level.artifacts.map((a) => ({
      ...a,
      x: a.x * TILE,
      y: a.y * TILE,
      collected: false,
      stealProgress: 0, // 0..1
      stealing: false,
      bobOffset: Math.random() * Math.PI * 2,
    }));

    switches = (level.switches || []).map((sw) => ({
      ...sw,
      x: sw.x * TILE,
      y: sw.y * TILE,
      type: sw.type || "laser",
      label: sw.label || (sw.type === "alarm" ? "CLR" : "KEY"),
      active: false,
      cooldown: 0,
    }));

    chimes = (level.chimes || []).map((c) => ({
      x: c.x * TILE,
      y: c.y * TILE,
      usesLeft: c.uses !== undefined ? c.uses : (level.chimeUses !== undefined ? level.chimeUses : 1),
      cooldown: 0,
    }));

    soundWaves = [];

    lasers = (level.lasers || []).map((l) => ({
      ...l,
      x1: l.x1 * TILE,
      y1: l.y1 * TILE,
      x2: l.x2 * TILE,
      y2: l.y2 * TILE,
      active: true,
    }));

    guards = level.guards.map((g) => {
      const wp = g.waypoints.map((p) => ({
        x: p.x * TILE,
        y: p.y * TILE,
        pause: p.pause !== undefined ? p.pause : 0.25,
        scan: !!p.scan,
      }));
      const start = wp[0];
      const next = wp[1] || wp[0];
      const startAngle = Math.atan2(next.y - start.y, next.x - start.x);
      return {
        x: start.x,
        y: start.y,
        radius: 14,
        role: g.role || "patrol",
        patrolMode: g.patrolMode || "loop",
        scanAmount: g.scanAmount !== undefined ? g.scanAmount : 0.65,
        speed: g.speed,
        visionRange: g.visionRange,
        visionAngle: g.visionAngle,
        waypoints: wp,
        wpIndex: wp.length > 1 ? 1 : 0,
        wpDir: 1,
        angle: startAngle,
        baseScanAngle: startAngle,
        scanPhase: Math.random() * Math.PI * 2,
        scanning: false,
        alert: 0, // 0..1
        state: "patrol", // patrol | suspicious | alert
        seesPlayer: false,
        lastSeen: null,
        investigateTimer: 0,
        pauseTimer: 0,
      };
    });

    pauseLevelName.textContent = level.name;
    updateHud();
    showBanner(level.subtitle ? `${level.name} — ${level.subtitle}` : level.name, 2.5);
  }

  function startGame(idx = 0) {
    window.GameAudio.unlock();
    if (idx === 0) totalScore = 0;
    loadLevel(idx);
    mode = "playing";
    setOverlay(null);
  }

  function restartLevel() {
    window.GameAudio.unlock();
    loadLevel(levelIndex);
    mode = "playing";
    setOverlay(null);
  }

  function triggerCaught(reason) {
    if (mode !== "playing") return;
    mode = "caught";
    clearInputState();
    screenShake = 10;
    caughtReason.textContent = reason;
    const collected = artifacts.filter((a) => a.collected).length;
    if (caughtLoot) caughtLoot.textContent = `${collected} / ${artifacts.length}`;
    if (caughtScore) caughtScore.textContent = (totalScore + wingScore).toLocaleString();
    if (caughtTime) caughtTime.textContent = formatTime(levelTime);
    if (caughtWing) caughtWing.textContent = `${levelIndex + 1} / ${window.MUSEUM_LEVELS.length}`;
    window.GameAudio.caught();
    setOverlay("caught");
  }

  function triggerClear() {
    if (mode !== "playing") return;
    mode = "clear";
    clearInputState();
    window.GameAudio.win();

    const timeLimit = level && level.timeLimit ? level.timeLimit : 90;
    const timeLeft = Math.max(0, Math.floor(timeLimit - levelTime));
    const timeBonus = timeLeft * 10;
    const ghostBonus = !everAlarmed ? 400 : 0;
    const resourceBonus =
      (player ? player.smokeCharges : 0) * 100 +
      (player ? player.dashCharges : 0) * 50;

    const finalWingScore = wingScore + timeBonus + ghostBonus + resourceBonus;
    totalScore += finalWingScore;
    if (totalScore > bestScore) {
      bestScore = totalScore;
      localStorage.setItem("museum_heist_best", String(bestScore));
    }
    updateBestDisplay();

    const isLast = levelIndex === window.MUSEUM_LEVELS.length - 1;
    const ghostTag = !everAlarmed ? " · Ghost Bonus!" : "";
    clearEyebrow.textContent = (isLast ? "Heist Complete" : "Wing Cleared") + ghostTag;
    clearTitle.textContent = isLast ? "Master Thief!" : !everAlarmed ? "Ghost Getaway!" : "Clean Getaway!";
    if (clearScore) clearScore.textContent = finalWingScore.toLocaleString();
    if (clearTotal) clearTotal.textContent = totalScore.toLocaleString();
    clearTime.textContent = formatTime(levelTime);

    const parts = [`Time +${timeBonus}`];
    if (ghostBonus > 0) parts.push(`Ghost +${ghostBonus}`);
    if (resourceBonus > 0) parts.push(`Resources +${resourceBonus}`);
    if (clearBonus) clearBonus.textContent = parts.join("  ·  ");

    let stars = 1;
    if (levelTime <= level.parTime) stars = 3;
    else if (levelTime <= level.parTime * 1.45) stars = 2;
    clearRating.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);

    btnNext.textContent = isLast ? "Play Again" : "Next Wing";
    setOverlay("clear");
  }

  function dropSmoke() {
    if (mode !== "playing" || !player) return;
    if (player.smokeCharges <= 0) {
      showBanner("No smoke charges left!", 1.2);
      return;
    }
    player.smokeCharges--;
    smokeClouds.push({
      x: player.x,
      y: player.y,
      radius: 18,
      maxRadius: 68,
      life: 4.5,
      maxLife: 4.5,
    });
    spawnParticles(player.x, player.y, "#c9e2ff", 16);
    window.GameAudio.smoke();
    showBanner("Smoke deployed!", 1.2);
    updateHud();
  }

  function togglePause() {
    if (mode === "playing") {
      mode = "paused";
      clearInputState();
      setOverlay("pause");
    } else if (mode === "paused") {
      mode = "playing";
      setOverlay(null);
      lastFrame = performance.now();
    }
  }

  function triggerDash() {
    if (mode !== "playing" || !player || player.dashCooldown > 0 || player.dashTimer > 0) return;
    if (player.dashCharges <= 0) {
      showBanner("No dashes remaining!", 1.2);
      return;
    }
    player.dashCharges--;
    const activeDir = directionStack[directionStack.length - 1] || player.facing;
    const vec = DIR_VECTORS[activeDir];
    player.dashDir = { x: vec.x, y: vec.y };
    player.facing = activeDir;
    player.targetAngle = vec.angle;
    player.dashTimer = 0.16;
    player.dashCooldown = 1.6;
    spawnParticles(player.x, player.y, "#e5d5b0", 10);
    window.GameAudio.switchToggle();
    updateHud();
  }

  // ---------- Input ----------
  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)
    ) {
      e.preventDefault();
    }
    keys[code] = true;

    const dir = DIR_MAP[code];
    if (dir && !e.repeat) {
      pushDirection(dir);
    }

    if (code === "Space" && mode === "playing" && !e.repeat) {
      dropSmoke();
    } else if (code === "KeyE" && mode === "playing" && !e.repeat) {
      triggerDash();
    } else if ((code === "KeyP" || code === "Escape") && !e.repeat) {
      if (mode === "playing" || mode === "paused") togglePause();
    } else if (code === "KeyR" && !e.repeat) {
      if (mode === "playing" || mode === "caught" || mode === "paused") {
        restartLevel();
      }
    } else if (code === "KeyM" && !e.repeat) {
      const m = window.GameAudio.toggleMute();
      btnMute.textContent = m ? "🔇" : "🔊";
    } else if (code === "Enter" && !e.repeat) {
      if (mode === "menu") startGame(0);
      else if (mode === "caught") restartLevel();
      else if (mode === "clear") {
        const nextIdx =
          levelIndex + 1 < window.MUSEUM_LEVELS.length ? levelIndex + 1 : 0;
        startGame(nextIdx);
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    const code = e.code;
    keys[code] = false;
    const dir = DIR_MAP[code];
    if (dir) removeDirectionIfReleased(dir);
  });

  window.addEventListener("blur", clearInputState);

  // Buttons
  document.getElementById("btn-start").addEventListener("click", () => startGame(0));
  document.getElementById("btn-resume").addEventListener("click", togglePause);
  document.getElementById("btn-pause-restart").addEventListener("click", restartLevel);
  document.getElementById("btn-retry").addEventListener("click", restartLevel);
  document.getElementById("btn-restart-all").addEventListener("click", () => startGame(0));
  document.getElementById("btn-clear-replay").addEventListener("click", restartLevel);
  document.getElementById("btn-next").addEventListener("click", () => {
    const nextIdx =
      levelIndex + 1 < window.MUSEUM_LEVELS.length ? levelIndex + 1 : 0;
    startGame(nextIdx);
  });
  document.getElementById("btn-restart").addEventListener("click", () => {
    if (mode !== "menu") restartLevel();
  });
  document.getElementById("btn-pause").addEventListener("click", () => {
    if (mode === "playing" || mode === "paused") togglePause();
  });
  btnMute.addEventListener("click", () => {
    const m = window.GameAudio.toggleMute();
    btnMute.textContent = m ? "🔇" : "🔊";
  });

  // ---------- Update ----------
  function update(dt) {
    elapsed += dt;

    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) banner.classList.add("hidden");
    }

    if (screenShake > 0) {
      screenShake = Math.max(0, screenShake - dt * 28);
    }

    if (mode !== "playing") return;

    levelTime += dt;
    const timeLimit = level && level.timeLimit ? level.timeLimit : 90;
    if (levelTime >= timeLimit) {
      triggerCaught("Time expired — museum sealed on lockdown!");
      return;
    }

    // 1. Player 4-direction movement (last-key priority, smooth accel/decel, dash, sneak)
    if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);

    const activeDir = directionStack[directionStack.length - 1] || null;
    const sneaking = !!(keys["KeyC"] || keys["ControlLeft"] || keys["ControlRight"]);
    if (player.exhausted && player.stamina >= 0.32) {
      player.exhausted = false;
    }
    const sprinting =
      !sneaking &&
      !player.exhausted &&
      !!(keys["ShiftLeft"] || keys["ShiftRight"]) &&
      player.stamina > 0.02;

    let targetVx = 0;
    let targetVy = 0;

    if (player.dashTimer > 0) {
      player.dashTimer = Math.max(0, player.dashTimer - dt);
      const dashSpeed = 360;
      targetVx = player.dashDir.x * dashSpeed;
      targetVy = player.dashDir.y * dashSpeed;
      player.vx = targetVx;
      player.vy = targetVy;
      player.moving = true;
      player.sprinting = true;
      player.sneaking = false;
      player.dustTimer += dt;
      if (player.dustTimer >= 0.04) {
        player.dustTimer = 0;
        spawnParticles(player.x, player.y, "#d9ccb4", 2);
      }
    } else if (activeDir) {
      const vec = DIR_VECTORS[activeDir];
      const speed = sneaking ? 88 : sprinting ? 215 : 150;
      targetVx = vec.x * speed;
      targetVy = vec.y * speed;
      player.facing = activeDir;
      player.targetAngle = vec.angle;
      player.moving = true;
      player.sprinting = sprinting;
      player.sneaking = sneaking;

      const accel = 16;
      player.vx += (targetVx - player.vx) * Math.min(1, dt * accel);
      player.vy += (targetVy - player.vy) * Math.min(1, dt * accel);

      if (sprinting) {
        player.stamina = Math.max(0, player.stamina - dt * 0.65);
        if (player.stamina <= 0.01) {
          player.exhausted = true;
        }
        player.dustTimer += dt;
        if (player.dustTimer >= 0.09) {
          player.dustTimer = 0;
          spawnParticles(player.x, player.y, "rgba(215,205,188,0.8)", 1);
        }
      } else {
        player.stamina = Math.min(1, player.stamina + dt * 0.24);
      }
      player.stepTimer += dt * (sneaking ? 0.65 : sprinting ? 1.55 : 1);
    } else {
      player.moving = false;
      player.sprinting = false;
      player.sneaking = sneaking;
      const decel = 18;
      player.vx *= Math.max(0, 1 - dt * decel);
      player.vy *= Math.max(0, 1 - dt * decel);
      if (Math.abs(player.vx) < 2) player.vx = 0;
      if (Math.abs(player.vy) < 2) player.vy = 0;
      player.stamina = Math.min(1, player.stamina + dt * 0.34);
    }

    // Smooth cardinal rotation
    let angDiff = player.targetAngle - player.angle;
    while (angDiff > Math.PI) angDiff -= Math.PI * 2;
    while (angDiff < -Math.PI) angDiff += Math.PI * 2;
    player.angle += angDiff * Math.min(1, dt * 18);

    // Move with swept sub-stepped collision to prevent clipping/tunneling through walls & columns
    const col = moveWithCollision(player, player.radius, player.vx * dt, player.vy * dt);
    if (col.hitX) player.vx = 0;
    if (col.hitY) player.vy = 0;
    if (player.dashTimer > 0 && (col.hitX || col.hitY)) {
      player.dashTimer = 0;
    }

    // 1b. Attached non-playable partner follows smoothly behind player (Wing 3 Duo Heist)
    if (partner) {
      const followDist = 25;
      const dx = player.x - partner.x;
      const dy = player.y - partner.y;
      const dist = Math.hypot(dx, dy);
      if (dist > followDist) {
        const pull = Math.min(dist - followDist, (player.sprinting ? 235 : 175) * dt + (dist - followDist) * Math.min(1, dt * 8));
        const mx = (dx / dist) * pull;
        const my = (dy / dist) * pull;
        moveWithCollision(partner, partner.radius, mx, my);
        const targetAng = Math.atan2(dy, dx);
        let ad = targetAng - partner.angle;
        while (ad > Math.PI) ad -= Math.PI * 2;
        while (ad < -Math.PI) ad += Math.PI * 2;
        partner.angle += ad * Math.min(1, dt * 12);
        partner.moving = true;
        partner.walkPhase += dt * (player.sprinting ? 1.45 : 1.0);
      } else {
        partner.moving = false;
      }
    }

    // 2. Smoke clouds
    for (let i = smokeClouds.length - 1; i >= 0; i--) {
      const s = smokeClouds[i];
      s.life -= dt;
      s.radius += (s.maxRadius - s.radius) * Math.min(1, dt * 6);
      if (s.life <= 0) smokeClouds.splice(i, 1);
    }

    // 3. Interactive switches & terminals (laser keys & alarm override consoles)
    for (const sw of switches) {
      if (sw.cooldown > 0) sw.cooldown = Math.max(0, sw.cooldown - dt);
      const near = Math.hypot(player.x - sw.x, player.y - sw.y) < 30;
      const triggerPressed = near && !!(keys["KeyF"]);
      if (sw.type === "alarm") {
        if (sw.cooldown <= 0 && (near && (alarmState !== "calm" || triggerPressed))) {
          sw.cooldown = 3.0;
          alarmState = "calm";
          alarmTimer = 0;
          alarmBeepTimer = 0;
          for (const g of guards) {
            g.alert = 0;
            g.state = "patrol";
            g.lastSeen = null;
            g.investigateTimer = 0;
          }
          spawnParticles(sw.x, sw.y, "#6effcb", 20);
          window.GameAudio.alarmClear();
          showBanner("Security Override: Alarm cleared!", 1.9);
        }
      } else if (!sw.active && (Math.hypot(player.x - sw.x, player.y - sw.y) < 25 || triggerPressed)) {
        sw.active = true;
        spawnParticles(sw.x, sw.y, "#68d8ff", 18);
        window.GameAudio.switchToggle();
        showBanner("Linked laser disabled!", 1.8);
      }
    }

    // 3b. Interactive bronze distraction chimes (strict limited rings per chime)
    for (const c of chimes) {
      if (c.cooldown > 0) c.cooldown = Math.max(0, c.cooldown - dt);
      const near = Math.hypot(player.x - c.x, player.y - c.y) < 38;
      if (c.cooldown <= 0 && near && keys["KeyF"]) {
        if (c.usesLeft <= 0) {
          c.cooldown = 1.2;
          showBanner("Chime depleted!", 1.2);
          continue;
        }
        c.usesLeft--;
        c.cooldown = 5.0;
        soundWaves.push({ x: c.x, y: c.y, radius: 10, maxRadius: 230, life: 0.9, maxLife: 0.9 });
        spawnParticles(c.x, c.y, "#ffd97d", 14);
        window.GameAudio.unlockExit();
        showBanner("Chime rung! Guard distracted!", 1.6);

        // Lure nearest patrolling/suspicious guard to investigate the chime
        let nearest = null;
        let bestD = 260;
        for (const g of guards) {
          if (g.state === "alert") continue;
          const d = Math.hypot(g.x - c.x, g.y - c.y);
          if (d < bestD) {
            bestD = d;
            nearest = g;
          }
        }
        if (nearest) {
          nearest.state = "suspicious";
          nearest.alert = Math.max(nearest.alert, 0.35);
          nearest.lastSeen = { x: c.x, y: c.y };
          nearest.investigateTimer = 3.2;
          nearest.pauseTimer = 0;
        }
      }
    }

    // Update sound wave ripples
    for (let i = soundWaves.length - 1; i >= 0; i--) {
      const w = soundWaves[i];
      w.life -= dt;
      w.radius += (w.maxRadius - w.radius) * Math.min(1, dt * 6);
      if (w.life <= 0) soundWaves.splice(i, 1);
    }

    // 4. Lasers
    for (const l of lasers) {
      if (l.switchId) {
        const sw = switches.find((s) => s.id === l.switchId);
        l.active = !sw || !sw.active;
      } else if (l.period > 0) {
        const phase = ((levelTime + l.offset) % l.period) / l.period;
        l.active = phase < l.duty;
      } else {
        l.active = true;
      }

      if (l.active) {
        const d = distToSegment(player.x, player.y, l.x1, l.y1, l.x2, l.y2);
        if (d < player.radius - 2) {
          triggerCaught("Tripped a security laser!");
          return;
        }
      }
    }

    // 5. Target artifact stealing mechanism (stand close or hold F for fast steal)
    let prevRemaining = artifacts.filter((a) => !a.collected).length;
    const fastStealHeld = !!(keys["KeyF"]);
    for (const a of artifacts) {
      if (a.collected) {
        a.stealing = false;
        continue;
      }
      const distToArt = Math.hypot(player.x - a.x, player.y - a.y);
      if (distToArt < 44) {
        a.stealing = true;
        const rate = fastStealHeld ? 1.55 : 0.92; // ~0.65s holding F, ~1.1s standing close
        a.stealProgress = Math.min(1, a.stealProgress + dt * rate);

        // Occasional subtle sparkle tick while lifting the glass case
        if (Math.random() < dt * (fastStealHeld ? 10 : 6)) {
          spawnParticles(a.x + (Math.random() - 0.5) * 18, a.y + (Math.random() - 0.5) * 18, "#fff2c2", 1);
        }

        if (a.stealProgress >= 1) {
          a.collected = true;
          a.stealing = false;
          a.stealProgress = 1;
          const pts = a.kind === "necklace" ? 1000 : 500;
          wingScore += pts;
          spawnParticles(a.x, a.y, a.color, 22);
          spawnParticles(a.x, a.y, "#d8f3ff", 12); // glass case shimmer burst
          window.GameAudio.pickup();
          const left = artifacts.filter((item) => !item.collected).length;
          if (left > 0) {
            showBanner(`Stole ${a.name}! +${pts} pts`, 1.7);
          }
        }
      } else {
        a.stealing = false;
        // Gentle progress decay if you step away to dodge a guard
        a.stealProgress = Math.max(0, a.stealProgress - dt * 0.5);
      }
    }
    const remaining = artifacts.filter((a) => !a.collected).length;
    if (prevRemaining > 0 && remaining === 0) {
      window.GameAudio.unlockExit();
      spawnParticles(level.exit.x * TILE, level.exit.y * TILE, "#4effbe", 26);
      showBanner("All targets secured! Escape through the EXIT!", 2.5);
    }

    // 6. Enhanced Exit Door & Extraction Zone
    const ex = level.exit.x * TILE;
    const ey = level.exit.y * TILE;
    if (remaining === 0) {
      exitOpenAnim = Math.min(1, exitOpenAnim + dt * 2.2);
      const distToExit = Math.hypot(player.x - ex, player.y - ey);
      if (distToExit < 36) {
        const extractRate = fastStealHeld ? 2.25 : 1.35; // ~0.45s holding F, ~0.75s standing in zone
        exitProgress = Math.min(1, exitProgress + dt * extractRate);
        if (Math.random() < dt * 12) {
          spawnParticles(ex + (Math.random() - 0.5) * 26, ey + (Math.random() - 0.5) * 26, "#6effcb", 1);
        }
        if (exitProgress >= 1) {
          spawnParticles(ex, ey, "#6effcb", 28);
          triggerClear();
          return;
        }
      } else {
        exitProgress = Math.max(0, exitProgress - dt * 0.9);
      }
    } else {
      exitOpenAnim = Math.max(0, exitOpenAnim - dt * 2);
      exitProgress = 0;
    }

    // 7. Guards AI + vision (checks player AND attached partner in duo levels)
    const playerHiddenInSmoke = smokeClouds.some(
      (s) => Math.hypot(player.x - s.x, player.y - s.y) < s.radius * 0.72
    );
    const partnerHiddenInSmoke = partner
      ? smokeClouds.some(
          (s) => Math.hypot(partner.x - s.x, partner.y - s.y) < s.radius * 0.72
        )
      : true;

    for (const g of guards) {
      // Check sight (vision cone + line of sight) against player (and partner if present)
      const dx = player.x - g.x;
      const dy = player.y - g.y;
      const dist = Math.hypot(dx, dy);
      let seesPlayer = false;
      let hearsPlayer = false;
      let spottedTarget = { x: player.x, y: player.y };

      if (!playerHiddenInSmoke && dist < g.visionRange) {
        const angToPlayer = Math.atan2(dy, dx);
        let diff = angToPlayer - g.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= g.visionAngle * 0.5) {
          if (hasLineOfSight(g.x, g.y, player.x, player.y)) {
            seesPlayer = true;
          }
        }
      }

      // Attached partner can also be spotted if left dangling inside a guard's cone!
      if (!seesPlayer && partner && !partnerHiddenInSmoke) {
        const pdx = partner.x - g.x;
        const pdy = partner.y - g.y;
        const pdist = Math.hypot(pdx, pdy);
        if (pdist < g.visionRange * 0.92) {
          const angToP = Math.atan2(pdy, pdx);
          let pdiff = angToP - g.angle;
          while (pdiff > Math.PI) pdiff -= Math.PI * 2;
          while (pdiff < -Math.PI) pdiff += Math.PI * 2;
          if (Math.abs(pdiff) <= g.visionAngle * 0.48) {
            if (hasLineOfSight(g.x, g.y, partner.x, partner.y)) {
              seesPlayer = true;
              spottedTarget = { x: partner.x, y: partner.y };
            }
          }
        }
      }

      // Guards hear sprinting footsteps close behind them (even outside the vision cone)
      if (!seesPlayer && !playerHiddenInSmoke && player.sprinting && dist < 56) {
        if (hasLineOfSight(g.x, g.y, player.x, player.y)) {
          hearsPlayer = true;
        }
      }

      g.seesPlayer = seesPlayer;

      if (seesPlayer) {
        const wasCalm = g.state === "patrol";
        g.lastSeen = spottedTarget;
        g.investigateTimer = 2.2;

        // Distance + posture detection rate (sneaking slows detection, sprinting speeds it up)
        const baseRate = dist < g.visionRange * 0.45 ? 3.1 : dist < g.visionRange * 0.78 ? 1.85 : 1.05;
        const postureMult = player.sneaking ? 0.55 : player.sprinting ? 1.4 : 1.0;
        g.alert = Math.min(1, g.alert + dt * baseRate * postureMult);
        g.state = g.alert >= 0.65 ? "alert" : "suspicious";
        if (wasCalm) window.GameAudio.suspicious();
      } else if (hearsPlayer) {
        const wasCalm = g.state === "patrol";
        g.lastSeen = { x: player.x, y: player.y };
        g.investigateTimer = 2.0;
        g.alert = Math.max(g.alert, Math.min(0.62, g.alert + dt * 1.6));
        g.state = "suspicious";
        if (wasCalm) window.GameAudio.suspicious();
      } else if (g.state !== "patrol") {
        // Hold alert slightly while investigating the last seen position
        if (g.investigateTimer > 0) {
          g.investigateTimer -= dt;
        } else {
          g.alert = Math.max(0, g.alert - dt * 0.42);
          if (g.alert <= 0.04) {
            g.state = "patrol";
            g.lastSeen = null;
          } else if (g.alert < 0.6) {
            g.state = "suspicious";
          }
        }
      }

      // Movement
      let target = null;
      let moveSpeed = g.speed;
      if (g.state === "alert" && g.lastSeen) {
        target = g.lastSeen;
        moveSpeed = g.speed * 1.42;
      } else if (g.state === "suspicious" && g.lastSeen) {
        target = g.lastSeen;
        moveSpeed = g.speed * 0.72;
      } else {
        target = g.waypoints[g.wpIndex];
      }

      if (g.pauseTimer > 0 && g.state === "patrol") {
        g.pauseTimer -= dt;
        // Look-around flashlight sweep when paused at a scan waypoint
        if (g.scanning) {
          g.scanPhase += dt * 3.1;
          const desiredScan = g.baseScanAngle + Math.sin(g.scanPhase) * g.scanAmount;
          let sdiff = desiredScan - g.angle;
          while (sdiff > Math.PI) sdiff -= Math.PI * 2;
          while (sdiff < -Math.PI) sdiff += Math.PI * 2;
          g.angle += sdiff * Math.min(1, dt * 8);
        }
      } else if (target) {
        g.scanning = false;
        const tx = target.x - g.x;
        const ty = target.y - g.y;
        const td = Math.hypot(tx, ty);
        if (td < 8) {
          if (g.state === "patrol") {
            const arrived = g.waypoints[g.wpIndex];
            if (g.waypoints.length > 1) {
              if (g.patrolMode === "pingpong") {
                if (g.wpIndex === g.waypoints.length - 1) g.wpDir = -1;
                else if (g.wpIndex === 0) g.wpDir = 1;
                g.wpIndex += g.wpDir;
              } else {
                g.wpIndex = (g.wpIndex + 1) % g.waypoints.length;
              }
            }
            g.pauseTimer = arrived.pause;
            g.scanning = arrived.scan;
            g.baseScanAngle = g.angle;
            g.scanPhase = 0;
          } else {
            // Reached last seen position: sweep flashlight looking for the thief
            g.scanPhase += dt * 3.8;
            const desiredScan = g.angle + Math.sin(g.scanPhase) * 0.08;
            g.angle = desiredScan;
          }
        } else {
          const desiredAngle = Math.atan2(ty, tx);
          let adiff = desiredAngle - g.angle;
          while (adiff > Math.PI) adiff -= Math.PI * 2;
          while (adiff < -Math.PI) adiff += Math.PI * 2;
          g.angle += adiff * Math.min(1, dt * (g.state === "patrol" ? 6.5 : 10));
          moveWithCollision(
            g,
            g.radius,
            (tx / td) * moveSpeed * dt,
            (ty / td) * moveSpeed * dt
          );
        }
      }

      // Touch or full alert catches player
      if (Math.hypot(player.x - g.x, player.y - g.y) < player.radius + g.radius - 2) {
        triggerCaught("Caught by a patrolling guard!");
        return;
      }
      if (g.alert >= 1 && seesPlayer && dist < 130) {
        triggerCaught("Spotted in a guard's spotlight!");
        return;
      }
    }

    // 7b. Update global stealth alarm state
    const anyAlert = guards.some((g) => g.state === "alert");
    const anySuspicious = guards.some((g) => g.state === "suspicious");
    const prevAlarm = alarmState;

    if (anyAlert) {
      alarmState = "alarm";
      everAlarmed = true;
      alarmTimer = Math.max(alarmTimer, 4.5);
    } else if (alarmTimer > 0) {
      alarmTimer = Math.max(0, alarmTimer - dt);
      alarmState = alarmTimer > 0 ? "alarm" : anySuspicious ? "caution" : "calm";
    } else if (anySuspicious) {
      alarmState = "caution";
    } else {
      alarmState = "calm";
    }

    if (alarmState === "alarm") {
      if (prevAlarm !== "alarm") {
        showBanner("Security Alarm Triggered!", 1.8);
      }
      alarmBeepTimer -= dt;
      if (alarmBeepTimer <= 0) {
        alarmBeepTimer = 0.72;
        window.GameAudio.alarmPulse();
      }
    } else {
      alarmBeepTimer = 0;
      if (prevAlarm === "alarm" && alarmState === "calm") {
        window.GameAudio.alarmClear();
        showBanner("Alarm cleared — stay hidden!", 1.6);
      }
    }

    // 8. Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.life <= 0) particles.splice(i, 1);
    }

    updateHud();
  }

  // ---------- Render ----------
  function tileHash(x, y) {
    return ((x * 37 + y * 91) ^ (x * 13)) >>> 0;
  }

  function drawPaintingOnWall(px, py, hash) {
    const palettes = [
      ["#2e4d6b", "#e8c26d", "#d96b52"],
      ["#3a5a40", "#d4a373", "#faedcd"],
      ["#5c2c44", "#e5b95c", "#f4d6cc"],
      ["#283655", "#7bdff2", "#ffd166"],
    ];
    const pal = palettes[hash % palettes.length];
    const fx = px + 11;
    const fy = py + 23;
    const fw = 26;
    const fh = 16;

    // Warm gallery spotlight cast down onto the painting and floor
    const spot = ctx.createRadialGradient(px + TILE / 2, py + TILE + 6, 3, px + TILE / 2, py + TILE + 8, 34);
    spot.addColorStop(0, "rgba(255, 224, 150, 0.28)");
    spot.addColorStop(1, "rgba(255, 224, 150, 0)");
    ctx.fillStyle = spot;
    ctx.beginPath();
    ctx.arc(px + TILE / 2, py + TILE + 8, 34, 0, Math.PI * 2);
    ctx.fill();

    // Brass lamp above painting
    ctx.fillStyle = "#d9b15f";
    ctx.fillRect(px + 18, py + 19, 12, 2.5);

    // Gold frame
    ctx.fillStyle = "#c99b42";
    ctx.fillRect(fx - 2, fy - 2, fw + 4, fh + 4);
    ctx.fillStyle = "#6e4e18";
    ctx.fillRect(fx - 1, fy - 1, fw + 2, fh + 2);

    // Canvas art
    ctx.fillStyle = pal[0];
    ctx.fillRect(fx, fy, fw, fh);
    if (hash % 3 === 0) {
      // Landscape motif
      ctx.fillStyle = pal[1];
      ctx.beginPath();
      ctx.arc(fx + 19, fy + 5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal[2];
      ctx.beginPath();
      ctx.moveTo(fx, fy + fh);
      ctx.lineTo(fx + 9, fy + 7);
      ctx.lineTo(fx + 17, fy + 12);
      ctx.lineTo(fx + fw, fy + 6);
      ctx.lineTo(fx + fw, fy + fh);
      ctx.closePath();
      ctx.fill();
    } else if (hash % 3 === 1) {
      // Abstract geometric
      ctx.fillStyle = pal[1];
      ctx.fillRect(fx + 3, fy + 3, 8, 10);
      ctx.fillStyle = pal[2];
      ctx.beginPath();
      ctx.arc(fx + 18, fy + 8, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Classic bust / arch silhouette
      ctx.fillStyle = pal[2];
      ctx.fillRect(fx + 6, fy + 2, 14, 12);
      ctx.fillStyle = pal[1];
      ctx.beginPath();
      ctx.arc(fx + 13, fy + 7, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(fx + 9, fy + 10, 8, 4);
    }
  }

  function drawSconce(px, py) {
    const cx = px + TILE / 2;
    const cy = py + 29;
    const glow = ctx.createRadialGradient(cx, cy + 4, 2, cx, cy + 8, 30);
    glow.addColorStop(0, "rgba(255, 222, 140, 0.32)");
    glow.addColorStop(1, "rgba(255, 222, 140, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy + 8, 30, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#c99b42";
    ctx.fillRect(cx - 2, cy - 2, 4, 6);
    ctx.fillStyle = "#fff1c2";
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawColumn(px, py) {
    const cx = px + TILE / 2;
    const cy = py + TILE / 2;

    // Ground drop shadow
    ctx.fillStyle = "rgba(12, 15, 24, 0.28)";
    ctx.beginPath();
    ctx.ellipse(cx + 5, cy + 7, 19, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    // Square marble plinth base
    ctx.fillStyle = "#8a8275";
    ctx.fillRect(px + 6, py + 6, TILE - 12, TILE - 12);
    ctx.strokeStyle = "#5c564d";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 6.5, py + 6.5, TILE - 13, TILE - 13);

    // Fluted column body
    const grad = ctx.createRadialGradient(cx - 5, cy - 6, 2, cx, cy, 18);
    grad.addColorStop(0, "#f5efe2");
    grad.addColorStop(0.55, "#d8cfbe");
    grad.addColorStop(1, "#9a907f");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 15.5, 0, Math.PI * 2);
    ctx.fill();

    // Brass collar ring
    ctx.strokeStyle = "#b88a3d";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 11.5, 0, Math.PI * 2);
    ctx.stroke();

    // Top cap medallion
    ctx.fillStyle = "#e6dece";
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFloorAndWalls() {
    // Pass 1: Floors & carpets
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const px = x * TILE;
        const py = y * TILE;
        const ch = tileAt(x, y);

        if (ch === "#") continue;

        if (ch === ",") {
          // Velvet crimson corridor carpet
          const alt = (x + y) % 2 === 0;
          ctx.fillStyle = alt ? "#7a2333" : "#731f2f";
          ctx.fillRect(px, py, TILE, TILE);

          // Subtle woven diamond motif in center
          ctx.strokeStyle = "rgba(232, 188, 102, 0.14)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px + TILE / 2, py + 12);
          ctx.lineTo(px + TILE - 12, py + TILE / 2);
          ctx.lineTo(px + TILE / 2, py + TILE - 12);
          ctx.lineTo(px + 12, py + TILE / 2);
          ctx.closePath();
          ctx.stroke();

          // Gold woven runner border along edges meeting non-carpet tiles
          const topDiff = tileAt(x, y - 1) !== ",";
          const botDiff = tileAt(x, y + 1) !== ",";
          const leftDiff = tileAt(x - 1, y) !== ",";
          const rightDiff = tileAt(x + 1, y) !== ",";
          ctx.fillStyle = "#cfa14e";
          if (topDiff && !isSolidStructure(x, y - 1)) ctx.fillRect(px, py, TILE, 3);
          if (botDiff && !isSolidStructure(x, y + 1)) ctx.fillRect(px, py + TILE - 3, TILE, 3);
          if (leftDiff && !isSolidStructure(x - 1, y)) ctx.fillRect(px, py, 3, TILE);
          if (rightDiff && !isSolidStructure(x + 1, y)) ctx.fillRect(px + TILE - 3, py, 3, TILE);
          // Thin inner gold line when adjacent to walls too
          ctx.fillStyle = "rgba(229, 185, 92, 0.55)";
          if (topDiff && isSolidStructure(x, y - 1)) ctx.fillRect(px, py + 3, TILE, 1.5);
          if (botDiff && isSolidStructure(x, y + 1)) ctx.fillRect(px, py + TILE - 4.5, TILE, 1.5);
          if (leftDiff && isSolidStructure(x - 1, y)) ctx.fillRect(px + 3, py, 1.5, TILE);
          if (rightDiff && isSolidStructure(x + 1, y)) ctx.fillRect(px + TILE - 4.5, py, 1.5, TILE);
        } else if (ch === ":") {
          // Warm gallery hardwood parquet
          ctx.fillStyle = (x + y) % 2 === 0 ? "#b89062" : "#ae8659";
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = "rgba(65, 42, 20, 0.16)";
          for (let p = 8; p < TILE; p += 12) {
            ctx.fillRect(px, py + p, TILE, 1);
          }
          ctx.strokeStyle = "rgba(65, 42, 20, 0.14)";
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
        } else if (ch === "v") {
          // Brushed slate reinforced vault floor
          const alt = (x + y) % 2 === 0;
          ctx.fillStyle = alt ? "#7f8a99" : "#758090";
          ctx.fillRect(px, py, TILE, TILE);
          ctx.strokeStyle = "rgba(32, 40, 52, 0.25)";
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
          // Corner rivets
          ctx.fillStyle = "rgba(220, 230, 242, 0.35)";
          ctx.fillRect(px + 4, py + 4, 2, 2);
          ctx.fillRect(px + TILE - 6, py + 4, 2, 2);
          ctx.fillRect(px + 4, py + TILE - 6, 2, 2);
          ctx.fillRect(px + TILE - 6, py + TILE - 6, 2, 2);
        } else {
          // Classic light marble lobby/atrium (also base beneath pillars)
          const checker = (x + y) % 2 === 0;
          ctx.fillStyle = checker ? "#dbd4c5" : "#d0c8b7";
          ctx.fillRect(px, py, TILE, TILE);
          // Subtle diagonal marble vein
          ctx.strokeStyle = "rgba(120, 110, 95, 0.11)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(px + ((x * 7) % 16), py + 4);
          ctx.lineTo(px + TILE - ((y * 5) % 14), py + TILE - 6);
          ctx.stroke();
          ctx.strokeStyle = "rgba(70, 62, 50, 0.10)";
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
        }

        // Soft cast drop shadow from walls above or to the left
        if (isSolidStructure(x, y - 1)) {
          const sGrad = ctx.createLinearGradient(px, py, px, py + 16);
          sGrad.addColorStop(0, "rgba(10, 14, 22, 0.34)");
          sGrad.addColorStop(1, "rgba(10, 14, 22, 0)");
          ctx.fillStyle = sGrad;
          ctx.fillRect(px, py, TILE, 16);
        }
        if (isSolidStructure(x - 1, y)) {
          const sGrad = ctx.createLinearGradient(px, py, px + 10, py);
          sGrad.addColorStop(0, "rgba(10, 14, 22, 0.22)");
          sGrad.addColorStop(1, "rgba(10, 14, 22, 0)");
          ctx.fillStyle = sGrad;
          ctx.fillRect(px, py, 10, TILE);
        }
      }
    }

    // Pass 2: Subtle inlaid room labels on the floor
    if (level.rooms) {
      ctx.save();
      ctx.font = "bold 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const r of level.rooms) {
        const rx = r.x * TILE;
        const ry = r.y * TILE;
        ctx.fillStyle = "rgba(255, 245, 220, 0.26)";
        ctx.fillText(r.label, rx, ry);
      }
      ctx.restore();
    }

    // Pass 3: 2.5D architectural walls and marble columns
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const px = x * TILE;
        const py = y * TILE;
        const ch = tileAt(x, y);

        if (ch === "P") {
          drawColumn(px, py);
          continue;
        }
        if (ch !== "#") continue;

        const floorBelow = !isSolidStructure(x, y + 1);
        const wallAbove = isSolidStructure(x, y - 1);
        const wallLeft = isSolidStructure(x - 1, y);
        const wallRight = isSolidStructure(x + 1, y);

        // Wall top cornice cap
        ctx.fillStyle = "#1c2333";
        ctx.fillRect(px, py, TILE, TILE);

        // Raised interior crown molding panel on top face
        const insetTop = wallAbove ? 0 : 4;
        const insetBot = floorBelow ? 26 : wallBelowInset(x, y);
        const insetLeft = wallLeft ? 0 : 4;
        const insetRight = wallRight ? 0 : 4;
        ctx.fillStyle = "#263046";
        ctx.fillRect(
          px + insetLeft,
          py + insetTop,
          TILE - insetLeft - insetRight,
          TILE - insetTop - insetBot
        );

        // Outer stone rim edges where wall meets open air
        ctx.fillStyle = "#485673";
        if (!wallAbove) ctx.fillRect(px, py, TILE, 3);
        if (!wallLeft) ctx.fillRect(px, py, 3, TILE);
        if (!wallRight) ctx.fillRect(px + TILE - 3, py, 3, TILE);

        // 2.5D vertical front face when looking south into a room/corridor
        if (floorBelow) {
          ctx.fillStyle = "#313c54";
          ctx.fillRect(px, py + 20, TILE, TILE - 20);
          // Brass dado trim stripe
          ctx.fillStyle = "#b58b3d";
          ctx.fillRect(px, py + 20, TILE, 2);
          // Baseboard molding
          ctx.fillStyle = "#1a202e";
          ctx.fillRect(px, py + TILE - 5, TILE, 5);
          ctx.fillStyle = "#6c7a96";
          ctx.fillRect(px, py + TILE - 6, TILE, 1);

          // Deterministically mount framed gallery paintings or sconces on interior south faces
          if (y < ROWS - 1) {
            const h = tileHash(x, y);
            const isInteriorWall = y >= 0 && x > 0 && x < COLS - 1;
            if (isInteriorWall && h % 5 === 1) {
              drawPaintingOnWall(px, py, h);
            } else if (isInteriorWall && h % 7 === 3) {
              drawSconce(px, py);
            }
          }
        }
      }
    }
  }

  function wallBelowInset(x, y) {
    return isSolidStructure(x, y + 1) ? 0 : 4;
  }

  function drawExit() {
    const remaining = artifacts.filter((a) => !a.collected).length;
    const unlocked = remaining === 0;
    const ex = level.exit.x * TILE;
    const ey = level.exit.y * TILE;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5.2);

    ctx.save();
    ctx.translate(ex, ey);

    // Extraction beacon halo when unlocked
    if (unlocked) {
      const r = 30 + pulse * 8;
      const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, r);
      grad.addColorStop(0, `rgba(72, 240, 178, ${0.42 + pulse * 0.2})`);
      grad.addColorStop(1, "rgba(72, 240, 178, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Expanding extraction pulse ring
      const ringPhase = (elapsed * 1.1) % 1;
      ctx.strokeStyle = `rgba(110, 255, 203, ${0.55 * (1 - ringPhase)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 22 + ringPhase * 22, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Doorway frame
    ctx.fillStyle = "#161b26";
    ctx.strokeStyle = unlocked ? "#6effcb" : "#3a4358";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(-22, -22, 44, 44, 8);
    ctx.fill();
    ctx.stroke();

    // Inner glowing escape portal visible as sliding doors open
    if (unlocked || exitOpenAnim > 0) {
      const portalGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
      portalGrad.addColorStop(0, "#b8ffe6");
      portalGrad.addColorStop(0.55, "#23a877");
      portalGrad.addColorStop(1, "#0d4a34");
      ctx.fillStyle = portalGrad;
      ctx.beginPath();
      ctx.roundRect(-19, -19, 38, 38, 6);
      ctx.fill();
    }

    // Sliding steel double doors
    const slide = exitOpenAnim * 16;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-19, -19, 38, 38, 6);
    ctx.clip();

    // Left door panel
    ctx.fillStyle = unlocked ? "#2c5e4f" : "#3f4759";
    ctx.fillRect(-19 - slide, -19, 19, 38);
    // Right door panel
    ctx.fillRect(slide, -19, 19, 38);

    // Caution stripes on locked doors
    if (!unlocked) {
      ctx.fillStyle = "rgba(229, 185, 92, 0.22)";
      for (let i = -24; i < 40; i += 10) {
        ctx.beginPath();
        ctx.moveTo(i, -19);
        ctx.lineTo(i + 5, -19);
        ctx.lineTo(i - 9, 19);
        ctx.lineTo(i - 14, 19);
        ctx.closePath();
        ctx.fill();
      }
      // Center seam
      ctx.strokeStyle = "#1d222e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.lineTo(0, 19);
      ctx.stroke();
    }
    ctx.restore();

    // Center padlock (locked) or EXIT label (unlocked)
    if (!unlocked) {
      ctx.fillStyle = "#cfa14e";
      ctx.strokeStyle = "#1f180b";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-6, -1, 12, 10, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#e8c26d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -1, 4, Math.PI, 0);
      ctx.stroke();

      // Remaining count badge above locked exit
      const tag = `${remaining} LEFT`;
      ctx.font = "bold 8.5px Segoe UI, sans-serif";
      const tw = ctx.measureText(tag).width + 10;
      ctx.fillStyle = "rgba(15, 18, 26, 0.85)";
      ctx.strokeStyle = "rgba(165, 175, 195, 0.5)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-tw / 2, -36, tw, 13, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#c9d1e0";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tag, 0, -29.5);
    } else {
      ctx.fillStyle = "#eafff7";
      ctx.font = "bold 9.5px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("EXIT", 0, 1);

      // Floating ESCAPE badge above open door
      const tag = exitProgress > 0.02 ? `ESCAPING ${Math.round(exitProgress * 100)}%` : "ESCAPE! · [F]";
      ctx.font = "bold 8.5px Segoe UI, sans-serif";
      const tw = ctx.measureText(tag).width + 12;
      ctx.fillStyle = "rgba(10, 32, 24, 0.90)";
      ctx.strokeStyle = "rgba(110, 255, 203, 0.8)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-tw / 2, -38 - pulse * 2, tw, 14, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#9effdc";
      ctx.fillText(tag, 0, -31 - pulse * 2);
    }

    // Extraction radial progress ring
    if (exitProgress > 0.01) {
      ctx.strokeStyle = "rgba(10, 26, 20, 0.7)";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#6effcb";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 29, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * exitProgress);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawSwitchWiring() {
    ctx.save();
    for (const l of lasers) {
      if (!l.switchId) continue;
      const sw = switches.find((s) => s.id === l.switchId);
      if (!sw) continue;
      const midX = (l.x1 + l.x2) / 2;
      const midY = (l.y1 + l.y2) / 2;

      ctx.strokeStyle = sw.active
        ? "rgba(56, 211, 159, 0.35)"
        : `rgba(104, 216, 255, ${0.35 + 0.2 * Math.sin(elapsed * 8)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = sw.active ? 0 : -elapsed * 22;
      ctx.beginPath();
      ctx.moveTo(sw.x, sw.y);
      ctx.lineTo(midX, sw.y);
      ctx.lineTo(midX, midY);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSwitches() {
    for (const sw of switches) {
      const isAlarm = sw.type === "alarm";
      const ready = isAlarm ? sw.cooldown <= 0 : !sw.active;
      const near = player && Math.hypot(player.x - sw.x, player.y - sw.y) < 62;

      ctx.save();
      ctx.translate(sw.x, sw.y);
      ctx.fillStyle = isAlarm
        ? ready
          ? "#1e4b45"
          : "#2e3545"
        : sw.active
        ? "#1f5f4d"
        : "#1c4a6b";
      ctx.strokeStyle = isAlarm
        ? ready
          ? alarmState !== "calm"
            ? "#ffbd5c"
            : "#38d39f"
          : "#667085"
        : sw.active
        ? "#38d39f"
        : "#68d8ff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-14, -14, 28, 28, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isAlarm
        ? ready
          ? "#9effdc"
          : "#8f98ab"
        : sw.active
        ? "#6effcb"
        : "#9ae6ff";
      ctx.font = "bold 8px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        isAlarm ? (ready ? "CLR" : "...") : sw.active ? "OFF" : sw.label,
        0,
        0.5
      );

      if (near && ready) {
        const tip = isAlarm ? "RESET ALARM · [F]" : "LASER OFF";
        ctx.font = "bold 8px Segoe UI, sans-serif";
        const tw = ctx.measureText(tip).width + 10;
        ctx.fillStyle = "rgba(12, 16, 26, 0.86)";
        ctx.beginPath();
        ctx.roundRect(-tw / 2, -31, tw, 13, 4);
        ctx.fill();
        ctx.fillStyle = isAlarm ? "#9effdc" : "#9ae6ff";
        ctx.fillText(tip, 0, -24.5);
      }
      ctx.restore();
    }
  }

  function drawChimes() {
    for (const c of chimes) {
      const depleted = c.usesLeft <= 0;
      const ready = !depleted && c.cooldown <= 0;
      const near = player && Math.hypot(player.x - c.x, player.y - c.y) < 62;

      ctx.save();
      ctx.translate(c.x, c.y);

      // Stand base
      ctx.fillStyle = ready ? "#5e4320" : "#3a3630";
      ctx.strokeStyle = ready ? "#e5b95c" : "#6b665d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bell dome
      ctx.fillStyle = ready ? "#ffd97d" : "#706a60";
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Depleted / cooldown indicator
      if (depleted) {
        ctx.font = "bold 7px Segoe UI, sans-serif";
        ctx.fillStyle = "#b5aba0";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("USED", 0, 19);
      } else if (!ready) {
        const frac = 1 - c.cooldown / 5.0;
        ctx.strokeStyle = "#e5b95c";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
        ctx.stroke();
      } else if (near) {
        const tip = `RING (${c.usesLeft}) · [F]`;
        ctx.font = "bold 8px Segoe UI, sans-serif";
        const tw = ctx.measureText(tip).width + 10;
        ctx.fillStyle = "rgba(12, 16, 26, 0.86)";
        ctx.beginPath();
        ctx.roundRect(-tw / 2, -29, tw, 13, 4);
        ctx.fill();
        ctx.fillStyle = "#ffe59c";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tip, 0, -22.5);
      }
      ctx.restore();
    }

    // Expanding sound-wave ripples
    for (const w of soundWaves) {
      const alpha = Math.max(0, w.life / w.maxLife);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 217, 125, ${alpha * 0.8})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawArtifacts() {
    for (const a of artifacts) {
      ctx.save();
      ctx.translate(a.x, a.y);

      // Velvet pedestal base
      ctx.fillStyle = a.collected ? "#3d3338" : "#5a2430";
      ctx.strokeStyle = a.collected ? "#6e655a" : "#b88a3d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (!a.collected) {
        const bob = Math.sin(elapsed * 3.8 + a.bobOffset) * 2.5;
        // Golden spotlight halo
        const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
        grad.addColorStop(0, "rgba(255, 224, 130, 0.48)");
        grad.addColorStop(1, "rgba(255, 224, 130, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, Math.PI * 2);
        ctx.fill();

        // Draw target artifact icon
        ctx.save();
        ctx.translate(0, bob);
        ctx.fillStyle = a.color;
        ctx.strokeStyle = "#fff7d6";
        ctx.lineWidth = 1.6;

        if (a.kind === "diamond") {
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.lineTo(9, 0);
          ctx.lineTo(0, 10);
          ctx.lineTo(-9, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (a.kind === "crown") {
          ctx.beginPath();
          ctx.moveTo(-9, 6);
          ctx.lineTo(-10, -5);
          ctx.lineTo(-4, 0);
          ctx.lineTo(0, -8);
          ctx.lineTo(4, 0);
          ctx.lineTo(10, -5);
          ctx.lineTo(9, 6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (a.kind === "necklace") {
          // Royal diamond & pearl collar necklace with sapphire teardrop pendant
          ctx.strokeStyle = "#fff3c4";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, -2, 8.2, Math.PI * 0.15, Math.PI * 0.85);
          ctx.stroke();
          // Tiny collar pearls/diamonds
          ctx.fillStyle = "#ffffff";
          for (const px of [-6.5, -3.5, 3.5, 6.5]) {
            ctx.beginPath();
            ctx.arc(px, Math.abs(px) < 5 ? 4.8 : 2.2, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
          // Center golden teardrop pendant with blue jewel
          ctx.fillStyle = "#ffd97d";
          ctx.strokeStyle = "#fff8dc";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, 3);
          ctx.lineTo(4.2, 7.5);
          ctx.lineTo(0, 12);
          ctx.lineTo(-4.2, 7.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#48a6ff";
          ctx.beginPath();
          ctx.arc(0, 7.5, 2.0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.ellipse(0, 1, 7, 9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();

        // Subtle glass display case reflection
        ctx.strokeStyle = "rgba(215, 244, 255, 0.45)";
        ctx.fillStyle = "rgba(200, 238, 255, 0.08)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(-14, -14, 28, 28, 5);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-10, -6);
        ctx.lineTo(-4, -11);
        ctx.stroke();

        // Steal progress ring & target label
        if (a.stealProgress > 0.01 || a.stealing) {
          ctx.strokeStyle = "rgba(18, 22, 32, 0.65)";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, 25, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = "#ffd97d";
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(0, 0, 25, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * a.stealProgress);
          ctx.stroke();

          const pct = Math.round(a.stealProgress * 100);
          ctx.fillStyle = "rgba(15, 18, 26, 0.88)";
          ctx.strokeStyle = "rgba(255, 217, 125, 0.7)";
          ctx.lineWidth = 1;
          const label = a.stealing ? `STEALING ${pct}%` : `${a.name}`;
          ctx.font = "bold 9px Segoe UI, sans-serif";
          const lw = ctx.measureText(label).width + 12;
          ctx.beginPath();
          ctx.roundRect(-lw / 2, -39, lw, 15, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#ffe59c";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(label, 0, -31.5);
        } else if (player && Math.hypot(player.x - a.x, player.y - a.y) < 92) {
          // Preview target name + fast-steal hint when approaching
          const label = `${a.name} · [F]`;
          ctx.font = "bold 9px Segoe UI, sans-serif";
          const lw = ctx.measureText(label).width + 12;
          ctx.fillStyle = "rgba(15, 18, 26, 0.80)";
          ctx.strokeStyle = "rgba(229, 185, 92, 0.5)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(-lw / 2, -36, lw, 14, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#f5e3b0";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(label, 0, -29);
        }
      } else {
        // Subtle "STOLEN" empty pedestal mark
        ctx.fillStyle = "rgba(220, 210, 195, 0.25)";
        ctx.font = "bold 7px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("EMPTY", 0, 0.5);
      }
      ctx.restore();
    }
  }

  function drawLasers() {
    for (const l of lasers) {
      // Emitters
      ctx.fillStyle = "#3a4052";
      ctx.beginPath();
      ctx.arc(l.x1, l.y1, 5, 0, Math.PI * 2);
      ctx.arc(l.x2, l.y2, 5, 0, Math.PI * 2);
      ctx.fill();

      if (!l.active) {
        ctx.save();
        ctx.setLineDash([4, 6]);
        ctx.strokeStyle = "rgba(110, 120, 140, 0.35)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(l.x1, l.y1);
        ctx.lineTo(l.x2, l.y2);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      const flicker = 0.75 + 0.25 * Math.sin(elapsed * 26);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 52, 82, ${0.32 * flicker})`;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 110, 130, ${0.95 * flicker})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawVisionCones() {
    for (const g of guards) {
      const rays = 44;
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * (g.state === "alert" ? 12 : 6));

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(g.x, g.y);
      for (let i = 0; i <= rays; i++) {
        const frac = i / rays - 0.5;
        const a = g.angle + frac * g.visionAngle;
        const hit = castRay(g.x, g.y, a, g.visionRange);
        ctx.lineTo(hit.x, hit.y);
      }
      ctx.closePath();

      // Smooth radial flashlight gradient
      const grad = ctx.createRadialGradient(g.x, g.y, 10, g.x, g.y, g.visionRange);
      let stroke = "rgba(255, 220, 100, 0.42)";
      if (g.state === "suspicious") {
        grad.addColorStop(0, `rgba(255, 175, 70, ${0.46 + pulse * 0.08})`);
        grad.addColorStop(0.55, "rgba(255, 155, 55, 0.24)");
        grad.addColorStop(1, "rgba(255, 145, 45, 0.04)");
        stroke = "rgba(255, 170, 65, 0.72)";
      } else if (g.state === "alert") {
        grad.addColorStop(0, `rgba(255, 72, 92, ${0.52 + pulse * 0.12})`);
        grad.addColorStop(0.55, "rgba(255, 58, 78, 0.28)");
        grad.addColorStop(1, "rgba(255, 45, 65, 0.06)");
        stroke = "rgba(255, 80, 98, 0.85)";
      } else {
        grad.addColorStop(0, "rgba(255, 232, 148, 0.36)");
        grad.addColorStop(0.55, "rgba(255, 220, 118, 0.18)");
        grad.addColorStop(1, "rgba(255, 210, 95, 0.03)");
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Active sightline ping while guard is locking onto player
      if (g.seesPlayer) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = g.state === "alert" ? "rgba(255, 85, 102, 0.9)" : "rgba(255, 195, 75, 0.85)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);
        ctx.lineTo(player.x, player.y);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // Subtle last-known-position marker on the floor while investigating
      if (g.state !== "patrol" && g.lastSeen && !g.seesPlayer) {
        ctx.save();
        ctx.strokeStyle =
          g.state === "alert"
            ? `rgba(255, 76, 98, ${0.45 + pulse * 0.35})`
            : `rgba(255, 174, 66, ${0.4 + pulse * 0.3})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(g.lastSeen.x, g.lastSeen.y, 13 + pulse * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawPatrolPaths() {
    ctx.save();
    for (const g of guards) {
      if (g.waypoints.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(g.waypoints[0].x, g.waypoints[0].y);
      for (let i = 1; i < g.waypoints.length; i++) {
        ctx.lineTo(g.waypoints[i].x, g.waypoints[i].y);
      }
      if (g.patrolMode !== "pingpong") {
        ctx.closePath();
      }
      ctx.setLineDash([5, 7]);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle =
        g.role === "captain"
          ? "rgba(255, 196, 107, 0.22)"
          : g.role === "sentry"
          ? "rgba(110, 210, 225, 0.20)"
          : "rgba(235, 230, 215, 0.16)";
      ctx.stroke();

      // Tiny dots at scan vantage points
      ctx.setLineDash([]);
      for (const p of g.waypoints) {
        if (!p.scan) continue;
        ctx.fillStyle = "rgba(255, 220, 130, 0.26)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawGuards() {
    for (const g of guards) {
      // Subtle radial alert meter when suspicious/alert
      if (g.alert > 0.04) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.radius + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * g.alert);
        ctx.strokeStyle = g.state === "alert" ? "#ff4c62" : "#ffae42";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(g.x, g.y);

      // shadow
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.beginPath();
      ctx.ellipse(0, 5, g.radius, g.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(g.angle);

      const bodyColor =
        g.role === "captain"
          ? "#3b2333"
          : g.role === "sentry"
          ? "#1e4b59"
          : "#25385e";
      const trimColor =
        g.role === "captain"
          ? "#e5b95c"
          : g.role === "sentry"
          ? "#6fd6e8"
          : "#10192b";

      // body
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = g.role === "patrol" ? 2 : 2.3;
      ctx.beginPath();
      ctx.arc(0, 0, g.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // flashlight
      ctx.fillStyle = "#ffe08a";
      ctx.fillRect(g.radius - 4, -3, 7, 6);

      // cap visor
      ctx.fillStyle = "#141d2f";
      ctx.beginPath();
      ctx.arc(2, 0, 8, -Math.PI * 0.55, Math.PI * 0.55);
      ctx.fill();
      ctx.restore();

      // alert icon
      if (g.state !== "patrol") {
        ctx.save();
        ctx.font = "bold 18px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = g.state === "alert" ? "#ff4c62" : "#ffae42";
        ctx.fillText(g.state === "alert" ? "!" : "?", g.x, g.y - 22);
        ctx.restore();
      }
    }
  }

  function drawPartner() {
    if (!partner) return;
    const hasNecklace = artifacts.some((a) => a.kind === "necklace" && a.collected);
    const hiddenInSmoke = smokeClouds.some(
      (s) => Math.hypot(partner.x - s.x, partner.y - s.y) < s.radius * 0.72
    );

    // Subtle golden-teal tether cord showing partner is attached to player
    ctx.save();
    ctx.strokeStyle = "rgba(110, 235, 198, 0.55)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(partner.x, partner.y);
    ctx.stroke();
    ctx.restore();

    window.GameSprites.drawPartnerSprite(ctx, {
      x: partner.x,
      y: partner.y,
      angle: partner.angle,
      moving: partner.moving,
      walkPhase: partner.walkPhase,
      elapsed,
      hasNecklace,
      hiddenInSmoke,
    });
  }

  function drawPlayer() {
    const lootCount = artifacts.filter((a) => a.collected).length;
    const hiddenInSmoke = smokeClouds.some(
      (s) => Math.hypot(player.x - s.x, player.y - s.y) < s.radius * 0.72
    );

    window.GameSprites.drawPlayerSprite(ctx, {
      x: player.x,
      y: player.y,
      angle: player.angle,
      moving: player.moving,
      sprinting: player.sprinting,
      walkPhase: player.stepTimer,
      elapsed,
      lootCount,
      smokeCharges: player.smokeCharges,
      stamina: player.stamina,
      hiddenInSmoke,
    });
  }

  function drawSmokeClouds() {
    for (const s of smokeClouds) {
      const alpha = Math.min(1, s.life / 1.1) * 0.78;
      const grad = ctx.createRadialGradient(s.x, s.y, s.radius * 0.15, s.x, s.y, s.radius);
      grad.addColorStop(0, `rgba(218, 228, 240, ${alpha})`);
      grad.addColorStop(0.7, `rgba(175, 190, 210, ${alpha * 0.7})`);
      grad.addColorStop(1, "rgba(175, 190, 210, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawDirectionSigns() {
    if (!level.signs) return;
    ctx.save();
    ctx.font = "bold 9px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const s of level.signs) {
      const sx = s.x * TILE;
      const sy = s.y * TILE;
      const w = Math.max(54, ctx.measureText(s.text).width + 14);
      const h = 18;

      ctx.fillStyle = "rgba(18, 22, 32, 0.78)";
      ctx.strokeStyle = "rgba(229, 185, 92, 0.7)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(sx - w / 2, sy - h / 2, w, h, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffe296";
      ctx.fillText(s.text, sx, sy + 0.5);
    }
    ctx.restore();
  }

  function drawAlarmBeacons() {
    if (!level.beacons) return;
    const flash = 0.5 + 0.5 * Math.sin(elapsed * 14);
    for (const b of level.beacons) {
      const bx = b.x * TILE;
      const by = b.y * TILE - 18;

      // Glow halo when caution or alarm
      if (alarmState === "alarm" || alarmState === "caution") {
        const radius = alarmState === "alarm" ? 42 + flash * 16 : 24;
        const grad = ctx.createRadialGradient(bx, by, 2, bx, by, radius);
        if (alarmState === "alarm") {
          grad.addColorStop(0, `rgba(255, 62, 82, ${0.42 + flash * 0.3})`);
          grad.addColorStop(1, "rgba(255, 62, 82, 0)");
        } else {
          grad.addColorStop(0, "rgba(255, 182, 72, 0.25)");
          grad.addColorStop(1, "rgba(255, 182, 72, 0)");
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(bx, by, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = "#2b3242";
      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle =
        alarmState === "alarm"
          ? flash > 0.45
            ? "#ff4c62"
            : "#8f1f2c"
          : alarmState === "caution"
          ? "#ffbd5c"
          : "#38d39f";
      ctx.beginPath();
      ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawObjectiveArrow() {
    if (!player || mode !== "playing") return;
    const remaining = artifacts.filter((a) => !a.collected);
    let target = null;
    let color = "#ffd97d";
    if (remaining.length > 0) {
      let bestDist = Infinity;
      for (const a of remaining) {
        const d = Math.hypot(a.x - player.x, a.y - player.y);
        if (d < bestDist) {
          bestDist = d;
          target = a;
        }
      }
      if (bestDist < 90) return; // Already close enough
    } else {
      target = { x: level.exit.x * TILE, y: level.exit.y * TILE };
      color = "#4effbe";
      if (Math.hypot(target.x - player.x, target.y - player.y) < 90) return;
    }
    if (!target) return;

    const ang = Math.atan2(target.y - player.y, target.x - player.x);
    const orbit = 30;
    const ax = player.x + Math.cos(ang) * orbit;
    const ay = player.y + Math.sin(ang) * orbit;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.strokeStyle = "rgba(15, 18, 26, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-4, -5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-4, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawGuidedPath() {
    if (!level || !level.guided || !player || mode !== "playing") return;
    const remaining = artifacts.filter((a) => !a.collected);
    let target = null;
    let color = "rgba(255, 217, 125, 0.55)";

    if (remaining.length > 0) {
      let bestDist = Infinity;
      for (const a of remaining) {
        const d = Math.hypot(a.x - player.x, a.y - player.y);
        if (d < bestDist) {
          bestDist = d;
          target = a;
        }
      }
      if (bestDist < 68) return;
    } else {
      target = { x: level.exit.x * TILE, y: level.exit.y * TILE };
      color = "rgba(110, 255, 203, 0.65)";
      if (Math.hypot(target.x - player.x, target.y - player.y) < 68) return;
    }
    if (!target) return;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 11]);
    ctx.lineDashOffset = -elapsed * 38;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawWorldHints() {
    if (!level || !level.guided || !level.hints || mode !== "playing") return;
    ctx.save();
    ctx.font = "bold 9px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const h of level.hints) {
      const hx = h.x * TILE;
      const hy = h.y * TILE;
      const w = ctx.measureText(h.text).width + 14;
      ctx.fillStyle = "rgba(12, 16, 26, 0.68)";
      ctx.strokeStyle = "rgba(255, 217, 125, 0.42)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(hx - w / 2, hy - 9, w, 18, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f9eab8";
      ctx.fillText(h.text, hx, hy + 0.5);
    }
    ctx.restore();
  }

  function drawGuidedStepCard() {
    if (!level || !level.guided || mode !== "playing") return;
    const info = getGuidedStepInfo();
    if (!info) return;

    ctx.save();
    ctx.font = "bold 10px Segoe UI, sans-serif";
    const stepW = ctx.measureText(info.step).width;
    ctx.font = "600 11px Segoe UI, sans-serif";
    const textW = ctx.measureText(info.text).width;
    const boxW = Math.max(stepW, textW) + 28;
    const boxH = 42;
    const bx = 18;
    const by = HEIGHT - boxH - 16;

    ctx.fillStyle = "rgba(13, 17, 26, 0.84)";
    ctx.strokeStyle = info.color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = "bold 9.5px Segoe UI, sans-serif";
    ctx.fillStyle = info.color;
    ctx.fillText(info.step, bx + 12, by + 8);

    ctx.font = "600 11px Segoe UI, sans-serif";
    ctx.fillStyle = "#f3efe6";
    ctx.fillText(info.text, bx + 12, by + 22);
    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function render() {
    ctx.save();
    if (screenShake > 0) {
      ctx.translate(
        (Math.random() - 0.5) * screenShake,
        (Math.random() - 0.5) * screenShake
      );
    }

    drawFloorAndWalls();
    drawPatrolPaths();
    drawDirectionSigns();
    drawGuidedPath();
    drawSwitchWiring();
    drawSwitches();
    drawChimes();
    drawExit();
    drawLasers();
    drawVisionCones();
    drawArtifacts();
    drawGuards();
    drawWorldHints();
    drawPartner();
    drawPlayer();
    drawObjectiveArrow();
    drawSmokeClouds();
    drawAlarmBeacons();
    drawParticles();
    drawGuidedStepCard();

    // Subtle wing atmosphere tint to visually differentiate museum wings
    if (level.theme === "midnight") {
      ctx.fillStyle = "rgba(18, 28, 56, 0.16)";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    } else if (level.theme === "vault") {
      ctx.fillStyle = "rgba(42, 16, 26, 0.14)";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }

    // Dynamic stealth / alarm vignette around the museum viewport
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 12);
    const vig = ctx.createRadialGradient(
      WIDTH / 2,
      HEIGHT / 2,
      HEIGHT * 0.36,
      WIDTH / 2,
      HEIGHT / 2,
      WIDTH * 0.65
    );
    vig.addColorStop(0, "rgba(0,0,0,0)");
    if (alarmState === "alarm") {
      vig.addColorStop(1, `rgba(210, 28, 48, ${0.32 + pulse * 0.22})`);
    } else if (alarmState === "caution") {
      vig.addColorStop(1, "rgba(210, 128, 28, 0.26)");
    } else {
      vig.addColorStop(1, "rgba(8,10,16,0.34)");
    }
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000 || 0.016);
    lastFrame = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Boot with level 1 visible behind the start overlay
  updateBestDisplay();
  loadLevel(0);
  setOverlay("start");
  lastFrame = performance.now();
  requestAnimationFrame(loop);
})();
