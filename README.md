# 🏢 Pixel Studio — fase 1 (consola)

Un estudio de videojuegos donde 4 agentes de IA convierten una idea en un minijuego jugable.

| Agente | Quién | Qué hace | ¿Gasta tokens? |
|---|---|---|---|
| 🎬 Productora | La Jefa | Coordina el flujo y decide cuándo entregar | No (es código normal) |
| 🎨 Game Designer | Valentina | Convierte la idea en un diseño JSON | Sí, modelo liviano |
| 💻 Programador | Don Jairo | Escribe el juego en un solo HTML con canvas | Sí, modelo fuerte |
| 🐛 Tester | Pipe | Juega el juego en Chromium con Playwright y reporta bugs | No |

Flujo: `idea → diseño → código → pruebas → (correcciones, máx. 3) → entrega`

## Arrancar

```bash
npm install                 # también descarga Chromium para el tester
cp .env.example .env        # pega tu GEMINI_API_KEY (gratis en aistudio.google.com)

npm run studio:mock         # prueba sin gastar cupo (respuestas falsas)
npm run studio -- "un gato que recoge arepas que caen del cielo"
```

Cada juego queda en `games/<nombre>-<fecha>/`:
- `index.html`: el juego final (ábrelo en el navegador)
- `design.json`: el diseño de Valentina
- `v1.html`, `v2.html`…: cada versión de Don Jairo
- `screenshot-vN.png`: lo que vio Pipe en cada prueba
- `report.json`: resumen (rondas, bugs pendientes)

## Plan gratis de Gemini

- Todas las llamadas pasan por una **cola** (`bottleneck`): una a la vez, con `LLM_MIN_INTERVAL_MS` entre ellas.
- Si llega un **429**, reintenta esperando 4s, 8s, 16s, 32s.
- Un juego normal usa entre 2 y 5 llamadas. Al final se imprime el contador de tokens por agente.
- Si el modelo cambia de nombre, ajusta `GEMINI_MODEL_STRONG` / `GEMINI_MODEL_LIGHT` en el `.env`.

## Estructura

```
src/
  main.ts                      entrada por consola
  app.module.ts
  llm/                         capa intercambiable (Gemini, mock…)
  agents/                      personas, prompts, Valentina, Don Jairo, Pipe
  runner/game-runner.service   Playwright: carga, juega, captura
  studio/studio.service        La Jefa: orquesta todo
  events/                      eventos de la oficina (+ salida por consola)
```

## Siguiente fase

Todo lo que pasa sale como evento (`agent.status`, `agent.message`, `agent.usage`) en `StudioEvents`.
En la fase 2, un gateway de WebSockets escucha esos mismos eventos y los manda al frontend,
donde Phaser.js mueve a los personajes por la oficina en pixel art. No hay que tocar a los agentes.
