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
  const hudSmoke = document.getElementById("hud-smoke");
  const hudTime = document.getElementById("hud-time");
  const statusTip = document.getElementById("status-tip");
  const banner = document.getElementById("banner");

  const overlayStart = document.getElementById("overlay-start");
  const overlayPause = document.getElementById("overlay-pause");
  const overlayCaught = document.getElementById("overlay-caught");
  const overlayClear = document.getElementById("overlay-clear");

  const pauseLevelName = document.getElementById("pause-level-name");
  const caughtReason = document.getElementById("caught-reason");
  const clearEyebrow = document.getElementById("clear-eyebrow");
  const clearTitle = document.getElementById("clear-title");
  const clearTime = document.getElementById("clear-time");
  const clearRating = document.getElementById("clear-rating");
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

  let player = null;
  let artifacts = [];
  let guards = [];
  let lasers = [];
  let switches = [];
  let particles = [];
  let smokeClouds = [];

  const keys = Object.create(null);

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

  function isWallTile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
    return level.map[ty][tx] === "#";
  }

  function isSolidAt(x, y) {
    return isWallTile(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  function resolveCircleWalls(entity, radius) {
    const minTx = Math.floor((entity.x - radius) / TILE);
    const maxTx = Math.floor((entity.x + radius) / TILE);
    const minTy = Math.floor((entity.y - radius) / TILE);
    const maxTy = Math.floor((entity.y + radius) / TILE);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (!isWallTile(tx, ty)) continue;
        const rx = tx * TILE;
        const ry = ty * TILE;
        const closestX = Math.max(rx, Math.min(entity.x, rx + TILE));
        const closestY = Math.max(ry, Math.min(entity.y, ry + TILE));
        const dx = entity.x - closestX;
        const dy = entity.y - closestY;
        const distSq = dx * dx + dy * dy;
        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq) || 0.0001;
          const overlap = radius - dist;
          entity.x += (dx / dist) * overlap;
          entity.y += (dy / dist) * overlap;
        }
      }
    }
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
    const step = 6;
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

  function updateHud() {
    const collected = artifacts.filter((a) => a.collected).length;
    hudLevel.textContent = `${levelIndex + 1} / ${window.MUSEUM_LEVELS.length}`;
    hudLoot.textContent = `${collected} / ${artifacts.length}`;
    hudSmoke.textContent =
      player && player.smokeCharges > 0
        ? "● ".repeat(player.smokeCharges).trim()
        : "—";
    hudTime.textContent = formatTime(levelTime);

    if (collected === artifacts.length) {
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

    player = {
      x: level.spawn.x * TILE,
      y: level.spawn.y * TILE,
      radius: 13,
      angle: 0,
      smokeCharges: level.smokeCharges,
      stamina: 1,
      stepTimer: 0,
      moving: false,
    };

    artifacts = level.artifacts.map((a) => ({
      ...a,
      x: a.x * TILE,
      y: a.y * TILE,
      collected: false,
      bobOffset: Math.random() * Math.PI * 2,
    }));

    switches = (level.switches || []).map((sw) => ({
      ...sw,
      x: sw.x * TILE,
      y: sw.y * TILE,
      active: false,
    }));

    lasers = (level.lasers || []).map((l) => ({
      ...l,
      x1: l.x1 * TILE,
      y1: l.y1 * TILE,
      x2: l.x2 * TILE,
      y2: l.y2 * TILE,
      active: true,
    }));

    guards = level.guards.map((g) => {
      const wp = g.waypoints.map((p) => ({ x: p.x * TILE, y: p.y * TILE }));
      const start = wp[0];
      const next = wp[1] || wp[0];
      return {
        x: start.x,
        y: start.y,
        radius: 14,
        speed: g.speed,
        visionRange: g.visionRange,
        visionAngle: g.visionAngle,
        waypoints: wp,
        wpIndex: 1 % wp.length,
        angle: Math.atan2(next.y - start.y, next.x - start.x),
        alert: 0, // 0..1
        state: "patrol", // patrol | suspicious | alert
        lastSeen: null,
        pauseTimer: 0,
      };
    });

    pauseLevelName.textContent = level.name;
    updateHud();
    showBanner(level.name, 2.1);
  }

  function startGame(idx = 0) {
    window.GameAudio.unlock();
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
    screenShake = 10;
    caughtReason.textContent = reason;
    window.GameAudio.caught();
    setOverlay("caught");
  }

  function triggerClear() {
    if (mode !== "playing") return;
    mode = "clear";
    window.GameAudio.win();

    const isLast = levelIndex === window.MUSEUM_LEVELS.length - 1;
    clearEyebrow.textContent = isLast ? "Heist Complete" : "Wing Cleared";
    clearTitle.textContent = isLast ? "Master Thief!" : "Clean Getaway!";
    clearTime.textContent = formatTime(levelTime);

    let stars = 1;
    if (levelTime <= level.parTime) stars = 3;
    else if (levelTime <= level.parTime * 1.45) stars = 2;
    clearRating.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);

    btnNext.textContent = isLast ? "Play Again" : "Next Wing";
    setOverlay("clear");
  }

  function dropSmoke() {
    if (mode !== "playing" || !player || player.smokeCharges <= 0) return;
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
      setOverlay("pause");
    } else if (mode === "paused") {
      mode = "playing";
      setOverlay(null);
      lastFrame = performance.now();
    }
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

    if (code === "Space" && mode === "playing" && !e.repeat) {
      dropSmoke();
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
    keys[e.code] = false;
  });

  // Buttons
  document.getElementById("btn-start").addEventListener("click", () => startGame(0));
  document.getElementById("btn-resume").addEventListener("click", togglePause);
  document.getElementById("btn-pause-restart").addEventListener("click", restartLevel);
  document.getElementById("btn-retry").addEventListener("click", restartLevel);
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

    // 1. Player movement
    let ix = 0;
    let iy = 0;
    if (keys["KeyW"] || keys["ArrowUp"]) iy -= 1;
    if (keys["KeyS"] || keys["ArrowDown"]) iy += 1;
    if (keys["KeyA"] || keys["ArrowLeft"]) ix -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) ix += 1;

    const sprinting = (keys["ShiftLeft"] || keys["ShiftRight"]) && player.stamina > 0.05;
    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
      const speed = sprinting ? 210 : 148;
      player.x += ix * speed * dt;
      player.y += iy * speed * dt;
      player.angle = Math.atan2(iy, ix);
      player.moving = true;
      resolveCircleWalls(player, player.radius);
      if (sprinting) {
        player.stamina = Math.max(0, player.stamina - dt * 0.55);
      } else {
        player.stamina = Math.min(1, player.stamina + dt * 0.35);
      }
      player.stepTimer += dt * (sprinting ? 1.5 : 1);
    } else {
      player.moving = false;
      player.stamina = Math.min(1, player.stamina + dt * 0.45);
    }

    // 2. Smoke clouds
    for (let i = smokeClouds.length - 1; i >= 0; i--) {
      const s = smokeClouds[i];
      s.life -= dt;
      s.radius += (s.maxRadius - s.radius) * Math.min(1, dt * 6);
      if (s.life <= 0) smokeClouds.splice(i, 1);
    }

    // 3. Floor switches
    for (const sw of switches) {
      if (!sw.active && Math.hypot(player.x - sw.x, player.y - sw.y) < 24) {
        sw.active = true;
        spawnParticles(sw.x, sw.y, "#68d8ff", 16);
        window.GameAudio.switchToggle();
        showBanner("Linked laser disabled!", 1.8);
      }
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

    // 5. Artifacts
    let prevRemaining = artifacts.filter((a) => !a.collected).length;
    for (const a of artifacts) {
      if (!a.collected && Math.hypot(player.x - a.x, player.y - a.y) < 26) {
        a.collected = true;
        spawnParticles(a.x, a.y, a.color, 20);
        window.GameAudio.pickup();
        const left = artifacts.filter((item) => !item.collected).length;
        if (left > 0) {
          showBanner(`Stole ${a.name}!`, 1.4);
        }
      }
    }
    const remaining = artifacts.filter((a) => !a.collected).length;
    if (prevRemaining > 0 && remaining === 0) {
      window.GameAudio.unlockExit();
      showBanner("All loot secured! Escape through the EXIT!", 2.4);
    }

    // 6. Exit check
    if (remaining === 0) {
      const ex = level.exit.x * TILE;
      const ey = level.exit.y * TILE;
      if (Math.hypot(player.x - ex, player.y - ey) < 28) {
        triggerClear();
        return;
      }
    }

    // 7. Guards AI + vision
    const playerHiddenInSmoke = smokeClouds.some(
      (s) => Math.hypot(player.x - s.x, player.y - s.y) < s.radius * 0.72
    );

    for (const g of guards) {
      // Check sight
      const dx = player.x - g.x;
      const dy = player.y - g.y;
      const dist = Math.hypot(dx, dy);
      let seesPlayer = false;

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

      if (seesPlayer) {
        const wasCalm = g.state === "patrol";
        g.lastSeen = { x: player.x, y: player.y };
        const rate = dist < 85 ? 2.8 : 1.55;
        g.alert = Math.min(1, g.alert + dt * rate);
        g.state = g.alert > 0.65 ? "alert" : "suspicious";
        if (wasCalm) window.GameAudio.suspicious();
      } else {
        g.alert = Math.max(0, g.alert - dt * 0.45);
        if (g.alert <= 0.05 && g.state !== "patrol") {
          g.state = "patrol";
          g.lastSeen = null;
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
        moveSpeed = g.speed * 0.65;
      } else {
        target = g.waypoints[g.wpIndex];
      }

      if (g.pauseTimer > 0 && g.state === "patrol") {
        g.pauseTimer -= dt;
      } else if (target) {
        const tx = target.x - g.x;
        const ty = target.y - g.y;
        const td = Math.hypot(tx, ty);
        if (td < 8) {
          if (g.state === "patrol") {
            g.wpIndex = (g.wpIndex + 1) % g.waypoints.length;
            g.pauseTimer = 0.35;
          }
        } else {
          const desiredAngle = Math.atan2(ty, tx);
          let adiff = desiredAngle - g.angle;
          while (adiff > Math.PI) adiff -= Math.PI * 2;
          while (adiff < -Math.PI) adiff += Math.PI * 2;
          g.angle += adiff * Math.min(1, dt * 6.5);
          g.x += (tx / td) * moveSpeed * dt;
          g.y += (ty / td) * moveSpeed * dt;
          resolveCircleWalls(g, g.radius);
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
  function drawFloorAndWalls() {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const px = x * TILE;
        const py = y * TILE;
        if (level.map[y][x] === "#") {
          ctx.fillStyle = "#202737";
          ctx.fillRect(px, py, TILE, TILE);
          // subtle top bevel
          ctx.fillStyle = "#2c364d";
          ctx.fillRect(px, py, TILE, 5);
          ctx.strokeStyle = "#161b26";
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
        } else {
          const checker = (x + y) % 2 === 0;
          ctx.fillStyle = checker ? "#d8d1c2" : "#cec6b5";
          ctx.fillRect(px, py, TILE, TILE);
          // subtle marble grid line
          ctx.strokeStyle = "rgba(70, 62, 50, 0.08)";
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);

          // soft drop shadow if wall directly above
          if (y > 0 && level.map[y - 1][x] === "#") {
            ctx.fillStyle = "rgba(12, 16, 24, 0.22)";
            ctx.fillRect(px, py, TILE, 10);
          }
        }
      }
    }
  }

  function drawExit() {
    const unlocked = artifacts.every((a) => a.collected);
    const ex = level.exit.x * TILE;
    const ey = level.exit.y * TILE;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5);

    ctx.save();
    ctx.translate(ex, ey);
    if (unlocked) {
      ctx.fillStyle = `rgba(56, 211, 159, ${0.24 + pulse * 0.22})`;
      ctx.beginPath();
      ctx.arc(0, 0, 26 + pulse * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = unlocked ? "#1d8c65" : "#444c5e";
    ctx.strokeStyle = unlocked ? "#6effcb" : "#272c38";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-20, -20, 40, 40, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = unlocked ? "#e9fff6" : "#a5adbd";
    ctx.font = "bold 10px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("EXIT", 0, 1);
    ctx.restore();
  }

  function drawSwitches() {
    for (const sw of switches) {
      ctx.save();
      ctx.translate(sw.x, sw.y);
      ctx.fillStyle = sw.active ? "#1f5f4d" : "#1c4a6b";
      ctx.strokeStyle = sw.active ? "#38d39f" : "#68d8ff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-14, -14, 28, 28, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = sw.active ? "#6effcb" : "#9ae6ff";
      ctx.font = "bold 8px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sw.active ? "OFF" : "KEY", 0, 0.5);
      ctx.restore();
    }
  }

  function drawArtifacts() {
    for (const a of artifacts) {
      ctx.save();
      ctx.translate(a.x, a.y);

      // pedestal
      ctx.fillStyle = "#5a2430";
      ctx.strokeStyle = "#b88a3d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (!a.collected) {
        const bob = Math.sin(elapsed * 3.8 + a.bobOffset) * 2.5;
        // golden spotlight halo
        const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 32);
        grad.addColorStop(0, "rgba(255, 224, 130, 0.45)");
        grad.addColorStop(1, "rgba(255, 224, 130, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
        ctx.fill();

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
        } else {
          ctx.beginPath();
          ctx.ellipse(0, 1, 7, 9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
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
      const rays = 26;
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

      let fill = "rgba(255, 224, 120, 0.24)";
      let stroke = "rgba(255, 220, 100, 0.45)";
      if (g.state === "suspicious") {
        fill = "rgba(255, 165, 65, 0.30)";
        stroke = "rgba(255, 165, 65, 0.65)";
      } else if (g.state === "alert") {
        fill = "rgba(255, 70, 90, 0.34)";
        stroke = "rgba(255, 70, 90, 0.78)";
      }
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawGuards() {
    for (const g of guards) {
      ctx.save();
      ctx.translate(g.x, g.y);

      // shadow
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.beginPath();
      ctx.ellipse(0, 5, g.radius, g.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(g.angle);
      // body
      ctx.fillStyle = "#25385e";
      ctx.strokeStyle = "#10192b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, g.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // flashlight
      ctx.fillStyle = "#ffe08a";
      ctx.fillRect(g.radius - 4, -3, 7, 6);

      // cap visor
      ctx.fillStyle = "#162440";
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

  function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);

    // soft shadow
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.ellipse(0, 5, player.radius, player.radius * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();

    // subtle footstep ripple while moving
    if (player.moving) {
      const r = player.radius + 4 + (player.stepTimer % 0.6) * 14;
      ctx.strokeStyle = `rgba(30, 35, 50, ${0.22 * (1 - (player.stepTimer % 0.6) / 0.6)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.rotate(player.angle);
    // thief coat
    ctx.fillStyle = "#1a1f2b";
    ctx.strokeStyle = "#e5b95c";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // mask eyes
    ctx.fillStyle = "#f4f6fb";
    ctx.fillRect(4, -5, 4, 3);
    ctx.fillRect(4, 2, 4, 3);
    ctx.restore();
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
    drawSwitches();
    drawExit();
    drawLasers();
    drawVisionCones();
    drawArtifacts();
    drawGuards();
    drawPlayer();
    drawSmokeClouds();
    drawParticles();

    // subtle vignette for gallery mood
    const vig = ctx.createRadialGradient(
      WIDTH / 2,
      HEIGHT / 2,
      HEIGHT * 0.38,
      WIDTH / 2,
      HEIGHT / 2,
      WIDTH * 0.65
    );
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(8,10,16,0.34)");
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
  loadLevel(0);
  setOverlay("start");
  lastFrame = performance.now();
  requestAnimationFrame(loop);
})();
