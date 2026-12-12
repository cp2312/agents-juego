import { LlmProvider, LlmRequest, LlmResponse } from './llm-provider';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Respuestas falsas para desarrollar sin gastar cupo de Gemini.
 * La primera versión del juego trae un bug a propósito, para ver
 * el ciclo Programador -> Tester -> Programador funcionando.
 */
export class MockProvider implements LlmProvider {
  readonly name = 'mock';
  private programmerCalls = 0;

  async generate(req: LlmRequest): Promise<LlmResponse> {
    await sleep(600);
    let text: string;
    if (req.agent === 'designer') {
      text = JSON.stringify(MOCK_DESIGN);
    } else if (req.agent === 'programmer') {
      this.programmerCalls++;
      const html = MOCK_GAME.replace(
        '/*__BUG__*/',
        this.programmerCalls === 1 ? 'drawSun(ctx);' : '',
      );
      text = '```html\n' + html + '\n```';
    } else {
      text = '{}';
    }
    return { text, inputTokens: Math.round(req.prompt.length / 4), outputTokens: Math.round(text.length / 4) };
  }
}

const MOCK_DESIGN = {
  title: 'Vuelo del Cóndor',
  pitch: 'Un cóndor vuela sobre las montañas de Boyacá esquivando nubes de tormenta.',
  genre: 'esquivar / endless runner',
  controls: ['Flecha arriba / abajo: mover el cóndor', 'Espacio: reiniciar al perder'],
  mechanics: [
    'Las nubes aparecen por la derecha y avanzan hacia la izquierda',
    'Cada nube esquivada suma 1 punto',
    'La velocidad aumenta cada 5 puntos',
  ],
  winLose: 'Pierdes si una nube toca al cóndor. Meta: superar tu récord.',
  visualStyle: 'Pixel art sencillo con formas: cielo degradado, montañas verdes, cóndor negro con cuello blanco',
  canvas: { width: 800, height: 450 },
};

const MOCK_GAME = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Vuelo del Cóndor</title>
<style>
  html,body{margin:0;height:100%;background:#101820;display:flex;align-items:center;justify-content:center}
  canvas{image-rendering:pixelated;max-width:100%;border:4px solid #f2c14e}
</style>
</head>
<body>
<canvas id="game" width="800" height="450"></canvas>
<script>
const c = document.getElementById('game');
const ctx = c.getContext('2d');
const keys = {};
addEventListener('keydown', e => { keys[e.key] = true; if (e.key === ' ' && over) reset(); });
addEventListener('keyup', e => { keys[e.key] = false; });

let condor, clouds, score, speed, over, best = 0, t = 0;
function reset() {
  condor = { x: 120, y: 200, w: 48, h: 24 };
  clouds = []; score = 0; speed = 4; over = false;
}
reset();

function update() {
  if (over) return;
  t++;
  if (keys['ArrowUp']) condor.y -= 5;
  if (keys['ArrowDown']) condor.y += 5;
  condor.y = Math.max(10, Math.min(c.height - 40, condor.y));
  if (t % Math.max(25, 70 - speed * 5) === 0) {
    clouds.push({ x: c.width, y: 20 + Math.random() * (c.height - 120), w: 70, h: 34 });
  }
  for (const cl of clouds) cl.x -= speed;
  const before = clouds.length;
  clouds = clouds.filter(cl => cl.x + cl.w > 0);
  score += before - clouds.length;
  speed = 4 + Math.floor(score / 5);
  for (const cl of clouds) {
    if (condor.x < cl.x + cl.w && condor.x + condor.w > cl.x &&
        condor.y < cl.y + cl.h && condor.y + condor.h > cl.y) {
      over = true; best = Math.max(best, score);
    }
  }
}

function draw() {
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, '#4fa3d9'); g.addColorStop(1, '#bfe3f5');
  ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
  /*__BUG__*/
  ctx.fillStyle = '#3e7d3a';
  for (let i = 0; i < 6; i++) {
    const mx = ((i * 180 - t * 0.5) % 1080 + 1080) % 1080 - 140;
    ctx.beginPath(); ctx.moveTo(mx, c.height); ctx.lineTo(mx + 140, c.height - 150); ctx.lineTo(mx + 280, c.height); ctx.fill();
  }
  ctx.fillStyle = '#5b6470';
  for (const cl of clouds) { ctx.fillRect(cl.x, cl.y, cl.w, cl.h); ctx.fillRect(cl.x + 12, cl.y - 10, cl.w - 24, 10); }
  ctx.fillStyle = '#111';
  ctx.fillRect(condor.x, condor.y + 8, condor.w, 10);
  ctx.fillRect(condor.x + 12, condor.y + (t % 20 < 10 ? 0 : 16), 24, 8);
  ctx.fillStyle = '#fff'; ctx.fillRect(condor.x + condor.w - 10, condor.y + 6, 8, 6);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 22px monospace';
  ctx.fillText('Puntos: ' + score + '   Récord: ' + best, 16, 32);
  if (over) {
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#f2c14e'; ctx.font = 'bold 40px monospace';
    ctx.fillText('¡Te cogió la tormenta!', 170, 210);
    ctx.font = '22px monospace'; ctx.fillText('Espacio para volver a volar', 230, 260);
  }
}

function loop() { update(); draw(); requestAnimationFrame(loop); }
loop();
</script>
</body>
</html>`;
