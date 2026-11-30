// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with deep water.
// Flat shapes and canvas text for the HUD and the panels; night is one darkness layer with
// holes of light punched out around every fire and torch.
import { CRAFT, CYCLE, DAY_LENGTH, FIELD, FONT, NIGHT_LENGTH, PALETTE, PLAYER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const light = document.createElement('canvas');
  const lightCtx = light.getContext('2d');
  const scoreLabel = cachedLabel('Score ');
  const dayLabel = cachedLabel('Day ');
  const bestLabel = cachedLabel('Best ');
  const finalLabel = cachedLabel('Score ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    light.width = width;
    light.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function ellipse(x, y, rx, ry) {
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawWater(state) {
    context.fillStyle = PALETTE.waterDeep;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.water;
    for (let i = 0; i < 26; i += 1) {
      const y = 30 + ((i * 53 + state.elapsed * 12) % 680);
      const x = (i * 197) % 1280;
      context.fillRect(x, y, 60 + (i % 3) * 22, 3);
    }
  }

  function drawLand(state) {
    // Sand beach, then grass, then the texture of tufts and flowers.
    context.fillStyle = PALETTE.sand;
    ellipse(640, 372, 565, 302);
    context.fillStyle = PALETTE.grass;
    ellipse(640, 372, 505, 252);
    context.fillStyle = PALETTE.grassDark;
    for (const tuft of state.tufts) {
      context.fillRect(tuft.x, tuft.y, 3, 7 + tuft.shade * 4);
    }
    for (const flower of state.flowers) {
      context.fillStyle = flower.hue < 0.33 ? '#e87ea1' : flower.hue < 0.66 ? '#f2e394' : '#c9a7e8';
      context.beginPath();
      context.arc(flower.x, flower.y, 3, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawTree(tree) {
    if (!tree.active) {
      context.fillStyle = PALETTE.treeTrunk;
      ellipse(tree.x, tree.y + 4, 12, 5);
      return;
    }
    context.fillStyle = PALETTE.treeTrunk;
    context.fillRect(tree.x - 4, tree.y - 6, 8, 22);
    if (tree.pine) {
      context.fillStyle = PALETTE.pine;
      context.beginPath();
      context.moveTo(tree.x, tree.y - 52);
      context.lineTo(tree.x - 24, tree.y - 6);
      context.lineTo(tree.x + 24, tree.y - 6);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(tree.x, tree.y - 72);
      context.lineTo(tree.x - 17, tree.y - 34);
      context.lineTo(tree.x + 17, tree.y - 34);
      context.closePath();
      context.fill();
    } else {
      context.fillStyle = PALETTE.oak;
      ellipse(tree.x, tree.y - 30, 26, 22);
      ellipse(tree.x - 16, tree.y - 16, 16, 13);
      ellipse(tree.x + 16, tree.y - 16, 16, 13);
    }
  }

  function drawRock(rock) {
    if (!rock.active) return;
    context.fillStyle = PALETTE.rockDark;
    context.beginPath();
    context.moveTo(rock.x - rock.size, rock.y + rock.size * 0.5);
    context.lineTo(rock.x - rock.size * 0.5, rock.y - rock.size * 0.7);
    context.lineTo(rock.x + rock.size * 0.6, rock.y - rock.size * 0.5);
    context.lineTo(rock.x + rock.size, rock.y + rock.size * 0.5);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.rock;
    context.beginPath();
    context.moveTo(rock.x - rock.size * 0.7, rock.y + rock.size * 0.3);
    context.lineTo(rock.x - rock.size * 0.3, rock.y - rock.size * 0.5);
    context.lineTo(rock.x + rock.size * 0.4, rock.y - rock.size * 0.3);
    context.lineTo(rock.x + rock.size * 0.7, rock.y + rock.size * 0.3);
    context.closePath();
    context.fill();
  }

  function drawBush(bush) {
    if (!bush.active) return;
    context.fillStyle = PALETTE.berryBush;
    ellipse(bush.x, bush.y, 22, 16);
    ellipse(bush.x - 12, bush.y + 4, 12, 9);
    ellipse(bush.x + 12, bush.y + 4, 12, 9);
    if (bush.berries > 0) {
      context.fillStyle = PALETTE.berry;
      for (let i = 0; i < 5; i += 1) {
        context.beginPath();
        context.arc(bush.x - 12 + i * 6, bush.y - 4 + (i % 2) * 7, 3, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawFire(fire, state) {
    const flick = Math.sin(state.elapsed * 9 + fire.flicker) * 3;
    const glow = context.createRadialGradient(fire.x, fire.y, 8, fire.x, fire.y, 90);
    glow.addColorStop(0, 'rgba(255, 154, 60, 0.5)');
    glow.addColorStop(1, 'rgba(255, 154, 60, 0)');
    context.fillStyle = glow;
    ellipse(fire.x, fire.y, 90, 90);
    context.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      context.beginPath();
      context.arc(fire.x + Math.cos(a) * 16, fire.y + Math.sin(a) * 12, 4, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = PALETTE.treeTrunk;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(fire.x - 12, fire.y + 6);
    context.lineTo(fire.x + 12, fire.y - 6);
    context.moveTo(fire.x + 12, fire.y + 6);
    context.lineTo(fire.x - 12, fire.y - 6);
    context.stroke();
    context.fillStyle = PALETTE.fireMid;
    context.beginPath();
    context.moveTo(fire.x, fire.y - 26 - flick);
    context.lineTo(fire.x - 11, fire.y + 4);
    context.lineTo(fire.x + 11, fire.y + 4);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    context.beginPath();
    context.moveTo(fire.x, fire.y - 16 - flick);
    context.lineTo(fire.x - 6, fire.y + 4);
    context.lineTo(fire.x + 6, fire.y + 4);
    context.closePath();
    context.fill();
  }

  function drawWall(wall) {
    context.fillStyle = PALETTE.wallDark;
    context.fillRect(wall.x - 20, wall.y - 14, 40, 28);
    context.fillStyle = PALETTE.wall;
    for (let i = 0; i < 3; i += 1) {
      context.fillRect(wall.x - 18 + i * 13, wall.y - 16, 10, 32);
    }
    context.fillStyle = PALETTE.wallDark;
    context.fillRect(wall.x - 20, wall.y - 4, 40, 5);
    if (wall.hp < CRAFT.wall.hp) {
      context.fillStyle = PALETTE.barBack;
      context.fillRect(wall.x - 18, wall.y - 26, 36, 5);
      context.fillStyle = PALETTE.health;
      context.fillRect(wall.x - 18, wall.y - 26, 36 * (wall.hp / CRAFT.wall.hp), 5);
    }
  }

  function drawWolf(wolf, state) {
    context.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ellipse(wolf.x, wolf.y + 10, 20, 6);
    context.fillStyle = PALETTE.wolf;
    context.save();
    context.translate(wolf.x, wolf.y);
    context.rotate(wolf.angle);
    ellipse(0, 0, 22, 12);
    ellipse(-20, 0, 10, 6);
    context.beginPath();
    context.arc(20, 0, 10, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.moveTo(16, -8);
    context.lineTo(20, -16);
    context.lineTo(24, -7);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(16, 8);
    context.lineTo(20, 16);
    context.lineTo(24, 7);
    context.closePath();
    context.fill();
    context.restore();
    // Red eyes, brightest at night, with a faint ember glow so the shape reads in the dark.
    const ex = wolf.x + Math.cos(wolf.angle) * 24;
    const ey = wolf.y + Math.sin(wolf.angle) * 24;
    const eyeGlow = context.createRadialGradient(ex, ey, 1, ex, ey, 12);
    eyeGlow.addColorStop(0, 'rgba(255, 90, 78, 0.55)');
    eyeGlow.addColorStop(1, 'rgba(255, 90, 78, 0)');
    context.fillStyle = eyeGlow;
    context.beginPath();
    context.arc(ex, ey, 12, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.wolfEye;
    context.beginPath();
    context.arc(ex, ey - 3, 3, 0, Math.PI * 2);
    context.arc(ex, ey + 3, 3, 0, Math.PI * 2);
    context.fill();
    if (wolf.hp < 30) {
      context.fillStyle = PALETTE.barBack;
      context.fillRect(wolf.x - 16, wolf.y - 26, 32, 4);
      context.fillStyle = PALETTE.health;
      context.fillRect(wolf.x - 16, wolf.y - 26, 32 * (wolf.hp / 30), 4);
    }
  }

  function drawPlayer(state) {
    const player = state.player;
    context.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ellipse(player.x, player.y + 14, 16, 5);
    // Blink while invulnerable after a hit.
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      context.fillStyle = PALETTE.playerCloak;
      context.beginPath();
      context.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.player;
      context.beginPath();
      context.arc(player.x, player.y - 4, 10, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.playerCloak;
      context.beginPath();
      context.moveTo(player.x, player.y - 16);
      context.lineTo(player.x - 9, player.y - 2);
      context.lineTo(player.x + 9, player.y - 2);
      context.closePath();
      context.fill();
      // Axe: held at the facing side, sweeping while attacking.
      const swing = player.swing > 0 ? Math.sin((0.3 - player.swing) / 0.3 * Math.PI) * 1.2 : 0;
      const ax = player.facing + swing;
      context.strokeStyle = '#c9ced6';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(player.x + Math.cos(ax) * 10, player.y + Math.sin(ax) * 10);
      context.lineTo(player.x + Math.cos(ax) * 26, player.y + Math.sin(ax) * 26);
      context.stroke();
      if (player.hasTorch) {
        const tx = player.x - Math.cos(player.facing) * 22;
        const ty = player.y - Math.sin(player.facing) * 22;
        context.fillStyle = PALETTE.fireCore;
        context.beginPath();
        context.arc(tx, ty - 6, 5 + Math.sin(state.elapsed * 11) * 1.5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawRain(state) {
    if (state.rain < 0.05) return;
    context.strokeStyle = `rgba(180, 200, 230, ${0.35 * state.rain})`;
    context.lineWidth = 2;
    for (let i = 0; i < 40; i += 1) {
      const x = (i * 173 + state.elapsed * 260) % 1320 - 20;
      const y = (i * 97 + state.elapsed * 520) % 760 - 20;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - 6, y + 16);
      context.stroke();
    }
  }

  function drawClouds(state) {
    // Clouds fade with the light: pale by day, barely there at night.
    const alpha = 0.3 * (1 - state.nightFactor * 0.65);
    context.fillStyle = `rgba(240, 244, 250, ${alpha})`;
    for (const cloud of state.clouds) {
      ellipse(cloud.x, cloud.y, cloud.size, cloud.size * 0.36);
      ellipse(cloud.x + cloud.size * 0.5, cloud.y + 6, cloud.size * 0.6, cloud.size * 0.3);
    }
  }

  function drawNight(state) {
    const f = state.nightFactor;
    if (f <= 0) return;
    lightCtx.setTransform(1, 0, 0, 1, 0, 0);
    lightCtx.clearRect(0, 0, light.width, light.height);
    lightCtx.fillStyle = `rgba(8, 12, 40, ${0.72 * f})`;
    lightCtx.fillRect(0, 0, light.width, light.height);
    lightCtx.globalCompositeOperation = 'destination-out';
    const punch = (x, y, r) => {
      const g = lightCtx.createRadialGradient(
        view.x + x * view.scale, view.y + y * view.scale, 8,
        view.x + x * view.scale, view.y + y * view.scale, r * view.scale,
      );
      g.addColorStop(0, 'rgba(0, 0, 0, 1)');
      g.addColorStop(0.7, 'rgba(0, 0, 0, 0.85)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(view.x + x * view.scale, view.y + y * view.scale, r * view.scale, 0, Math.PI * 2);
      lightCtx.fill();
    };
    for (const fire of state.fires) punch(fire.x, fire.y, CRAFT.fire.lightRadius);
    if (state.player.hasTorch) punch(state.player.x, state.player.y, CRAFT.torch.lightRadius);
    punch(state.player.x, state.player.y, 46);
    lightCtx.globalCompositeOperation = 'source-over';
    context.drawImage(light, 0, 0);
    // Dusk and dawn tint the sky while the light changes.
    const t = state.timeInCycle;
    if (t > DAY_LENGTH - 6 && t < DAY_LENGTH) {
      context.fillStyle = `rgba(90, 50, 110, ${0.12 * (1 - state.nightFactor)})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  function phaseName(state) {
    const t = state.timeInCycle;
    if (t < DAY_LENGTH - 6) return t < 30 ? 'Morning' : 'Afternoon';
    if (t < DAY_LENGTH) return 'Dusk — wolves soon';
    if (t < DAY_LENGTH + 6) return 'Night — wolves hunt';
    return 'Night — hold the fire';
  }

  function bar(x, y, w, h, frac, color, label) {
    context.fillStyle = PALETTE.barBack;
    context.fillRect(x, y, w, h);
    context.fillStyle = color;
    context.fillRect(x + 2, y + 2, (w - 4) * Math.max(0, Math.min(1, frac)), h - 4);
    context.textBaseline = 'middle';
    text(label, x + 10, y + h / 2 + 1, 17, PALETTE.hudText, 'left');
  }

  function drawHud(state, best) {
    context.textBaseline = 'top';
    // Top-left: day, phase, score.
    text(dayLabel(state.day) + '  ·  ' + phaseName(state), 24, 18, 26, PALETTE.hudText, 'left');
    text(scoreLabel(Math.floor(state.score)), 24, 50, 24, PALETTE.hudMuted, 'left');
    // Top-centre: the sun and moon dial.
    const cx = FIELD.width / 2;
    const cy = 34;
    const frac = state.timeInCycle / CYCLE;
    const ang = Math.PI * frac;
    context.strokeStyle = PALETTE.hudMuted;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, cy + 26, 46, Math.PI, 0);
    context.stroke();
    const sx = cx + Math.cos(Math.PI + ang) * 46;
    const sy = cy + 26 - Math.sin(ang) * 46;
    context.fillStyle = state.timeInCycle < DAY_LENGTH ? '#ffd23f' : '#dfe6f5';
    context.beginPath();
    context.arc(sx, sy, 11, 0, Math.PI * 2);
    context.fill();
    // Top-right: health and hunger.
    bar(FIELD.width - 268, 16, 244, 24, state.health / 100, PALETTE.health, 'Health ' + Math.ceil(state.health));
    bar(FIELD.width - 268, 48, 244, 24, state.hunger / 100, PALETTE.hunger, 'Hunger ' + Math.ceil(state.hunger));
    // Bottom-left: inventory slots.
    const inv = state.inventory;
    const slots = [
      { label: 'Wood', value: inv.wood, color: '#a9713f' },
      { label: 'Stone', value: inv.stone, color: '#9aa0a8' },
      { label: 'Berry', value: inv.berries, color: '#d43d4f' },
    ];
    for (let i = 0; i < slots.length; i += 1) {
      const x = 24 + i * 128;
      context.fillStyle = PALETTE.hudPanel;
      context.fillRect(x, FIELD.height - 64, 116, 44);
      context.fillStyle = slots[i].color;
      context.beginPath();
      context.arc(x + 22, FIELD.height - 42, 9, 0, Math.PI * 2);
      context.fill();
      text(slots[i].label + '  ' + slots[i].value, x + 38, FIELD.height - 56, 20, PALETTE.hudText, 'left');
    }
    // Bottom-right: craft menu.
    const crafts = [
      { key: '1', name: 'Campfire', cost: '5 wood + 2 stone', ok: inv.wood >= 5 && inv.stone >= 2 },
      { key: '2', name: 'Wall', cost: '3 wood', ok: inv.wood >= 3 },
      { key: '3', name: 'Torch', cost: '2 wood', ok: inv.wood >= 2 && !state.player.hasTorch },
    ];
    for (let i = 0; i < crafts.length; i += 1) {
      const x = FIELD.width - 24 - (3 - i) * 168;
      context.fillStyle = crafts[i].ok ? PALETTE.hudPanel : 'rgba(12, 18, 28, 0.4)';
      context.fillRect(x, FIELD.height - 64, 156, 44);
      text(`[${crafts[i].key}] ${crafts[i].name}`, x + 10, FIELD.height - 58, 19, crafts[i].ok ? PALETTE.hudText : PALETTE.hudMuted, 'left');
      text(crafts[i].cost, x + 10, FIELD.height - 34, 15, PALETTE.hudMuted, 'left');
    }
    // Transient message above the inventory.
    if (state.messageTimer > 0) {
      context.textBaseline = 'alphabetic';
      text(state.message, FIELD.width / 2, FIELD.height - 78, 22, PALETTE.hudText, 'center');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(10, 14, 24, 0.82)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.fireGlow;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 52, PALETTE.hudText, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.hudMuted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 42, 24, PALETTE.fireGlow, 'center');
  }

  const TITLE_LINES = [
    'One island. One survivor. Wolves at night.',
    'Gather wood, stone and berries by day.',
    'Build a campfire before dark — fire holds the pack back.',
    'WASD / arrows to move · E gather · Space attack · F eat berry',
    '1 campfire · 2 wall · 3 torch · P pause',
    '',
  ];
  const PAUSED_LINES = ['The wolves will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.waterDeep;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawWater(state);
    drawLand(state);
    const sorted = [];
    for (const tree of state.trees) sorted.push({ y: tree.y, draw: () => drawTree(tree) });
    for (const rock of state.rocks) sorted.push({ y: rock.y, draw: () => drawRock(rock) });
    for (const bush of state.bushes) sorted.push({ y: bush.y, draw: () => drawBush(bush) });
    for (const fire of state.fires) sorted.push({ y: fire.y, draw: () => drawFire(fire, state) });
    for (const wall of state.walls) sorted.push({ y: wall.y, draw: () => drawWall(wall) });
    for (const wolf of state.wolves) sorted.push({ y: wolf.y, draw: () => drawWolf(wolf, state) });
    sorted.push({ y: state.player.y, draw: () => drawPlayer(state) });
    sorted.sort((a, b) => a.y - b.y);
    for (const item of sorted) item.draw();
    drawRain(state);
    drawClouds(state);
    drawNight(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(best);
      drawPanel('EMBERFALL ISLE', TITLE_LINES, 'Press Enter or click to survive');
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to keep surviving');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(Math.floor(state.score));
      OVER_LINES[1] = `Days survived: ${state.day}  ·  Wolves driven off: ${state.wolvesDrivenOff + state.wolvesSlain}`;
      OVER_LINES[2] = bestLabel(best);
      drawPanel('The isle claims another', OVER_LINES, 'Press Enter or click to try again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
