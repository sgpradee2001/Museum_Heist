// Procedural top-down animated sprites (no external image files required)
window.GameSprites = (function () {
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  /**
   * Draws the animated master thief player character sprite.
   * Local coordinate space: facing +X (right), centered at (0, 0).
   */
  function drawPlayerSprite(ctx, opts) {
    const {
      x,
      y,
      angle,
      moving,
      sprinting,
      sneaking,
      walkPhase,
      elapsed,
      lootCount,
      smokeCharges,
      stamina,
      hiddenInSmoke,
    } = opts;

    const stride = moving ? Math.sin(walkPhase * (sneaking ? 7.5 : 9.8)) : 0;
    const bob = moving ? Math.abs(Math.cos(walkPhase * (sneaking ? 7.5 : 9.8))) * (sneaking ? 0.9 : 1.7) : Math.sin(elapsed * 2.6) * 0.6;
    const sway = moving ? Math.sin(walkPhase * 4.75) * (sneaking ? 0.04 : 0.09) : 0;
    const scale = sneaking ? 0.92 : 1;

    ctx.save();
    ctx.translate(x, y);

    // Subtle sprint stamina ring around feet (only while recharging/using stamina)
    if (stamina < 0.98) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, stamina));
      ctx.strokeStyle = stamina > 0.25 ? "rgba(229, 185, 92, 0.75)" : "rgba(255, 98, 114, 0.85)";
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }

    // Soft footstep ripple while moving (tighter & quieter when sneaking)
    if (moving) {
      const cycle = (walkPhase * 0.95) % 1;
      const r = 12 + cycle * (sneaking ? 8 : sprinting ? 19 : 14);
      ctx.strokeStyle = sneaking
        ? `rgba(110, 235, 198, ${0.22 * (1 - cycle)})`
        : `rgba(30, 35, 50, ${0.24 * (1 - cycle)})`;
      ctx.lineWidth = sneaking ? 1.2 : 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ground drop shadow
    ctx.fillStyle = "rgba(8, 12, 20, 0.32)";
    ctx.beginPath();
    ctx.ellipse(2, 6, 13.5 * scale, 9.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dim slightly when concealed inside a smoke cloud
    if (hiddenInSmoke) {
      ctx.globalAlpha = 0.62;
    }

    ctx.rotate(angle + sway);
    ctx.scale(scale, scale);
    ctx.translate(0, -bob * 0.6);

    // Subtle sprint / dash wind streaks behind the thief
    if (sprinting && moving) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 232, 160, 0.45)";
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";
      for (const sy of [-9, 9]) {
        const off = (elapsed * 45) % 8;
        ctx.beginPath();
        ctx.moveTo(-14 - off, sy);
        ctx.lineTo(-22 - off, sy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 1. Two-layer flowing scarf tails behind the thief
    const flutter = Math.sin(elapsed * (sprinting ? 19 : 9.5) + walkPhase * 4) * (moving ? 4.4 : 1.5);
    const flutter2 = Math.cos(elapsed * (sprinting ? 15 : 8) + walkPhase * 3.5) * (moving ? 3.2 : 1.1);
    ctx.save();
    // Secondary dark crimson tail
    ctx.strokeStyle = "#8f2236";
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-5, 2.5);
    ctx.quadraticCurveTo(-11, 3 + flutter2 * 0.6, -17 - (sprinting ? 3 : 0), 1 + flutter2);
    ctx.stroke();
    // Primary crimson tail
    ctx.strokeStyle = "#d93d56";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.quadraticCurveTo(-13, -5 + flutter * 0.6, -21 - (sprinting ? 4 : 0), -2 + flutter);
    ctx.stroke();
    // Gold embroidered tip
    ctx.strokeStyle = "#ffd97d";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-17.5 - (sprinting ? 3 : 0), -2.5 + flutter * 0.9);
    ctx.lineTo(-21 - (sprinting ? 4 : 0), -2 + flutter);
    ctx.stroke();
    ctx.restore();

    // 2. Animated boots / feet peeking out in stride
    ctx.fillStyle = "#11151f";
    ctx.strokeStyle = "#3a4256";
    ctx.lineWidth = 1;
    // Left foot
    roundRect(ctx, -3 + stride * 6.5, -10.5, 9.5, 5.5, 2.5);
    ctx.fill();
    ctx.stroke();
    // Right foot
    roundRect(ctx, -3 - stride * 6.5, 5, 9.5, 5.5, 2.5);
    ctx.fill();
    ctx.stroke();

    // 3. Loot satchel / backpack on the back (shows golden shimmer once carrying loot)
    ctx.fillStyle = lootCount > 0 ? "#6b4a24" : "#3a2d24";
    ctx.strokeStyle = lootCount > 0 ? "#e5b95c" : "#221a14";
    ctx.lineWidth = 1.4;
    roundRect(ctx, -13.5, -7.5, 8.5, 15, 3);
    ctx.fill();
    ctx.stroke();
    if (lootCount > 0) {
      // Golden buckle & glint showing stolen treasure inside
      ctx.fillStyle = "#ffd97d";
      ctx.fillRect(-11.5, -2.5, 3.5, 5);
      const glint = 0.5 + 0.5 * Math.sin(elapsed * 7);
      ctx.fillStyle = `rgba(255, 244, 190, ${0.4 + glint * 0.5})`;
      ctx.beginPath();
      ctx.arc(-10, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Animated gloved arms swinging with walk cycle
    const armSwing = stride * 5.2;
    ctx.fillStyle = "#202738";
    ctx.strokeStyle = "#10141e";
    ctx.lineWidth = 1.3;
    // Left arm
    roundRect(ctx, -4 - armSwing, -13.5, 11, 5.2, 2.6);
    ctx.fill();
    ctx.stroke();
    // Left glove
    ctx.fillStyle = "#11131a";
    ctx.beginPath();
    ctx.arc(6.5 - armSwing, -11, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Right arm
    ctx.fillStyle = "#202738";
    roundRect(ctx, -4 + armSwing, 8.3, 11, 5.2, 2.6);
    ctx.fill();
    ctx.stroke();
    // Right glove
    ctx.fillStyle = "#11131a";
    ctx.beginPath();
    ctx.arc(6.5 + armSwing, 11, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // 5. Trench coat / shoulders torso
    const coatGrad = ctx.createLinearGradient(-8, -11, 8, 11);
    coatGrad.addColorStop(0, "#2b3347");
    coatGrad.addColorStop(0.55, "#1a202e");
    coatGrad.addColorStop(1, "#121621");
    ctx.fillStyle = coatGrad;
    ctx.strokeStyle = "#e5b95c";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(-1, 0, 8.8, 11.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Belt smoke canister indicator on right hip
    if (smokeCharges > 0) {
      ctx.fillStyle = "#9ad0f5";
      ctx.strokeStyle = "#29384d";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(-5.5, 9.5, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 6. Crimson scarf collar wrap
    ctx.strokeStyle = "#c9384f";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0.5, 0, 7.6, Math.PI * 0.45, Math.PI * 1.55);
    ctx.stroke();

    // 7. Head (balaclava / stealth beanie)
    const headGrad = ctx.createRadialGradient(1, -2, 1, 2, 0, 8.5);
    headGrad.addColorStop(0, "#353f54");
    headGrad.addColorStop(1, "#151924");
    ctx.fillStyle = headGrad;
    ctx.strokeStyle = "#0e1118";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(2.2, 0, 7.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Beanie ribbed cuff band
    ctx.strokeStyle = "#48546e";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(1.2, 0, 6.2, Math.PI * 0.55, Math.PI * 1.45);
    ctx.stroke();

    // Classic thief domino mask band
    ctx.fillStyle = "#0c0f15";
    roundRect(ctx, 4.4, -5.8, 4.2, 11.6, 2);
    ctx.fill();

    // Expressive eyes (periodic blink & narrowed focus when sprinting)
    const isBlinking = Math.sin(elapsed * 1.9) > 0.985;
    if (!isBlinking) {
      const eyeH = sprinting ? 1.9 : 2.6;
      ctx.fillStyle = "#f4f8ff";
      roundRect(ctx, 5.8, -4.3, 2.3, eyeH, 0.9);
      ctx.fill();
      roundRect(ctx, 5.8, 1.7 + (2.6 - eyeH), 2.3, eyeH, 0.9);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Draws the non-playable partner thief attached to the player in Wing 3.
   */
  function drawPartnerSprite(ctx, opts) {
    const {
      x,
      y,
      angle,
      moving,
      walkPhase,
      elapsed,
      hasNecklace,
      hiddenInSmoke,
    } = opts;

    const stride = moving ? Math.sin(walkPhase * 9.5 + 0.9) : 0;
    const bob = moving ? Math.abs(Math.cos(walkPhase * 9.5 + 0.9)) * 1.4 : Math.sin(elapsed * 2.4 + 1) * 0.5;

    ctx.save();
    ctx.translate(x, y);

    // Ground shadow
    ctx.fillStyle = "rgba(8, 12, 20, 0.28)";
    ctx.beginPath();
    ctx.ellipse(2, 5.5, 11.5, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();

    if (hiddenInSmoke) {
      ctx.globalAlpha = 0.62;
    }

    ctx.rotate(angle);
    ctx.translate(0, -bob * 0.5);

    // Trailing teal-gold scarf
    const flutter = Math.sin(elapsed * 10 + walkPhase * 4) * (moving ? 3.5 : 1.2);
    ctx.strokeStyle = "#2bb89c";
    ctx.lineWidth = 3.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-5, 2.5);
    ctx.quadraticCurveTo(-11, 4 + flutter * 0.6, -17, 1.5 + flutter);
    ctx.stroke();

    // Boots
    ctx.fillStyle = "#11151f";
    roundRect(ctx, -2.5 + stride * 5.2, -9, 8, 4.6, 2);
    ctx.fill();
    roundRect(ctx, -2.5 - stride * 5.2, 4.4, 8, 4.6, 2);
    ctx.fill();

    // Velvet jewel box / satchel on back (glows gold once Royal Necklace is stolen!)
    ctx.fillStyle = hasNecklace ? "#7a2333" : "#2f2a2a";
    ctx.strokeStyle = hasNecklace ? "#ffd97d" : "#221e24";
    ctx.lineWidth = 1.4;
    roundRect(ctx, -12, -6.5, 7.5, 13, 2.6);
    ctx.fill();
    ctx.stroke();
    if (hasNecklace) {
      const glint = 0.55 + 0.45 * Math.sin(elapsed * 8);
      ctx.fillStyle = `rgba(255, 232, 138, ${glint})`;
      ctx.beginPath();
      ctx.arc(-8.2, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Arms
    const armSwing = stride * 4.2;
    ctx.fillStyle = "#1d3840";
    roundRect(ctx, -3.5 - armSwing, -11.8, 9.5, 4.5, 2.2);
    ctx.fill();
    roundRect(ctx, -3.5 + armSwing, 7.3, 9.5, 4.5, 2.2);
    ctx.fill();

    // Stealth suit torso (emerald-teal accent)
    ctx.fillStyle = "#1a2833";
    ctx.strokeStyle = "#4de3b2";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(-0.8, 0, 7.8, 9.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Scarf collar
    ctx.strokeStyle = "#2bb89c";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0.4, 0, 6.8, Math.PI * 0.45, Math.PI * 1.55);
    ctx.stroke();

    // Head
    ctx.fillStyle = "#232d3f";
    ctx.strokeStyle = "#0e1118";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(2, 0, 6.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Mask & eyes
    ctx.fillStyle = "#0c0f15";
    roundRect(ctx, 4.0, -5.0, 3.6, 10, 1.8);
    ctx.fill();
    const isBlinking = Math.sin(elapsed * 2.1 + 1.4) > 0.985;
    if (!isBlinking) {
      ctx.fillStyle = "#d9fff4";
      roundRect(ctx, 5.1, -3.7, 2.0, 2.2, 0.8);
      ctx.fill();
      roundRect(ctx, 5.1, 1.5, 2.0, 2.2, 0.8);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Draws an animated museum security guard sprite.
   */
  function drawGuardSprite(ctx, opts) {
    const {
      x,
      y,
      angle,
      role,
      state,
      alert,
      moving,
      elapsed,
      phaseOffset,
    } = opts;

    const stride = moving ? Math.sin(elapsed * (state === "alert" ? 13 : 8.2) + phaseOffset) : 0;
    const bob = moving ? Math.abs(Math.cos(elapsed * (state === "alert" ? 13 : 8.2) + phaseOffset)) * 1.3 : Math.sin(elapsed * 2.2 + phaseOffset) * 0.4;

    const bodyDark =
      role === "captain" ? "#3b2333" : role === "sentry" ? "#1c4a58" : "#223457";
    const bodyLight =
      role === "captain" ? "#5a3249" : role === "sentry" ? "#286b7d" : "#344e7d";
    const trimColor =
      role === "captain" ? "#e5b95c" : role === "sentry" ? "#6fd6e8" : "#10192b";

    // Subtle radial alert meter when suspicious/alert
    if (alert > 0.04) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, 19.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * alert);
      ctx.strokeStyle = state === "alert" ? "#ff4c62" : "#ffae42";
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(x, y);

    // Drop shadow
    ctx.fillStyle = "rgba(8, 12, 20, 0.28)";
    ctx.beginPath();
    ctx.ellipse(2, 6, 14.5, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(angle);
    ctx.translate(0, -bob * 0.5);

    // Animated boots
    ctx.fillStyle = "#11151f";
    roundRect(ctx, -3 + stride * 5.8, -11, 9.5, 5.2, 2.2);
    ctx.fill();
    roundRect(ctx, -3 - stride * 5.8, 5.8, 9.5, 5.2, 2.2);
    ctx.fill();

    // Swinging arms
    const armSwing = stride * 4.0;
    ctx.fillStyle = bodyDark;
    ctx.strokeStyle = "#10141e";
    ctx.lineWidth = 1.2;
    roundRect(ctx, -3 - armSwing, -14.2, 10.5, 5.2, 2.5);
    ctx.fill();
    ctx.stroke();
    // Right arm holding flashlight forward
    roundRect(ctx, -1, 8.8, 12.5, 5.2, 2.5);
    ctx.fill();
    ctx.stroke();

    // Metallic flashlight + glowing lens flare
    ctx.fillStyle = "#485266";
    roundRect(ctx, 10, 8.2, 9, 5.6, 1.5);
    ctx.fill();
    const flare = 0.75 + 0.25 * Math.sin(elapsed * 10 + phaseOffset);
    ctx.fillStyle = state === "alert" ? `rgba(255, 105, 120, ${flare})` : `rgba(255, 232, 152, ${flare})`;
    ctx.beginPath();
    ctx.arc(19.5, 11, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Tailored uniform torso
    const torsoGrad = ctx.createLinearGradient(-8, -11, 8, 11);
    torsoGrad.addColorStop(0, bodyLight);
    torsoGrad.addColorStop(1, bodyDark);
    ctx.fillStyle = torsoGrad;
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = role === "patrol" ? 1.8 : 2.1;
    ctx.beginPath();
    ctx.ellipse(-1, 0, 9.5, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Captain gold epaulettes
    if (role === "captain") {
      ctx.fillStyle = "#ffd97d";
      roundRect(ctx, -3, -12.5, 5, 3, 1);
      ctx.fill();
      roundRect(ctx, -3, 9.5, 5, 3, 1);
      ctx.fill();
    }

    // Security peaked cap + shiny visor + gold emblem
    ctx.fillStyle = bodyDark;
    ctx.strokeStyle = "#0e121a";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(1.8, 0, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glossy visor brim
    ctx.fillStyle = "#0b0e14";
    ctx.beginPath();
    ctx.arc(4.2, 0, 7.2, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.fill();

    // Gold cap badge
    ctx.fillStyle = role === "sentry" ? "#8cefff" : "#ffd97d";
    ctx.beginPath();
    ctx.arc(6.5, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Alert floating symbol (! / ?)
    if (state !== "patrol") {
      const pop = 1 + 0.12 * Math.sin(elapsed * 14);
      ctx.save();
      ctx.translate(x, y - 24);
      ctx.scale(pop, pop);
      ctx.font = "bold 19px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = state === "alert" ? "#ff4c62" : "#ffae42";
      ctx.strokeStyle = "rgba(10, 12, 18, 0.85)";
      ctx.lineWidth = 3;
      ctx.strokeText(state === "alert" ? "!" : "?", 0, 0);
      ctx.fillText(state === "alert" ? "!" : "?", 0, 0);
      ctx.restore();
    }
  }

  return {
    drawPlayerSprite,
    drawPartnerSprite,
    drawGuardSprite,
  };
})();
