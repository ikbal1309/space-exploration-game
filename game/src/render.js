// Everything the player sees, drawn with canvas vectors — no image files. A camera
// follows the ship through the star system; the HUD, the discovery log and a minimap
// are drawn in screen space on top. Five screens: title, play, paused, win, over.

import { FONT, PALETTE, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

/** Fixed nebulae, painted behind the stars so the system has depth. */
const NEBULAE = [
  { x: -1800, y: -1400, r: 900, color: 'rgba(88, 60, 160, 0.20)' },
  { x: 1500, y: 1200, r: 1000, color: 'rgba(30, 90, 120, 0.18)' },
  { x: 600, y: -1900, r: 800, color: 'rgba(160, 60, 90, 0.14)' },
  { x: -900, y: 1800, r: 850, color: 'rgba(40, 110, 90, 0.15)' },
];

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

function drawPlanet(ctx, p, pos, time) {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(0, 0, p.radius * 0.7, 0, 0, p.radius * 1.5);
  glow.addColorStop(0, p.accent + '44');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius * 1.5, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  const body = ctx.createRadialGradient(-p.radius * 0.35, -p.radius * 0.35, p.radius * 0.1, 0, 0, p.radius);
  body.addColorStop(0, p.color);
  body.addColorStop(1, p.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface marks by kind.
  ctx.strokeStyle = p.dark;
  ctx.fillStyle = p.dark;
  if (p.kind === 'gas') {
    ctx.lineWidth = 5;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.ellipse(0, i * p.radius * 0.32, p.radius * 0.95, p.radius * 0.12, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.ellipse(p.radius * 0.3, p.radius * 0.15, p.radius * 0.22, p.radius * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'ocean') {
    ctx.fillStyle = p.accent;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(-p.radius * 0.25, -p.radius * 0.1, p.radius * 0.4, p.radius * 0.18, 0.4, 0, Math.PI * 2);
    ctx.ellipse(p.radius * 0.3, p.radius * 0.35, p.radius * 0.3, p.radius * 0.14, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (p.kind === 'ice' || p.kind === 'dead') {
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + 0.7;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * p.radius * 0.55, Math.sin(a) * p.radius * 0.55, p.radius * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(-p.radius * 0.7, p.radius * 0.2);
    ctx.lineTo(-p.radius * 0.1, -p.radius * 0.3);
    ctx.lineTo(p.radius * 0.5, p.radius * 0.1);
    ctx.lineTo(p.radius * 0.75, p.radius * 0.5);
    ctx.lineTo(0, p.radius * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Relic marker: a pulsing gold ring on unscanned relic worlds.
  if (p.relic && !p.harvested) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.strokeStyle = `rgba(255, 209, 102, ${0.45 + 0.45 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 10 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Name label.
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(p.name + (p.scanned ? '' : '  ?'), 0, p.radius + 8);
  ctx.restore();
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 18 + Math.sin(time * 40) * 6;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 200, 90, 0.9)');
    flame.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart with swept wings.
  ctx.fillStyle = ship.invulnerable > 0 && Math.floor(time * 10) % 2 === 0 ? '#ffffff' : PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-6, -4);
  ctx.lineTo(-6, 4);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.shipAccent;
  ctx.beginPath();
  ctx.arc(4, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStation(ctx, station, time) {
  ctx.save();
  ctx.translate(station.x, station.y);
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = PALETTE.station;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, station.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-station.radius - 14, 0);
  ctx.lineTo(-station.radius + 4, 0);
  ctx.moveTo(station.radius - 4, 0);
  ctx.lineTo(station.radius + 14, 0);
  ctx.moveTo(0, -station.radius - 14);
  ctx.lineTo(0, -station.radius + 4);
  ctx.moveTo(0, station.radius - 4);
  ctx.lineTo(0, station.radius + 14);
  ctx.stroke();
  ctx.fillStyle = PALETTE.station;
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Beacon Station', station.x, station.y + station.radius + 8);
}

function drawMinimap(ctx, state, world) {
  const size = 190;
  const x0 = VIEW.width - size - 14;
  const y0 = VIEW.height - size - 14;
  const scale = size / (WORLD.half * 2);
  ctx.fillStyle = 'rgba(5, 8, 18, 0.8)';
  ctx.fillRect(x0, y0, size, size);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.strokeRect(x0 + 0.5, y0 + 0.5, size, size);
  const px = (wx) => x0 + (wx + WORLD.half) * scale;
  const py = (wy) => y0 + (wy + WORLD.half) * scale;
  ctx.fillStyle = PALETTE.star;
  ctx.beginPath();
  ctx.arc(px(0), py(0), 4, 0, Math.PI * 2);
  ctx.fill();
  for (const p of state.planets) {
    const pos = world.planetPos(p);
    ctx.fillStyle = p.relic && !p.harvested ? PALETTE.relic : p.color;
    ctx.beginPath();
    ctx.arc(px(pos.x), py(pos.y), p.relic && !p.harvested ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.station;
  ctx.fillRect(px(state.station.x) - 3, py(state.station.y) - 3, 6, 6);
  if (state.target) {
    ctx.strokeStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(px(state.target.x), py(state.target.y), 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px(state.ship.x), py(state.ship.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('SYSTEM MAP', x0 + 6, y0 + 5);
}

function drawHud(ctx, state, world) {
  const ship = state.ship;
  // Top bar.
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, VIEW.width, 54);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.beginPath();
  ctx.moveTo(0, 54.5);
  ctx.lineTo(VIEW.width, 54.5);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText('ASTRAEA', 16, 28);
  bar(ctx, 140, 17, 150, 20, ship.fuel / 100, PALETTE.fuel, `FUEL ${Math.round(ship.fuel)}`);
  bar(ctx, 306, 17, 150, 20, ship.hull / 100, ship.hull < 30 ? PALETTE.danger : PALETTE.hull, `HULL ${Math.round(ship.hull)}`);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(`⛏ ${ship.minerals} minerals`, 480, 28);
  ctx.fillStyle = PALETTE.data;
  ctx.fillText(`◈ ${ship.data} data`, 620, 28);
  ctx.fillStyle = PALETTE.relic;
  ctx.fillText(`✦ Relics ${ship.relics}/3`, 730, 28);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`Mission ${fmtTime(state.time)}`, VIEW.width - 16, 28);
  ctx.textAlign = 'left';

  // Objective line under the bar.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `13px ${FONT}`;
  const objective = ship.relics >= 3
    ? 'All relics aboard — dock at Beacon Station to complete the mission.'
    : `Find the 3 relics on Tarn, Ossuary and Halo — scan a planet (E), then survey it (hold Space).`;
  ctx.fillText(objective, 16, 72);

  // Discovery log, bottom-left.
  const lx = 16;
  let ly = VIEW.height - 16 - state.log.length * 20;
  ctx.font = `13px ${FONT}`;
  for (const entry of state.log) {
    const w = ctx.measureText(entry.text).width + 16;
    ctx.fillStyle = 'rgba(5, 8, 18, 0.72)';
    ctx.fillRect(lx - 8, ly - 10, w, 18);
    ctx.fillStyle = entry.text.startsWith('RELIC') ? PALETTE.relic : PALETTE.text;
    ctx.fillText(entry.text, lx, ly);
    ly += 20;
  }

  // Warnings.
  let warnY = 96;
  ctx.font = `bold 14px ${FONT}`;
  if (ship.fuel < 25 && !ship.docked) {
    ctx.fillStyle = PALETTE.danger;
    ctx.fillText('⚠ LOW FUEL — scoop at Keth or dock at Beacon Station', 16, warnY);
    warnY += 22;
  }
  if (ship.inStorm) {
    ctx.fillStyle = PALETTE.danger;
    ctx.fillText('⚠ SOLAR STORM — fuel draining', 16, warnY);
    warnY += 22;
  }
  if (ship.overheating) {
    ctx.fillStyle = PALETTE.danger;
    ctx.fillText('⚠ TOO CLOSE TO THE STAR — hull burning', 16, warnY);
    warnY += 22;
  }

  // Scan / harvest progress ring around the ship is drawn in world space; here the label.
  if (state.scan.planet) {
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`Scanning ${state.scan.planet.name}… ${Math.round((state.scan.progress / 1.2) * 100)}%`, VIEW.width / 2, VIEW.height - 40);
    ctx.textAlign = 'left';
  } else if (state.harvest.planet) {
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`Surveying ${state.harvest.planet.name}… ${Math.round((state.harvest.progress / 2.0) * 100)}%`, VIEW.width / 2, VIEW.height - 40);
    ctx.textAlign = 'left';
  } else if (ship.docked) {
    ctx.fillStyle = PALETTE.station;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Docked at Beacon Station — refuelling and repairs', VIEW.width / 2, VIEW.height - 40);
    ctx.textAlign = 'left';
  } else if (ship.scooping) {
    ctx.fillStyle = PALETTE.fuel;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Scooping fuel from Keth…', VIEW.width / 2, VIEW.height - 40);
    ctx.textAlign = 'left';
  }

  // Controls hint, bottom-right above the minimap.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('W/↑ thrust · A D steer · S brake · Click: autopilot · E scan · Space survey · P pause', VIEW.width - 220, VIEW.height - 24);
  ctx.textAlign = 'left';

  drawMinimap(ctx, state, world);
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText(title, VIEW.width / 2, 190);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `19px ${FONT}`;
  let y = 250;
  for (const line of lines) {
    ctx.fillText(line, VIEW.width / 2, y);
    y += 32;
  }
  ctx.textAlign = 'left';
}

/** Create the renderer for a canvas; draw(state, screen, bestSeconds) paints one frame. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = Math.round(VIEW.width * scale * dpr);
    canvas.height = Math.round(VIEW.height * scale * dpr);
    canvas.style.width = `${Math.round(VIEW.width * scale)}px`;
    canvas.style.height = `${Math.round(VIEW.height * scale)}px`;
    return { scale, dpr };
  }

  let view = resize();
  window.addEventListener('resize', () => { view = resize(); });

  /** Convert a canvas CSS-pixel point to world coordinates (for click-to-fly). */
  function screenToWorld(sx, sy, state) {
    const cam = camera(state);
    return {
      x: cam.x + (sx / view.scale - VIEW.width / 2) / view.zoom,
      y: cam.y + (sy / view.scale - VIEW.height / 2) / view.zoom,
    };
  }

  function camera(state) {
    // Zoom out slightly when the ship is fast, so the player sees where it is going.
    const speed = Math.hypot(state.ship.vx, state.ship.vy);
    const zoom = speed > 260 ? 0.8 : speed > 150 ? 0.9 : 1;
    const half = { x: (VIEW.width / 2) / zoom, y: (VIEW.height / 2) / zoom };
    const x = Math.max(-WORLD.half + half.x, Math.min(WORLD.half - half.x, state.ship.x));
    const y = Math.max(-WORLD.half + half.y, Math.min(WORLD.half - half.y, state.ship.y));
    return { x, y, zoom };
  }

  function drawWorld(state, world) {
    const cam = camera(state);
    ctx.save();
    ctx.scale(view.scale * view.dpr, view.scale * view.dpr);
    ctx.translate(VIEW.width / 2, VIEW.height / 2);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    for (const n of NEBULAE) {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }

    ctx.fillStyle = '#ffffff';
    for (const s of state.stars) {
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(state.time * 0.8 + s.twinkle));
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;

    // Orbit rings.
    ctx.strokeStyle = 'rgba(147, 163, 196, 0.16)';
    ctx.lineWidth = 1;
    for (const p of state.planets) {
      ctx.beginPath();
      ctx.arc(0, 0, p.orbit, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, state.station.orbit, 0, Math.PI * 2);
    ctx.stroke();

    // The star.
    const starGlow = ctx.createRadialGradient(0, 0, 40, 0, 0, 260);
    starGlow.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
    starGlow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = starGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 260, 0, Math.PI * 2);
    ctx.fill();
    const starBody = ctx.createRadialGradient(-20, -20, 10, 0, 0, state.star.radius);
    starBody.addColorStop(0, '#fff3c4');
    starBody.addColorStop(0.6, '#ffb347');
    starBody.addColorStop(1, '#ff7b2f');
    ctx.fillStyle = starBody;
    ctx.beginPath();
    ctx.arc(0, 0, state.star.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Ember Star', 0, state.star.radius + 22);

    // Solar storms.
    for (const s of state.storms) {
      ctx.fillStyle = PALETTE.storm;
      ctx.beginPath();
      ctx.arc(s.cx, s.cy, s.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 107, 107, 0.35)';
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(s.cx, s.cy, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Asteroids.
    for (const a of state.asteroids) {
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rot);
      ctx.fillStyle = a.shade;
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const ang = (i / 7) * Math.PI * 2;
        const r = a.radius * (0.75 + ((i * 37) % 10) / 28);
        if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    for (const p of state.planets) drawPlanet(ctx, p, world.planetPos(p), state.time);
    drawStation(ctx, state.station, state.time);

    // Autopilot destination marker and a faint guidance line to it.
    if (state.target) {
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.25)';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(state.ship.x, state.ship.y);
      ctx.lineTo(state.target.x, state.target.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.target.x, state.target.y, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(state.target.x - 18, state.target.y);
      ctx.lineTo(state.target.x + 18, state.target.y);
      ctx.moveTo(state.target.x, state.target.y - 18);
      ctx.lineTo(state.target.x, state.target.y + 18);
      ctx.stroke();
    }

    // Thrust trail.
    if (state.ship.thrusting) {
      ctx.strokeStyle = PALETTE.trail;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(state.ship.x - Math.cos(state.ship.angle) * 14, state.ship.y - Math.sin(state.ship.angle) * 14);
      ctx.lineTo(state.ship.x - Math.cos(state.ship.angle) * 44, state.ship.y - Math.sin(state.ship.angle) * 44);
      ctx.stroke();
    }

    drawShip(ctx, state.ship, state.time);

    // Scan / harvest ring around the active planet.
    const active = state.scan.planet || state.harvest.planet;
    if (active) {
      const pos = world.planetPos(active);
      const frac = state.scan.planet ? state.scan.progress / 1.2 : state.harvest.progress / 2.0;
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, active.radius + 18, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  return {
    screenToWorld,
    draw(state, world, screen, best) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = PALETTE.backdrop;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      view = { scale: canvas.width / (VIEW.width * view.dpr), dpr: view.dpr };
      if (screen === SCREEN_TITLE) {
        drawWorld(state, world);
        ctx.save();
        ctx.scale(view.scale * view.dpr, view.scale * view.dpr);
        overlay(ctx, 'ASTRAEA', [
          'Starlight Cartographer — a survey of the Ember system',
          'Pilot your ship, scan six worlds, and bring home the 3 lost relics.',
          '',
          'W / ↑ thrust · A D steer · S brake · Click: autopilot to a point',
          'E scan a nearby planet · hold Space to survey its surface',
          'Scoop fuel at Keth · dock at Beacon Station to refuel and repair',
          'Mind the asteroids, the solar storms — and the star itself.',
          '',
          'Press Enter or click to launch',
        ], PALETTE.accent);
        ctx.restore();
      } else if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        drawWorld(state, world);
        ctx.save();
        ctx.scale(view.scale * view.dpr, view.scale * view.dpr);
        drawHud(ctx, state, world);
        if (screen === SCREEN_PAUSED) {
          overlay(ctx, 'PAUSED', ['Press P or Enter to keep flying.'], PALETTE.text);
        }
        ctx.restore();
      } else if (screen === SCREEN_WIN) {
        drawWorld(state, world);
        ctx.save();
        ctx.scale(view.scale * view.dpr, view.scale * view.dpr);
        overlay(ctx, 'MISSION COMPLETE', [
          `All 3 relics recovered in ${fmtTime(state.time)}${best ? ` — best ${fmtTime(best)}` : ''}.`,
          `Relics: ${state.relicNames.join(' · ')}`,
          `Minerals ${state.ship.minerals} · survey data ${state.ship.data}`,
          'The Ember system is charted. Astraea comes home.',
          '',
          'Press Enter to fly again',
        ], PALETTE.relic);
        ctx.restore();
      } else {
        drawWorld(state, world);
        ctx.save();
        ctx.scale(view.scale * view.dpr, view.scale * view.dpr);
        overlay(ctx, 'ASTRAEA LOST', [
          state.overReason,
          `Relics ${state.ship.relics}/3 · minerals ${state.ship.minerals} · data ${state.ship.data}`,
          `Mission time ${fmtTime(state.time)}`,
          '',
          'Press Enter to launch again',
        ], PALETTE.danger);
        ctx.restore();
      }
    },
  };
}
