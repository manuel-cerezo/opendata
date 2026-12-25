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

- El flujo es proposed → todo → doing → review → done. Tú propones, empiezas tareas en todo que no estén bloqueadas y las terminas con un resumen (pasan a review). Solo Manuel aprueba las propuestas y marca las tareas como hechas, salvo que te pida expresamente que lo hagas tú (ver la línea siguiente). Las tareas con `"backlog": true` son propuestas antiguas que esperan su aprobación.
- Solo apruebas tú una propuesta, con `approve ID --human-approved`, si Manuel te lo pide expresamente para esa tarea. Lo mismo para cerrar tareas en review: `done ID [ID ...] --human-approved`, solo si te lo pide y tras comprobar que el trabajo está publicado y sin nada pendiente.
- Antes de implementar, lee con `show ID` su descripción, notas, dependencias y enlaces, y usa sus criterios de aceptación para delimitar y validar el trabajo. Al empezar, `start ID`.

### Publicar los cambios

- Trabajar en una tarea del tablero autoriza a completar sus cambios, validarlos, hacer commit y subirlos directamente a `origin/main`, sin pedir otra confirmación a Manuel. Esto vale también en sesiones iterativas. Solo retén los cambios si Manuel lo pide expresamente.
  - La subida incluye el despliegue automático del repo (Cloudflare Pages, en cada push a `main`). Un despliegue manual o una operación destructiva fuera del alcance de la tarea requiere autorización específica.
- Commits centrados en la tarea, con formato Conventional Commits y su id de Kanvas (p. ej. `(OD-12)`). Incluye solo sus cambios; conserva el trabajo local ajeno y nunca hagas force-push.
- Tras validar y confirmar la subida, `finish ID -m "..."` con un resumen, las comprobaciones realizadas y el commit publicado. Si hay un bloqueo, documéntalo con `note` o `pause` y no la des por terminada.
- Sube el tablero una sola vez por tarea: al hacer `finish`, `pause` o `ask`, un único commit y push del repo kanvas (`git -C <ruta de kanvas> add tareas/kanvas.json`, commit y push). No hagas push tras un `start`, `note` o `propose` sueltos: esos cambios se suben con el siguiente cierre, o al final de la sesión si quedan pendientes.
- Si la sesión no corre en una máquina de Manuel, clona manuel-cerezo/kanvas y usa su `kanvas.py` sobre `tareas/kanvas.json`, con el mismo único commit y push por tarea.

### Propio de este proyecto

- Cada push a `main` publica la web en opendata.manuelcerezo.com en pocos minutos: al terminar cada tarea, sube sus cambios, pero solo después de pasar las comprobaciones de «Trabajo en local».
- En los commits, el ámbito es la parte de la web que cambia, p. ej. `feat(embalses): histórico desde 1988 (OD-3)`.
- El resumen del `finish` se escribe para quien visita la web: qué ha cambiado para esa persona. Añade también qué debe mirar Manuel.
- Preferencia expresa de Manuel: cada nueva petición de trabajo va en su propio hilo top level independiente, con su worktree. No se sustituye por subagentes.

## Convenciones y validación

### Arquitectura

- Conserva la arquitectura: SPA en Vite + React 19 + TypeScript, prerenderizada al construir (`src/prerender.tsx`) y servida como estáticos desde Cloudflare Pages.
- Los datos que no tienen CORS o que se actualizan por lotes se generan con los scripts de Node de `scripts/`. Los ejecutan las acciones de `.github/workflows/`.
- Las comprobaciones del código no van en Actions: ver «Trabajo en local».
- El servidor MCP (`mcp/`) es un Worker aparte que se despliega a mano con `npm run mcp:deploy`. Si cambias la forma de un JSON de `public/data/` o algo de `src/` que use, pasa sus tests y despliégalo. Un conjunto nuevo solo entra si su licencia lo permite: ver «Servidor MCP» en el `README.md`.

### Datos

- No edites a mano los ficheros generados. Cada uno sale de su script:

  | Fichero | Script |
  | --- | --- |
  | `public/data/embalses.json` | `npm run embalses` |
  | `public/data/embalses-historico.json` | `npm run embalses` |
  | `public/data/embalses.csv` | `npm run embalses` |
  | `public/data/embalses-historico.csv` | `npm run embalses` |
  | `public/data/captaciones-tenerife.json` | `npm run captaciones` |
  | `public/data/agua-canarias.json` | `npm run agua-canarias` |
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
  | `public/data/vivienda.json` | `npm run vivienda` |
  | `public/data/defunciones.json` | `npm run defunciones` |
  | `public/data/aceite.json` | `npm run aceite` |
  | `public/data/banda-ancha.json` | `npm run banda-ancha` |
  | `public/data/incendios.json` | `npm run incendios` |
  | `public/data/padron.json` | `npm run padron` |
  | `public/data/padron/*.json` | `npm run padron` |
  | `public/data/criminalidad.json` | `npm run criminalidad` |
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

### Páginas

- El estilo de las páginas sigue la sección «Diseño», más abajo.
- Cada página nueva se añade en `src/routes.tsx` y en `src/lib/linkPreviews.ts`. Su contenido debe salir en el HTML prerenderizado. Los gráficos pueden quedar fuera.
- Los mapas sí van en el HTML prerenderizado, dibujados con los datos del build, para que no salten al cargar:
  - la app los sustituye cuando ya puede pintar lo mismo, así que su `loadData` en `src/routes.tsx` espera los mismos ficheros que el mapa dibuja;
  - cada capa nueva de la portada va también en `src/lib/mapLayers.ts`, con su fichero en `src/prerender.tsx`;
  - los mapas pequeños llevan solo la tierra de su recuadro (`MapBase` con `box`), y mide el peso del HTML antes y después.
- Textos en castellano sencillo, con cifras redondeadas y unidades.
- Comprueba escritorio, móvil y modo oscuro cuando cambies la interfaz.

### Analítica

- Respeta lo descrito en «Estadísticas» del `README.md`:
  - PostHog sin cookies y sin perfiles personales;
  - solo en el dominio de producción y nunca en navegadores automatizados.
- Los eventos nuevos se documentan en su tabla.

### Documentación

- Actualiza la documentación afectada (`README.md`) y registra el progreso de la tarea en Kanvas con `note`.

## Diseño

- Toda la interfaz se hace con **Savia** (`@manuel-cerezo/savia`), el sistema de diseño común: tokens `--sv-*` y recetas `sv-*`.
- Antes de crear un componente o un estilo, mira si Savia ya lo tiene: en `node_modules/@manuel-cerezo/savia/components/` o en su Storybook (https://savia.manuelcerezo.com).
- No cambies sus colores ni añadas fuentes, radios o sombras propios. Tampoco copies el estilo de otro proyecto.
- Si a Savia le falta algo, haz aquí el arreglo mínimo con sus tokens, explícalo en un comentario y pide el cambio en el proyecto Savia. No parchees Savia desde aquí.
- Excepciones, lo propio de este proyecto:
  - **Mapa**: los colores del atlas (`--sea`, `--land`, `--land-line`, `--neighbour`, `--water`, `--water-line`, `--relief`, `--relief-line`, `--water-area`, `--water-figure`, `--water-figure-line`, `--zoom-window`), en claro y en oscuro, en `src/index.css`. Lo que flota sobre el mapa (leyenda, zoom, tooltip) sí es de Savia (`sv-map`, `sv-datatip`).
  - **Escalas con significado propio**: la magnitud de los terremotos (`--quake-1` … `--quake-4`) y los escenarios de escasez (`--scarcity-0` … `--scarcity-3`), en `src/index.css`. Las demás series, rampas y escalas divergentes son las de Savia (`--sv-chart-*`, `--sv-ramp-*`, `--sv-diverging-*`).
  - **Gráficos de ECharts**: el lienzo no entiende `light-dark()`, así que sus colores salen siempre de `chartTheme()` (con `resolveColor` y `resolveChartColors` de Savia) y sus opciones comunes de `src/components/charts/options.ts`: la fuente `FONT` (Geist) y `baseTooltip`, que imita `sv-datatip`. No pongas colores ni fuentes a mano en un gráfico.
  - **Teletexto** (`/teletexto`): la fuente VT323, servida desde la web (`npm run fuentes`, `src/fonts.css`), y sus colores `--color-tt-*`, iguales en claro y en oscuro; la escala de lluvia de `src/lib/rain.ts` usa esos mismos colores.
  - Están documentadas en «Diseño» del `README.md` y en los comentarios de `src/index.css`. Fuera de Savia y de estas excepciones no hay colores sueltos: no añadas ninguno en el código, ni en hex ni con la paleta de Tailwind.

## Trabajo en local

Reglas comunes de Manuel (18-20/12/2026), adaptadas a opendata: no visitar producción, no dejar procesos colgados y no gastar minutos de GitHub Actions ni de Cloudflare.

### Probar en local

- Para ver, revisar o hacer capturas de un cambio, levanta el proyecto en local y pruébalo ahí: `npm run dev` (puerto 5173), o `npm run build` y `npm run preview` (puerto 4173) para ver el HTML prerenderizado. Ciérralo al terminar (ver «Servidores locales»).
- No visites la web de producción (opendata.manuelcerezo.com): ni con el navegador, ni con Playwright, ni con Lighthouse, ni con capturas o `curl` repetidos. Ensucia la analítica y gasta peticiones.
  - Excepción: comprobar que un despliegue ha salido bien (mejor por la API de Cloudflare) o algo que solo existe en producción, como las cabeceras de `public/_headers` y `public/_redirects`. En ese caso, haz las peticiones mínimas y dilo en el `finish`.
- Esto no afecta a las fuentes de datos externas (MITECO, REE, INE…), que se prueban desde GitHub Actions por el geobloqueo.
- Para instalar en local hace falta `NODE_AUTH_TOKEN` (Savia en GitHub Packages; ver «Scripts» en el `README.md`). Los datos de prueba ya están en `public/data/`.

### Servidores locales

- Si arrancas un servidor (`npm run dev`, en el 5173; `npm run preview` o `vite preview`, en el 4173) o un navegador de Playwright, ciérralo antes de dar la tarea por terminada, junto con sus procesos hijos (esbuild, Chrome).
- Mátalos solo por PID, nunca por nombre. En Windows, compruébalo con el PID que lanzaste: `Get-NetTCPConnection -State Listen | Where-Object OwningProcess -eq <PID>`. Ciérralo con `taskkill /PID <PID> /T /F`, que se lleva también los hijos. No cierres procesos que no son tuyos, aunque sean de este proyecto: pueden ser de otro hilo.
- Al acabar no puede quedar escuchando en localhost nada que hayas lanzado tú.
- `npm run miniaturas` (servidor en el 4188 y Chrome) y `npm run iconos` (Chrome) se cierran solos, también si fallan. Los scripts nuevos que levanten un servidor o un navegador también deben cerrarlo en un `finally`.
- Si Manuel pide verlo funcionando, dale la URL y ciérralo cuando termine. Si no puedes, dile qué queda encendido y en qué puerto.

### Comprobaciones antes de subir (CI en local)

- Antes de subir deben pasar `npm run lint` (tipos, `tsc -b`), `npm test` y `npm run build`, con Node según `.nvmrc`. No publiques código que falle alguna.
- **Hook `pre-push`.** `.githooks/pre-push` las ejecuta solo en cada `git push` (`npm run check`, que es lint y tests, y luego `npm run build` con el prerender) y bloquea la subida si alguna falla. Tarda menos de un minuto.
  - Lo activa `npm ci` o `npm install`, con el script `prepare` (`scripts/activar-hooks.mjs`), que pone `core.hooksPath = .githooks` para el repositorio y todos sus worktrees. No hace nada en CI ni fuera de git. Si un push no pasa por el hook, comprueba `git config core.hooksPath`.
  - No uses `git push --no-verify` ni desactives el hook salvo que Manuel lo pida expresamente para ese push.
  - Al principio quita las variables `GIT_*` que git pasa a los hooks (`unset $(git rev-parse --local-env-vars)`). Si no, lo que ejecute git por su cuenta puede mirar en el repositorio equivocado, sobre todo en los worktrees.
  - No se ejecuta en Actions (`CI` o `GITHUB_ACTIONS`): las acciones de datos suben sin él.
  - Comprueba lo que hay en disco, no solo el commit: no subas con cambios ajenos sin commit en el worktree.
  - Los cambios solo de documentación también pasan por el hook. Si en otra máquina no lo tienes activo, puedes omitir tests y build en ellos; dilo en la entrega.
- **Build de Cloudflare Pages.** Construye con `npm run build:pages` (tests y build, sin navegador): si fallan, no despliega y la web sigue con la versión anterior. Los minutos de build (3.000 al mes) se comparten entre todos los proyectos de la cuenta: no le añadas nada pesado ni con navegador.
- **GitHub Actions.** Solo quedan las acciones de datos de `.github/workflows/`, porque algunas fuentes están geobloqueadas o solo responden bien desde GitHub. No añadas workflows que repitan el hook.
  - Cada una lleva `timeout-minutes` y `cache: npm` si instala.
  - Todas comparten el grupo de `concurrency` `datos`, sin `cancel-in-progress`: hacen commit en `main` y cancelarlas perdería datos.
  - Son programadas, así que no usan filtros `paths`.
- **Playwright y pruebas de navegador.** No hay tests de navegador. `playwright-core` solo lo usan `npm run miniaturas` e `npm run iconos`, a mano en local (y las miniaturas también en la acción de embalses). Las capturas para revisar un cambio se hacen a mano en local, solo cuando toca interfaz, rutas o componentes. No van en el hook ni en Cloudflare.
- **Dependabot.** No se usa.
- **Windows.** `.gitattributes` con `* text=auto` y LF forzado en `.githooks/*`, que es ejecutable en git (`100755`). No se usa Prettier.

### Lo que no se sube

- Ni secretos ni credenciales ni datos personales. El token público de PostHog de `.env.production` es la única excepción. Los secretos los pone Manuel con una tarjeta privada (`request_secret`) o con `gh secret set`, nunca por el chat.
- Los planes, auditorías o estados de otros proyectos se quedan en local, fuera del repo.
