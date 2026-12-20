# OpenData — instrucciones del proyecto

Estas instrucciones se aplican a todo el repositorio. Lee `README.md` antes de modificar código.

## Sincronización antes de empezar

- Antes de empezar cualquier tarea, ejecuta `git fetch origin main` y comprueba la divergencia con `origin/main`.
- Si `origin/main` tiene commits nuevos, intégralos en `main` antes de modificar archivos. Usa `git merge --ff-only origin/main` cuando sea posible.
  - Ojo con los commits automáticos: las acciones de GitHub suben el boletín de embalses y los indicadores varias veces por semana.
- Conserva el trabajo local ajeno. Si hay divergencia o conflictos, integra y valida los cambios antes de seguir, sin sobrescribir trabajo ni hacer force-push.
- Vuelve a hacer `git fetch origin main` justo antes de subir: puede haber otras sesiones o acciones publicando en `main` a la vez.

## Tareas

### Dónde viven

- Las tareas de este proyecto viven **solo en Kanvas**, en el tablero único de Manuel: `tareas/kanvas.json` del repo privado [manuel-cerezo/kanvas](https://github.com/manuel-cerezo/kanvas).
  - En el Mac: `~/projects/kanvas/tareas/kanvas.json`.
  - En Woody: `C:\Users\manue\Documents\projects\kanvas\tareas\kanvas.json`. El tablero se ve en http://127.0.0.1:8765/tareas/.
  - El grupo de este proyecto es **OpenData**, con prefijo `OD`.
- No gestiones tareas en ningún otro sitio: ni GitHub Issues ni Linear, ni un backlog paralelo en Markdown.
- Los identificadores son los de Kanvas (p. ej. `OD-12`).

### Cómo se usa el tablero

- Usa siempre la CLI; nunca edites el JSON a mano: `python3 ~/projects/kanvas/kanvas.py --board ~/projects/kanvas/tareas/kanvas.json <comando> --as claude-code` (o `--as codex`, etc.). En Woody, `python` y las rutas de Windows equivalentes. También puedes definir `KANVAS_BOARD` con la ruta del tablero.
- Comandos: `status`, `ready`, `show ID`, `start ID -m "Plan: ..."`, `note ID "..."`, `finish ID -m "resumen"`, `pause ID`, `ask ID "pregunta"`, `propose OD "título" "descripción" --deps ID -p 2`, `priority ID 1` (1 urgente … 4 baja). El flujo completo está en `skill/SKILL.md` del repo kanvas.

### Flujo de una tarea

- El flujo es proposed → todo → doing → review → done. Tú propones, empiezas tareas en todo que no estén bloqueadas y las terminas con un resumen (pasan a review). Solo Manuel aprueba las propuestas y marca las tareas como hechas. Las tareas con `"backlog": true` son propuestas antiguas que esperan su aprobación.
- Solo apruebas tú una propuesta, con `approve ID --human-approved`, si Manuel te lo pide expresamente para esa tarea.
- Antes de implementar, lee con `show ID` su descripción, notas, dependencias y enlaces, y usa sus criterios de aceptación para delimitar y validar el trabajo. Al empezar, `start ID`.

### Publicar los cambios

- Trabajar en una tarea del tablero autoriza a completar sus cambios, validarlos, hacer commit y subirlos directamente a `origin/main`, sin pedir otra confirmación a Manuel. Esto vale también en sesiones iterativas. Solo retén los cambios si Manuel lo pide expresamente.
  - La subida incluye el despliegue automático del repo (Cloudflare Pages, en cada push a `main`). Un despliegue manual o una operación destructiva fuera del alcance de la tarea requiere autorización específica.
- Commits centrados en la tarea, con formato Conventional Commits y su id de Kanvas (p. ej. `(OD-12)`). Incluye solo sus cambios; conserva el trabajo local ajeno y nunca hagas force-push.
- Tras validar y confirmar la subida, `finish ID -m "..."` con un resumen, las comprobaciones realizadas y el commit publicado. Si hay un bloqueo, documéntalo con `note` o `pause` y no la des por terminada.
- Sube el tablero una sola vez por tarea: al hacer `finish`, `pause` o `ask`, un único commit y push del repo kanvas (`git -C <ruta de kanvas> add tareas/kanvas.json`, commit y push). No hagas push tras un `start`, `note` o `propose` sueltos: esos cambios se suben con el siguiente cierre, o al final de la sesión si quedan pendientes.
- Si la sesión no corre en una máquina de Manuel, clona manuel-cerezo/kanvas y usa su `kanvas.py` sobre `tareas/kanvas.json`, con el mismo único commit y push por tarea.

### Propio de este proyecto

- Cada push a `main` publica la web en opendata.manuelcerezo.com en pocos minutos: al terminar cada tarea, sube sus cambios, pero solo después de pasar las comprobaciones de «Convenciones y validación».
- En los commits, el ámbito es la parte de la web que cambia, p. ej. `feat(embalses): histórico desde 1988 (OD-3)`.
- El resumen del `finish` se escribe para quien visita la web: qué ha cambiado para esa persona. Añade también qué debe mirar Manuel.
- Preferencia expresa de Manuel: cada nueva petición de trabajo va en su propio hilo top level independiente, con su worktree. No se sustituye por subagentes.

## Convenciones y validación

### Arquitectura

- Conserva la arquitectura: SPA en Vite + React 19 + TypeScript, prerenderizada al construir (`src/prerender.tsx`) y servida como estáticos desde Cloudflare Pages.
- Los datos que no tienen CORS o que se actualizan por lotes se generan con los scripts de Node de `scripts/`. Los ejecutan las acciones de `.github/workflows/`.
- En GitHub Actions solo quedan esas acciones de datos: algunas fuentes están geobloqueadas y solo responden desde GitHub. No añadas workflows de CI para el código: lo comprueban el hook `pre-push` y Cloudflare Pages (ver «Comprobaciones»). Cada acción de datos lleva `timeout-minutes`, el grupo de `concurrency` `datos` sin `cancel-in-progress` (hacen commit) y `cache: npm` si instala.

### Datos

- No edites a mano los ficheros generados. Cada uno sale de su script:

  | Fichero | Script |
  | --- | --- |
  | `public/data/embalses.json` | `npm run embalses` |
  | `public/data/embalses-historico.json` | `npm run embalses` |
  | `public/data/embalses.csv` | `npm run embalses` |
  | `public/data/embalses-historico.csv` | `npm run embalses` |
  | `public/data/captaciones-tenerife.json` | `npm run captaciones` |
  | `public/data/lluvia.json` | `npm run lluvia` |
  | `public/data/lluvia-acumulada.json` | `npm run lluvia-acumulada` |
  | `public/data/temperatura.json` | `npm run temperatura` (necesita `AEMET_API_KEY`) |
  | `public/data/rios.json` | `npm run rios` |
  | `public/data/aeropuertos.json` | `npm run aeropuertos` |
  | `public/data/terremotos.json` | `npm run terremotos` |
  | `public/data/hidraulica.json` | `npm run hidraulica` |
  | `public/data/electricidad.json` | `npm run electricidad` |
  | `public/data/subterraneas.json` | `npm run subterraneas` |
| `public/data/escasez.json` | `npm run escasez` |
  | `public/data/indicadores.json` | `npm run indicadores` |
  | `public/data/paro-provincias.json` | `npm run indicadores` |
  | `public/data/paro-registrado.json` | `npm run paro-registrado` |
  | `public/data/afiliados.json` | `npm run afiliados` |
  | `public/data/hipotecas.json` | `npm run hipotecas` |
  | `public/data/siluetas.json` | `npm run siluetas` |
  | `public/data/cipaj.json` | `npm run cipaj` |
  | `public/data/carburantes.json` | `npm run carburantes` |
  | `public/data/carburantes-gasolineras.json` | `npm run carburantes` |
  | `public/data/carburantes-historico.json` | `npm run carburantes` |
  | `public/data/ceuta-melilla.json` | `npm run ceuta-melilla` |
  | `public/data/presas-gran-canaria.json` | `npm run presas-gran-canaria` |
  | `public/data/trafico.json` | `npm run trafico` |
  | `src/data/provinciasEmbalses.json` | `npm run provincias-embalses` |
  | `src/data/spainMap.json` | `npm run mapa` |
  | `src/data/teletextMap.json` | `npm run mapa-teletexto` |
  | `public/og/*.png` | `npm run miniaturas` |
  | `public/favicon.ico`, `public/favicon-*.png`, `public/apple-touch-icon.png`, `public/site.webmanifest` | `npm run iconos` |
  | `src/assets/fonts/*` | `npm run fuentes` |
  | `src/fonts.css` | `npm run fuentes` |
  | `dist/embalses/feed.xml` (no está en Git) | `npm run build` |

- La lógica pura de los scripts va aparte (p. ej. `scripts/embalses.mjs`) y lleva tests.
- Los datos de embalses son **provisionales**.
  - Cita siempre la fuente y la fecha (`src/components/embalses/Source.tsx`).
  - No publiques boletines incompletos o inverosímiles: `findProblem` debe seguir protegiéndolo.
- No mezcles en los totales nacionales datos de otras fuentes o fechas, como las islas, Ceuta o Melilla. Muéstralos aparte para que las cifras sigan cuadrando con el Ministerio.

### Páginas y diseño

- Cada página nueva se añade en `src/routes.tsx` y en `src/lib/linkPreviews.ts`. Su contenido debe salir en el HTML prerenderizado. Los gráficos pueden quedar fuera.
- Los mapas sí van en el HTML prerenderizado, dibujados con los datos del build, para que no salten al cargar:
  - la app los sustituye cuando ya puede pintar lo mismo, así que su `loadData` en `src/routes.tsx` espera los mismos ficheros que el mapa dibuja;
  - cada capa nueva de la portada va también en `src/lib/mapLayers.ts`, con su fichero en `src/prerender.tsx`;
  - los mapas pequeños llevan solo la tierra de su recuadro (`MapBase` con `box`), y mide el peso del HTML antes y después.
- Mantén el diseño:
  - colores y tipografías de `src/index.css`;
  - gráficos con `src/components/charts/options.ts` y `chartTheme()`;
  - textos en castellano sencillo, con cifras redondeadas y unidades.
- Comprueba escritorio, móvil y modo oscuro cuando cambies la interfaz.

### Analítica

- Respeta lo descrito en «Estadísticas» del `README.md`:
  - PostHog sin cookies y sin perfiles personales;
  - solo en el dominio de producción y nunca en navegadores automatizados.
- Los eventos nuevos se documentan en su tabla.

### Comprobaciones

- Antes de subir, ejecuta `npm run lint`, `npm test` y `npm run build`. Node según `.nvmrc`.
- El hook `pre-push` (`.githooks/pre-push`) las ejecuta solo en cada `git push` (`npm run check`, que es lint y tests, y luego `npm run build`) y bloquea la subida si alguna falla. Tarda menos de un minuto.
  - Se activa al instalar: `npm ci` o `npm install` ejecutan `prepare` (`scripts/activar-hooks.mjs`), que pone `core.hooksPath = .githooks` para el repositorio y todos sus worktrees. Si un push no lo pasa, comprueba `git config core.hooksPath`.
  - Prohibido `git push --no-verify` (y desactivar el hook) salvo que Manuel lo pida expresamente para ese push.
  - No se ejecuta en Actions (`CI` o `GITHUB_ACTIONS`): las acciones de datos suben sin él.
  - Comprueba lo que hay en disco, no solo el commit: no subas con cambios ajenos sin commit en el worktree.
- Cloudflare Pages construye con `npm run build:pages` (tests y build, sin navegador): si fallan, no despliega y la web sigue con la versión anterior. No le añadas pasos pesados: los minutos de build se comparten entre todos los proyectos de la cuenta.
- No publiques código que falle alguna de estas comprobaciones.
- Los cambios solo de documentación, que no alteren código, configuración ni datos generados, pueden omitir tests y build. Indícalo en la entrega.

### Probar en local

- Para ver, revisar o hacer capturas de un cambio, levanta el proyecto en local y pruébalo ahí: `npm run dev`, o `npm run build` y `npm run preview` para ver el HTML prerenderizado. Ciérralo al terminar (ver «Servidores locales»).
- No visites la web de producción (navegador, Playwright, Lighthouse, capturas o `curl` repetidos): ensucia la analítica y gasta peticiones. Solo cuando la tarea lo exija, como comprobar que un despliegue ha salido bien o algo que solo existe en producción (las cabeceras de `public/_headers` y `public/_redirects` en Cloudflare Pages). En ese caso, haz las peticiones mínimas y dilo en el resumen.
- Esto no afecta a las fuentes de datos externas (MITECO, REE, INE…), que se prueban desde GitHub Actions por el geobloqueo.

### Servidores locales

- Si arrancas un servidor (`npm run dev`, que usa el puerto 5173; `npm run preview` o `vite preview`, el 4173) o un navegador de Playwright, ciérralo antes de dar la tarea por terminada, junto con sus procesos hijos (esbuild, Chrome). Al acabar no puede quedar escuchando en localhost nada que hayas lanzado tú.
- `npm run miniaturas` (servidor en el 4188 y Chrome) y `npm run iconos` (Chrome) se cierran solos, también si fallan. Los scripts nuevos que levanten un servidor o un navegador también deben cerrarlo en un `finally`.
- Si Manuel pide verlo funcionando, dale la URL y ciérralo cuando termine. Si no puedes, dile qué queda encendido y en qué puerto.
- En Windows, compruébalo con el PID que lanzaste: `Get-NetTCPConnection -State Listen | Where-Object OwningProcess -eq <PID>`. Ciérralo con `taskkill /PID <PID> /T /F`, que se lleva también los hijos. No cierres procesos que no son tuyos, aunque sean de este proyecto: pueden ser de otro hilo.

### Documentación y secretos

- Actualiza la documentación afectada (`README.md`) y registra el progreso de la tarea en Kanvas con `note`.
- No incluyas secretos ni credenciales en Git. El token público de PostHog de `.env.production` es la única excepción.
