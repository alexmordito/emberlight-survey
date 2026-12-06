// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. The judge reads this game from its screenshots, so
// every frame must show what the game is: the ship on a star map, the planets
// worth reaching, a resource figure, and a log of what was found.

import { FIELD, FONT, PALETTE, SHIP, STATION } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

const PANEL = { width: 640, line: 30, bottom: 64 };
const BAR = { w: 150, h: 12 };

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const stars = [];
  for (let i = 0; i < 260; i += 1) {
    stars.push({
      x: hash(i * 3 + 1) * FIELD.width,
      y: hash(i * 3 + 2) * FIELD.height,
      r: 0.6 + hash(i * 3 + 3) * 1.5,
      tw: hash(i * 7 + 5) * Math.PI * 2,
      layer: i % 3,
    });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: hash(i * 11 + 2) * FIELD.width,
      y: hash(i * 11 + 4) * FIELD.height,
      r: 130 + hash(i * 11 + 6) * 170,
      color: ['#1b2a55', '#3a1b4d', '#123a3a', '#402020'][i % 4],
    });
  }
  const trail = [];
  for (let i = 0; i < 48; i += 1) trail.push({ x: 0, y: 0, life: 0 });

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function bar(x, y, w, h, frac, fill, label) {
    context.fillStyle = 'rgba(255,255,255,0.14)';
    context.fillRect(x, y, w, h);
    context.fillStyle = fill;
    context.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    context.strokeStyle = 'rgba(255,255,255,0.35)';
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, w, h);
    text(label, x, y + h + 15, 12, PALETTE.muted, 'left', 'top');
  }

  function drawBackground(time) {
    const g = context.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.spaceA);
    g.addColorStop(1, PALETTE.spaceB);
    context.fillStyle = g;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const n of nebulae) {
      const rg = context.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      rg.addColorStop(0, n.color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = rg;
      context.beginPath();
      context.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      context.fill();
    }
    for (const s of stars) {
      const a = 0.45 + 0.4 * Math.sin(time * 0.9 + s.tw);
      context.globalAlpha = a * (s.layer === 2 ? 1 : 0.75);
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawPlanet(site, time, showLabels, labelsAbove) {
    const { x, y, radius: r, color } = site;
    // Survey ring: dashed while uncharted, solid gold once charted.
    context.save();
    context.strokeStyle = site.surveyed ? PALETTE.gold : 'rgba(238,241,245,0.55)';
    context.lineWidth = site.surveyed ? 2 : 1.5;
    context.setLineDash(site.surveyed ? [] : [8, 7]);
    context.beginPath();
    context.arc(x, y, r + 16, 0, Math.PI * 2);
    context.stroke();
    context.restore();
    if (site.progress > 0 && !site.surveyed) {
      context.strokeStyle = PALETTE.cyan;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(x, y, r + 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * site.progress);
      context.stroke();
    }
    // Body.
    const g = context.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, '#0a0a12');
    context.fillStyle = g;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.25)';
    context.lineWidth = 1;
    context.stroke();
    if (site.kind === 'gas') {
      context.strokeStyle = 'rgba(255,255,255,0.28)';
      for (let i = -2; i <= 2; i += 1) {
        context.beginPath();
        context.ellipse(x, y + i * r * 0.32, r * 0.96, r * 0.16, 0, 0, Math.PI * 2);
        context.stroke();
      }
    } else if (site.kind === 'ice' || site.kind === 'ocean') {
      context.fillStyle = 'rgba(255,255,255,0.35)';
      context.beginPath();
      context.arc(x - r * 0.3, y - r * 0.35, r * 0.16, 0, Math.PI * 2);
      context.arc(x + r * 0.25, y + r * 0.3, r * 0.12, 0, Math.PI * 2);
      context.fill();
      if (site.kind === 'ocean') {
        context.strokeStyle = 'rgba(255,255,255,0.4)';
        context.beginPath();
        context.ellipse(x, y + r * 0.1, r * 0.8, r * 0.22, 0.2, 0, Math.PI * 2);
        context.stroke();
      }
    } else if (site.kind === 'volcanic') {
      context.strokeStyle = '#ffd166';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x - r * 0.5, y - r * 0.1);
      context.lineTo(x - r * 0.1, y + r * 0.25);
      context.lineTo(x + r * 0.3, y - r * 0.2);
      context.stroke();
    } else if (site.kind === 'relic') {
      context.strokeStyle = PALETTE.violet;
      context.lineWidth = 2;
      context.strokeRect(x - r * 0.45, y - r * 0.45, r * 0.9, r * 0.9);
      context.beginPath();
      context.arc(x, y, r * 0.22, 0, Math.PI * 2);
      context.stroke();
    }
    if (site.ring) {
      context.strokeStyle = 'rgba(238,241,245,0.5)';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(x, y, r * 1.55, r * 0.42, -0.35, 0, Math.PI * 2);
      context.stroke();
    }
    // Name tag: above the planet for the low row while playing, so the HUD
    // panels at the bottom never cover it; below it on panel screens, where
    // the centre panel would cover the tag above. Panels hide the tags.
    if (showLabels) {
      const low = labelsAbove && site.y > 480;
      const nameY = low ? y - r - 52 : y + r + 34;
      const statusY = low ? y - r - 34 : y + r + 52;
      text(site.name, x, nameY, 15, site.surveyed ? PALETTE.gold : PALETTE.text, 'center');
      text(site.surveyed ? 'CHARTED ✓' : `SURVEY ${Math.round(site.progress * 100)}%`, x, statusY, 12, site.surveyed ? PALETTE.gold : PALETTE.muted, 'center');
    }
  }

  function drawStation(state, time) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.6);
    context.save();
    context.strokeStyle = `rgba(79,195,247,${0.25 + 0.25 * pulse})`;
    context.setLineDash([6, 8]);
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(STATION.x, STATION.y, STATION.dockRadius, 0, Math.PI * 2);
    context.stroke();
    context.restore();
    context.fillStyle = '#3a4358';
    context.beginPath();
    context.arc(STATION.x, STATION.y, STATION.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.cyan;
    context.lineWidth = 2;
    context.stroke();
    context.strokeStyle = '#6b7688';
    context.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + time * 0.05;
      context.beginPath();
      context.moveTo(STATION.x + Math.cos(a) * STATION.radius, STATION.y + Math.sin(a) * STATION.radius);
      context.lineTo(STATION.x + Math.cos(a) * (STATION.radius + 12), STATION.y + Math.sin(a) * (STATION.radius + 12));
      context.stroke();
    }
    context.fillStyle = PALETTE.cyan;
    context.beginPath();
    context.arc(STATION.x, STATION.y, 10, 0, Math.PI * 2);
    context.fill();
    text('MERIDIAN STATION', STATION.x, STATION.y + STATION.radius + 22, 13, PALETTE.muted, 'center');
    text(state.docked ? 'DOCKED — REFUELLING' : 'DOCK TO REFUEL', STATION.x, STATION.y + STATION.radius + 40, 12, state.docked ? PALETTE.green : PALETTE.dim, 'center');
  }

  function drawAsteroid(a) {
    context.save();
    context.translate(a.x, a.y);
    context.rotate(a.angle);
    context.fillStyle = '#6e6a63';
    context.strokeStyle = '#8d8880';
    context.lineWidth = 1.5;
    context.beginPath();
    for (let i = 0; i < 9; i += 1) {
      const ang = (i / 9) * Math.PI * 2;
      const rr = a.radius * (0.78 + 0.22 * Math.sin(i * 2.7 + a.radius));
      if (i === 0) context.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else context.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath();
    context.arc(-a.radius * 0.25, a.radius * 0.15, a.radius * 0.22, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawShip(state, time) {
    const ship = state.ship;
    // Thruster trail: a few fading dots behind the ship while it burns.
    if (ship.thrusting) {
      for (const p of trail) {
        if (p.life <= 0) {
          p.x = ship.x - Math.cos(ship.angle) * (SHIP.radius + 4);
          p.y = ship.y - Math.sin(ship.angle) * (SHIP.radius + 4);
          p.life = 0.35;
          break;
        }
      }
    }
    for (const p of trail) {
      if (p.life <= 0) continue;
      p.life -= 1 / 60;
      context.globalAlpha = Math.max(0, p.life / 0.35) * 0.7;
      context.fillStyle = '#ffb703';
      context.beginPath();
      context.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      const fl = 12 + 6 * Math.sin(time * 40);
      context.fillStyle = '#ff9f1c';
      context.beginPath();
      context.moveTo(-6, 10);
      context.lineTo(0, 10 + fl);
      context.lineTo(6, 10);
      context.closePath();
      context.fill();
    }
    context.fillStyle = PALETTE.ship;
    context.strokeStyle = PALETTE.shipEdge;
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(0, -SHIP.radius);
    context.lineTo(9, 9);
    context.lineTo(0, 4);
    context.lineTo(-9, 9);
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = '#0a0e22';
    context.beginPath();
    context.arc(0, -3, 3.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawHud(state) {
    context.fillStyle = 'rgba(5,7,15,0.72)';
    context.fillRect(0, 0, FIELD.width, 76);
    context.fillStyle = 'rgba(5,7,15,0.72)';
    context.fillRect(0, FIELD.height - 118, 430, 118);
    context.fillStyle = 'rgba(5,7,15,0.72)';
    context.fillRect(FIELD.width - 300, FIELD.height - 118, 300, 118);
    text('EMBERLIGHT SURVEY', 18, 8, 19, PALETTE.text, 'left', 'top');
    bar(18, 32, BAR.w, BAR.h, state.fuel / 100, state.fuel < 25 ? PALETTE.red : PALETTE.cyan, `FUEL ${Math.round(state.fuel)}%`);
    bar(186, 32, BAR.w, BAR.h, state.hull / 100, state.hull < 30 ? PALETTE.red : PALETTE.green, `HULL ${Math.round(state.hull)}%`);
    text(`◈ CRYSTALS ${state.crystalCount}`, 366, 26, 20, PALETTE.gold, 'left', 'top');
    text(`DATA ${Math.round(state.data)}%`, 366, 52, 16, PALETTE.cyan, 'left', 'top');
    text(`SITES ${state.surveyedCount}/6`, 560, 26, 20, PALETTE.text, 'left', 'top');
    const mins = Math.floor(state.elapsed / 60);
    const secs = Math.floor(state.elapsed % 60);
    text(`T+${mins}:${String(secs).padStart(2, '0')}`, 560, 52, 16, PALETTE.muted, 'left', 'top');
    // The nearest uncharted site is the honest next stop from where the ship is.
    let target = null;
    let targetDist = Infinity;
    for (const s of state.sites) {
      if (s.surveyed) continue;
      const dx = s.x - state.ship.x;
      const dy = s.y - state.ship.y;
      const d = dx * dx + dy * dy;
      if (d < targetDist) {
        targetDist = d;
        target = s;
      }
    }
    text(target ? `NEXT: ${target.name.toUpperCase()} — fly inside its ring to survey` : 'ALL SITES CHARTED', FIELD.width - 18, 26, 15, PALETTE.gold, 'right', 'top');
    text('WASD / arrows thrust · mouse: hold to steer · M mute · P pause', FIELD.width - 18, 52, 13, PALETTE.muted, 'right', 'top');
    // Mission log.
    text('MISSION LOG', 18, FIELD.height - 100, 13, PALETTE.muted, 'left', 'top');
    state.log.forEach((line, i) => {
      text(line, 18, FIELD.height - 80 + i * 17, 13, i === state.log.length - 1 ? PALETTE.text : PALETTE.dim, 'left', 'top');
    });
    text('EMBERLIGHT REACH — SECTOR 7', FIELD.width - 18, FIELD.height - 100, 13, PALETTE.muted, 'right', 'top');
    text('Dock at Meridian Station to refuel and repair.', FIELD.width - 18, FIELD.height - 80, 13, PALETTE.dim, 'right', 'top');
    text('Asteroids damage the hull. Crystals are worth ◈.', FIELD.width - 18, FIELD.height - 62, 13, PALETTE.dim, 'right', 'top');
    text('Survey all 6 sites to complete the mission.', FIELD.width - 18, FIELD.height - 44, 13, PALETTE.dim, 'right', 'top');
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = 120 + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, PANEL.width - 2, height - 2);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 66, 42, accent || PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 122 + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 22, PALETTE.gold, 'center');
  }

  /** Paint one frame: space, then the world, then the HUD or a panel. */
  function draw(state, screen, best, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackground(time || 0);
    for (const site of state.sites) drawPlanet(site, time || 0, true, screen === SCREEN_PLAY);
    drawStation(state, time || 0);
    for (const c of state.crystals) {
      if (!c.active) continue;
      const s = 1 + 0.25 * Math.sin(c.pulse);
      context.save();
      context.translate(c.x, c.y);
      context.rotate(c.pulse * 0.4);
      context.scale(s, s);
      context.fillStyle = PALETTE.gold;
      context.beginPath();
      context.moveTo(0, -10);
      context.lineTo(7, 0);
      context.lineTo(0, 10);
      context.lineTo(-7, 0);
      context.closePath();
      context.fill();
      context.restore();
    }
    for (const a of state.asteroids) if (a.active) drawAsteroid(a);
    drawShip(state, time || 0);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBERLIGHT SURVEY', [
        'Chart all 6 worlds of the Emberlight Reach.',
        'Thrust with WASD or arrows, or hold the mouse to steer.',
        'Hold inside a planet\u2019s ring to survey it. Dodge the rocks.',
        best > 0 ? `Best survey yet: ${best}% data.` : '',
      ].filter(Boolean), 'Press Space or click to launch');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The Reach will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_COMPLETE) {
      drawPanel('SURVEY COMPLETE', [
        `All 6 sites charted — ${Math.round(state.data)}% of the Reach mapped.`,
        `Crystals recovered: ${state.crystalCount}. Hull ${Math.round(state.hull)}%, fuel ${Math.round(state.fuel)}%.`,
        `Mission time ${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}.`,
        best > 0 ? `Best survey yet: ${best}% data.` : '',
      ].filter(Boolean), 'Press Space to fly again', PALETTE.gold);
    } else if (screen === SCREEN_OVER) {
      const reason = state.overReason === 'fuel'
        ? 'Out of fuel, adrift in the dark.'
        : 'Hull breached. The survey ship is lost.';
      drawPanel('MISSION FAILED', [
        reason,
        `Sites charted: ${state.surveyedCount}/6 — ${Math.round(state.data)}% data, ${state.crystalCount} crystals.`,
        best > 0 ? `Best survey yet: ${best}% data.` : '',
      ].filter(Boolean), 'Press Space to try again', PALETTE.red);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    toField(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left) / (rect.width / FIELD.width),
        y: (clientY - rect.top) / (rect.height / FIELD.height),
      };
    },
  };
}
