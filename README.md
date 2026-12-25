# OpenData

Para agentes: las instrucciones de trabajo están en [`AGENTS.md`](AGENTS.md).

Un atlas de los datos abiertos de España: el mapa de los **embalses**, del paro, del **precio de la gasolina**, de los **muertos en carretera**, de la lluvia,
de los ríos, de los aeropuertos y de los **terremotos recientes**, los **indicadores** del INE, el **valor de la vivienda**, la **población de cada municipio**, las **defunciones de cada semana**, el **precio del aceite en origen**, la **fibra y el ADSL**, la **superficie quemada por incendios**, los **delitos conocidos por provincia**, el **Euríbor** y el tipo de las hipotecas, las fuentes de las **elecciones** y un explorador
del **catálogo** de [datos.gob.es](https://datos.gob.es/es/). Los embalses tienen
además un **modo teletexto**.

## Stack

- **Vite + React 19 + TypeScript**
- **React Router 7** para el enrutado entre páginas
- **TanStack Query** para fetching con caché, deduplicación y reintentos
- **Apache ECharts** (importaciones tree-shaken, en su propio chunk)
- **Tailwind CSS v4** con **Savia** (`@manuel-cerezo/savia`), el sistema de diseño común
  de las webs de Manuel; el resto de colores está en `src/index.css`
- **Vitest + Testing Library** para los tests
- **Cloudflare Workers** y el SDK oficial de MCP (`@modelcontextprotocol/server`) solo para el [servidor MCP](#servidor-mcp)

### Diseño

La web usa Savia 1.4 entera (OD-85, OD-86, OD-87, OD-91 y OD-92), con el acento **azul**
(`data-accent="azul"` en `<html>`):

- **Base**: las fuentes Geist y Geist Mono (`fonts.css`), los colores (papel, tinta,
  superficie, filetes y acento), los radios (3 px, `rounded-sm`) y `base.css`: texto
  en Geist con cifras tabulares, titulares a 500 y el foco (2 px de acento a 2 px).
  Las utilidades de Tailwind son las de Savia (`bg-background`, `text-foreground`,
  `bg-surface`, `text-muted`, `border-border`, `text-accent`, `bg-accent-solid`…).
  Los nombres del agua van en el azul del mapa, sin cursiva: Geist no la tiene.
- **Componentes**: recetas de Savia importadas en la capa `components`, para que
  las utilidades puedan colocarlas (`w-full`, `sm:w-80`…): botones (`sv-btn`),
  campos (`sv-input`), selectores (`sv-select`), insignias (`sv-badge`, en
  `ui/Badge.tsx`), tarjetas como panel (`sv-card sv-card--panel`, en `ui/Card.tsx`,
  `DatasetCard` y las cajas de `/datos-gob-es`: no recortan, así que los tooltips de
  los gráficos salen de ellas), las formas sueltas del esqueleto (`sv-skeleton__text`,
  `__pill` y `__block--fit`, en `ui/Skeleton.tsx`), carga, vacío y error
  (`sv-spinner` y `sv-empty`, en `ui/States.tsx`), tablas (`sv-table` con
  `sv-table__sort` y `aria-sort`; fijas, con cabecera y primera columna quietas,
  `sv-table--sticky`, en `map/SortableTable.tsx`), las pestañas de la cabecera
  (`sv-tabs`, enlaces con `aria-current`), la barra de llenado (`sv-progress`, en
  `embalses/FillBar.tsx`, en el azul del agua con `--sv-progress-fill`; las de los
  sectores de `/datos-gob-es`, en el acento), los enlaces en el texto (`sv-link`, y
  `sv-link--quiet` en las listas), las migas de pan (`sv-breadcrumb`, en
  `ui/Breadcrumbs.tsx`), los filtros que se pulsan (`sv-chip`), las opciones de la
  leyenda del mapa (`sv-segmented--fill`), los avisos de la fuente (`sv-alert`) y la
  tecla de tema con icono (`data-sv-theme-toggle="icon"` y `theme-icon.css`, en
  `layout/ThemeToggle.tsx`: el sol y la luna los elige el CSS según `data-theme`, y la
  etiqueta la escribe el helper de Savia, «Tema: claro. Cambiar a oscuro»; en el HTML
  prerenderizado, antes del JS, es «Cambiar el tema»).
- **Mapa de la portada**: lo que flota sobre él es de Savia (`map.css`, con `sv-map`
  en el contenedor): la leyenda es un panel (`sv-map__panel`; en el móvil va debajo,
  entre filetes), el zoom son controles (`sv-map__controls--adaptive`: en
  fila en el móvil y en columna desde 768 px, de 44 px bajo un dedo) y el tooltip es
  el de datos (`sv-datatip`, en `map/MapTooltip.tsx`), colocado junto al puntero con `placeDatatip`. El tooltip
  de los gráficos de ECharts imita su aspecto (`baseTooltip`).
- **Barras de desplazamiento**: las de Savia, con `class="sv-scrollbar"` en `<html>`
  (`index.html`); las tablas que desplazan llevan además `sv-scrollbar--thin`.
- **Colores de gráficos y mapas** (SAV-27): los de Savia.
  - Series: `--sv-chart-1` … `--sv-chart-8`, en el orden en que se pintan (azul,
    naranja, turquesa, magenta…). En el código, `color: 1` es `--sv-chart-1`
    (`SeriesColor` en `charts/options.ts`). Las fuentes de electricidad
    (`lib/electricidad.ts`) van por familia: hidráulica azul, eólica turquesa,
    solar ocre, otras renovables verde, nuclear violeta, gas naranja,
    cogeneración magenta y el resto `--sv-chart-other`. Los sectores de
    `/datos-gob-es` no tienen color propio: en el anillo, los ocho mayores toman las
    series en orden y los demás van en «Otros» (`--sv-chart-other`); en las barras,
    con el nombre escrito encima, todos van en el acento.
  - Magnitudes (paro y carburantes por provincia): la rampa `--sv-ramp-1` …
    `--sv-ramp-5`, en petróleo, con el filete entre provincias en `--sv-background`.
  - A un lado y otro de lo normal: la divergente `--sv-diverging-*`. La
    temperatura usa la escala entera (azul más frío, teja más calor); la lluvia,
    los ríos, las aguas subterráneas y los aeropuertos usan su lado teja para
    «menos» y los azules del agua (`--water`, `--water-line`) para «más».
  - Se quedan propios, con su significado: la magnitud de los terremotos
    (`--quake-*`), los escenarios de escasez (`--scarcity-*`) y el mapa (`--sea`,
    `--land`, `--water`, `--relief`…), con la cifra escrita sobre el agua de un embalse
    (`--water-figure` y su contorno, `--water-figure-line`) y el tramo elegido en el
    zoom de las series (`--zoom-window`, el agua al 15 %).
  - No hay colores escritos a mano fuera de `src/index.css`, `src/lib/rain.ts` (los del
    teletexto) y el `theme-color` de `index.html`.
- **Propio de OpenData**: el mapa, los gráficos de ECharts y el teletexto, que se
  queda con VT323 (`npm run fuentes`) y sus colores en tokens propios
  (`--color-tt-*`), sobre los tokens `--sv-*`.
- **Tema**: `data-theme="light|dark"` en `<html>`, que pone antes del primer pintado
  el script temprano de Savia, en línea en el `<head>` de cada página, también en el
  HTML prerenderizado (`createThemeScript({ legacyKey: "theme" })` en
  `vite.config.ts`). La elección se guarda en `localStorage` con la clave
  `color-theme`, la de Savia; el script traslada una vez la antigua, `theme`. La
  variante `dark:` de Tailwind lee `[data-theme='dark']` (no queda ningún uso: los
  iconos del tema los elige `theme-icon.css`). Los gráficos repintan con `useTheme`.
- **Gráficos**: los colores de Savia son `light-dark(…)` y el lienzo de ECharts no
  los entiende; `chartTheme()` (`src/components/charts/options.ts`) les da el color
  final del tema con `resolveColor` y `resolveChartColors` de
  `@manuel-cerezo/savia/color`. El texto de los
  gráficos va en Geist.
- **Build**: `build.cssTarget` con los navegadores de Savia (Chrome y Edge 123,
  Firefox 120, Safari 17.5), para que el minificado no convierta `light-dark()` en
  variables `--lightningcss-light/dark`. Tras `npm run build`, `lightningcss-light`
  no debe aparecer en `dist/`.

## Datos

El catálogo se consulta en directo en la API pública
[`datos.gob.es/apidata`](https://datos.gob.es/es/accessible-apidata) (linked-data-api,
DCAT). La API expone CORS (`Access-Control-Allow-Origin: *`), por lo que la SPA
consulta directamente sin necesidad de un proxy.

El panel calcula sus métricas sobre una **muestra** reciente del catálogo
(varias páginas obtenidas en paralelo) para mantener acotado el coste de red;
reflejan tendencias, no el total exacto del catálogo (~90.000 conjuntos).

### Embalses

Los datos son del boletín hidrológico semanal del MITECO, que pide citar la
fuente y la fecha (lo hace `src/components/embalses/Source.tsx`). Esa nota, al pie
de la portada, de cada cuenca y de cada embalse, enlaza también el boletín de cada
semana en PDF (`sede.miteco.gob.es/BoleHWeb`, donde se elige la fecha: no hay una
URL fija por PDF), la descarga oficial de todos los embalses desde 1988
(`BD-Embalses.zip`, sin validar) y nuestros datos, cada uno en CSV y en JSON:
`/data/embalses.csv` y `/data/embalses.json` (último boletín), y
`/data/embalses-historico.csv` y `/data/embalses-historico.json` (serie desde 1988).

- **Último boletín:** `public/data/embalses.json`, que genera `npm run embalses`.
  El flujo `.github/workflows/embalses.yml` lo ejecuta varias veces de martes a
  viernes y hace commit en `main` solo si el dato cambia. El script no publica
  boletines incompletos o inverosímiles: en ese caso falla y se conserva el anterior.
  De cada embalse con central guarda también la electricidad, en GWh, que podría
  producir con el agua de ahora y con el embalse lleno (`energia_actual` y `energia_total`).
  Si un embalse conocido desaparece del servicio, conserva su ficha como **«sin dato esta
  semana»**, sin reutilizar su nivel anterior ni sumarlo a los totales. El JSON lo guarda
  aparte en `missingReservoirs` (identidad, capacidad conocida y fecha de su última lectura,
  sin agua ni energía); se mantiene mientras falte y se retira cuando vuelve a dar dato.
  La portada, el buscador y la cuenca avisan de los huecos; las fichas y los avisos salen
  también prerenderizados. Solo se detectan embalses que ya estaban en un boletín publicado
  en esta web, no todo el inventario de presas. Los valores nulos o inválidos siguen
  bloqueando la actualización, al igual que una ausencia de más del 1 % de la capacidad
  conocida. Se mantienen los controles de `findProblem` y el cotejo con el histórico.
  Si el Ministerio carga dos veces una semana (el 8/12/2026 repitió sus 375 embalses en
  `Embalses_Total` y los totales salían doblados), el script cuenta un solo dato por
  embalse y fecha. Una consulta agrupada con `having` localiza las fechas con copias;
  solo de esas baja las filas y rehace sus sumas, por España y por cuenca, y también limpia
  las lecturas por embalse y `Embalses_Mapa`. Se queda la última carga (el OBJECTID más
  alto), que es la que corrige a las anteriores, y lo avisa en el log de la acción con un
  `::warning`. Si las copias difieren en agua o capacidad más del 0,1 % de la capacidad
  de esa semana, no publica.
- **Histórico de España y de cada cuenca desde 1988:** `public/data/embalses-historico.json`,
  con el porcentaje de llenado de cada semana y sus hm³ de agua y capacidad. Conserva
  `dates`, `spain` y `basins` para los gráficos y los récords; añade `water` y `capacity`,
  cada uno con `spain` y `basins` en arrays paralelos a `dates` (sin dato: `null`). Los
  volúmenes son los de la fuente, sin deducirlos de porcentajes redondeados. La capacidad
  cambia: 41.949 hm³ en enero de 1988 frente a 56.049 en diciembre de 2026. El JSON pasa
  de 192 KB a 505 KB (de 52 KB a 112 KB con gzip). Lo genera el mismo script y se carga
  aparte para no frenar la página. Cada semana cuenta solo los embalses que dieron dato;
  antes de publicar, el agua y la capacidad finales deben cuadrar con el boletín tanto
  en España como en cada cuenca, y también debe coincidir el cambio semanal nacional.
- **Los mismos datos en CSV, para una hoja de cálculo:** `public/data/embalses.csv` (un
  embalse por fila: cuenca, uso, capacidad, agua, llenado, cambio de la semana, hace un
  año, medias de 5 y 10 años, electricidad, fecha, código y coordenadas) y
  `public/data/embalses-historico.csv` (una fila por semana, con el llenado de España y
  de cada cuenca en columnas, por orden alfabético: el formato ancho es el que Excel
  convierte en gráfico sin más pasos). El histórico añade al final las columnas de
  agua y capacidad en hm³, sin mover las de porcentajes. Los genera el mismo script, con la lógica en
  `scripts/csv.mjs`, para abrirse con doble clic en un Excel en español: UTF-8 con BOM,
  separador `;`, **coma decimal**, sin separador de miles, fechas `AAAA-MM-DD`, saltos de
  línea CRLF (`.gitattributes` evita que git los cambie) y celdas vacías donde falta el dato.
- **Récords de la semana:** la portada y cada cuenca dicen si el agua de esta semana es
  la más baja o la más alta para esta época del año desde 1988, o desde qué año
  (`src/lib/weekRecord.ts`). Cada año anterior cuenta con su valor más bajo (o más alto)
  entre una semana antes y una después de la misma fecha, y los empates no son récord.
  Si no es récord, ni lo más en diez años, ni de los cinco primeros, no se dice nada. El
  año con el que se compara se resalta en el gráfico de años superpuestos. La frase va
  en el HTML prerenderizado.
- **Histórico de cada embalse:** el navegador lo pide en directo al servicio
  ArcGIS del Ministerio. Es el que usa su panel público, sin documentación ni
  garantía de continuidad.
- **Feed RSS:** `/embalses/feed.xml`, con una entrada por boletín de las últimas 26
  semanas: el agua embalsada en España, el cambio desde el boletín anterior en puntos y
  en hm³, y la cuenca que más sube y la que más baja. Lo escribe `npm run build` en
  `dist` a partir de los dos JSON (lógica en `src/lib/embalsesFeed.ts`), así que se
  rehace con cada boletín y no se edita a mano. Es RSS 2.0 y no Atom porque lo leen
  todos los lectores y servicios. Los cambios en hm³ salen de restar el agua de las dos
  semanas, sin estimaciones. Las cuencas se ordenan por el cambio en hm³, que se muestra
  junto a los puntos: así una cuenca pequeña no encabeza el boletín por un vaivén de su
  porcentaje. La portada y las páginas de embalses lo anuncian con
  `<link rel="alternate">` en el `<head>`, `/embalses` lo enlaza al pie y
  `public/_headers` lo sirve como `application/rss+xml`.
- **Silueta de cada embalse:** `public/data/siluetas.json`, que genera `npm run siluetas`
  (`scripts/generar-siluetas.mjs`, con la lógica en `scripts/siluetas.mjs`). Sale del
  [Inventario de Presas y Embalses](https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/agua/inventario-presas-embalses.html)
  del MITECO (3.170 contornos a escala 1:25.000, actualizado en 2021), que se puede usar
  libremente citando «© Ministerio para la Transición Ecológica y el Reto Demográfico»; el
  script lo lee de su servicio ArcGIS `UP_Presas_y_embalses`. Cada embalse del boletín se casa
  con su contorno por el nombre, la distancia a su presa (10 km como mucho) y la capacidad;
  el script lista al final los casos dudosos y los que se quedan sin silueta, y las
  correcciones a mano van en `scripts/siluetas-manual.mjs` (los «Sistema…» son varios lagos
  y no llevan silueta). Los contornos se simplifican con Douglas-Peucker y se guardan como
  un trazo SVG de 400 unidades por el lado mayor, con el norte arriba (unos 300 KB, 120 KB
  comprimidos). La ficha lo carga aparte, sin guardarlo en localStorage, y pinta de azul la
  parte del embalse que corresponde a su porcentaje de agua, empezando por la presa: el
  script guarda cuánto hay que alejarse de ella para cubrir cada 5 % de la superficie. Si
  no hay silueta, la ficha muestra el círculo. Es un dato estático: solo hay que repetirlo
  si cambian los embalses del boletín.
- **Provincia de cada embalse:** `src/data/provinciasEmbalses.json`, que genera
  `npm run provincias-embalses` (`scripts/generar-provincias-embalses.mjs`, con la lógica en
  `scripts/provincias-embalses.mjs`) del mismo inventario: la provincia del contorno que casó
  la silueta (una o varias, si el embalse ocupa más de una) y, si no tiene, la de la presa
  del inventario más cercana, a 3 km como mucho (los «Sistema…» y las obras de Santolea; el
  script los lista al final). Va dentro de la app (unos 12 KB), porque la ficha la escribe en
  el HTML. Se repite después de `npm run siluetas`.

### Electricidad hidráulica

- **Lo que producen las centrales hidráulicas:** `public/data/hidraulica.json`, que genera
  `npm run hidraulica` (`scripts/actualizar-hidraulica.mjs`, con la lógica en `scripts/hidraulica.mjs`).
  Sale de [REData](https://www.ree.es/es/datos/apidatos), la API pública de Red Eléctrica: la
  generación diaria de toda España por tecnología, «Hidráulica» y el total. Guarda la última semana
  completa (de lunes a domingo) y los últimos doce meses, con su peso en el total, el mismo periodo
  del año anterior y lo normal: la media de los diez años anteriores. La semana se compara con la
  que cae 52 semanas antes de cada año, para que empiece también en lunes.
- La API tiene CORS, pero se descarga por lotes para no depender de ella al cargar la página y porque
  sin su caché tarda unos minutos. Lo ejecuta el mismo flujo que los embalses; no publica semanas o
  meses incompletos o inverosímiles y, si falla, los embalses se publican igual. Si solo cambia la
  fecha de actualización, no reescribe el fichero.
- Sus condiciones permiten publicar los datos con fines informativos y no comerciales, citando a Red
  Eléctrica como fuente y la fecha de la última actualización, sin alterar su sentido ni usar sus
  logotipos. Lo hace `src/components/embalses/HydroPower.tsx`.

### Electricidad por fuente y demanda

- **De dónde sale la electricidad:** `public/data/electricidad.json`, que genera
  `npm run electricidad` (`scripts/actualizar-electricidad.mjs`, con la lógica en
  `scripts/electricidad.mjs`). Sale de REData, como la hidráulica: la generación diaria de toda
  España por tecnología (`generacion/estructura-generacion`) y la demanda
  (`demanda/evolucion`). Las quince tecnologías de Red Eléctrica se juntan en ocho fuentes: eólica
  (con la hidroeólica), solar (fotovoltaica y térmica), hidráulica, otras renovables, nuclear, ciclo
  combinado, cogeneración y «carbón y otras». Lo que Red Eléctrica añada cae en «otras», renovable
  o no según su tipo. El porcentaje renovable es el de la generación, como el que publica Red Eléctrica.
- Guarda las 52 últimas semanas completas (de lunes a domingo), cada una con la demanda y el
  porcentaje renovable de la misma semana 52 semanas antes. Para la última semana, además, la de
  hace un año fuente a fuente y lo normal: la media de los cinco años anteriores, no diez, porque la
  mezcla cambia deprisa. Pide unos dos años seguidos y sueltas las semanas de lo normal: tarda unos
  dos minutos y medio.
- Lo ejecuta el mismo flujo que los embalses, después de la hidráulica; si falla, los embalses se
  publican igual. No publica semanas a medias, cifras inverosímiles ni fuentes que no sumen el total
  (`findProblem`). Si solo cambia la fecha de actualización, no reescribe el fichero.
- Las mismas condiciones que la hidráulica (aviso legal de Red Eléctrica, §5.1): fines informativos
  y no comerciales, Red Eléctrica citada de forma clara como fuente de la información y de los datos,
  sin alterar su sentido, con la fecha de la última actualización y sin sus logotipos. La página lo
  pone bajo la tabla, bajo los gráficos y al final, donde aclara qué cálculos son nuestros y que no es
  de Red Eléctrica; también el pie de la web y el `creditText` de su Dataset. Como el aviso no habla
  de redistribuir datos derivados, la página no ofrece el fichero para descargar.

### Lluvia

- **Lluvia de la última semana:** `public/data/lluvia.json`, que genera `npm run lluvia`
  (`scripts/actualizar-lluvia.mjs`, con la lógica en `scripts/lluvia.mjs`). Son las
  65 estaciones del boletín hidrológico del MITECO, también en Baleares, Canarias, Ceuta
  y Melilla: el servicio ArcGIS `Pluviometros_Mapa` da sus coordenadas y la última
  semana, y `Pluviometros_Total`, el histórico desde 1995. Lo normal es la media de esa
  semana y de las dos vecinas en los años anteriores (al menos cinco). Lo ejecuta el
  mismo flujo que los embalses; no publica datos incompletos o inverosímiles y, si
  falla, los embalses se publican igual.
- **Lluvia desde el 1 de octubre:** `public/data/lluvia-acumulada.json`, que genera
  `npm run lluvia-acumulada` (`scripts/actualizar-lluvia-acumulada.mjs`, con la lógica en
  `scripts/lluvia-acumulada.mjs`). El año hidrológico empieza el 1 de octubre. El servicio
  `Pluviometros_Total` suma en el servidor lo que llovió en cada estación desde la primera
  semana de octubre hasta el último boletín, cada año desde 1995. Lo normal es la **media** de
  esas mismas semanas en los años anteriores completos (al menos diez), como en los valores
  normales de la AEMET. La mediana no hace falta: al sumar semanas la cifra ya no depende de una
  tormenta suelta como en una semana sola, y la media de las estaciones cuadra con la de cada una. La cifra de cada cuenca y la de la península (sin Baleares, Canarias, Ceuta ni
  Melilla, como en los embalses) son la media de sus estaciones, y lo normal, la de esas mismas.
  Una estación a la que le falta una semana se queda fuera, y una cuenca sin la mitad de sus
  estaciones se queda sin cifra. No se publica si falta una semana entera o el 10 % de las
  estaciones. El boletín junta en una zona las dos cuencas del Cantábrico y las de Guadalete-Barbate
  y Tinto, Odiel y Piedras: sus páginas muestran la de esa zona (`src/lib/rainYear.ts`). Sale con una
  frase y barras en `/embalses`, en cada cuenca y en las fichas de las islas, Ceuta y Melilla
  (`src/components/embalses/RainSinceOctober.tsx`), también en su HTML prerenderizado.
  El boletín junta Canarias en una zona, pero tiene una estación en Tenerife (Santa Cruz) y en
  los aeropuertos de Gran Canaria, Fuerteventura y Lanzarote: la ficha de esas islas muestra primero
  su estación frente a lo normal, con la media de Canarias como contexto y el aviso de que una
  estación de costa o de aeropuerto no representa el interior ni las cumbres. La estación de cada
  isla se busca por el nombre de la isla (`stationOfIsland`), y un test con el JSON publicado falla
  si el boletín cambia sus estaciones. La Palma, La Gomera y El Hierro no tienen estación: muestran
  la media de Canarias y lo dicen, igual que una isla cuya estación no tenga todas las semanas.
  Baleares y las ciudades muestran su propia zona del boletín. Estas
  cifras no entran en la media peninsular. La sección se omite si la zona no tiene dato
  suficiente; la nota indica los años completos de referencia de sus estaciones (12 en
  Ceuta en el boletín de diciembre de 2026). Lo ejecuta el mismo flujo que los embalses y,
  si falla, lo demás se publica igual.
- **Semanas repetidas:** si el Ministerio carga dos veces una semana, como hizo con los
  embalses el 8/12/2026, los scripts de la lluvia y de los ríos cuentan un solo dato por
  estación y fecha, con la misma regla que los embalses: se quedan con la última carga (el
  OBJECTID más alto) y lo avisan en el log de la acción con un `::warning`
  (`scripts/duplicados.mjs`, con tests). `actualizar-lluvia.mjs` y `actualizar-rios.mjs`
  limpian las filas que bajan de los servicios `_Mapa` y `_Total`. La lluvia acumulada se
  suma en el servidor: una consulta agrupada con `having` (por fecha y estación; el campo
  `Años` no admite `having`) localiza las fechas con copias, que se dejan fuera de esa suma y
  se suman en el script con una fila por estación. Si las copias de una fecha dan datos
  distintos en más del 5 % de sus estaciones, no se sabe cuál es la buena y no se publica.

### Temperatura

- **Temperatura de la última semana:** `public/data/temperatura.json`, que genera
  `npm run temperatura` (`scripts/actualizar-temperatura.mjs`, con la lógica en
  `scripts/temperatura.mjs`). Sale de la API de AEMET OpenData, que pide una clave gratuita
  (se da de alta con un correo en https://opendata.aemet.es/centrodedescargas/altaUsuario). En
  local va en la variable `AEMET_API_KEY`, y en GitHub Actions, en el secreto del mismo nombre.
  La API responde desde GitHub Actions (comprobado en diciembre de 2026).
- Son 57 lugares (`PLACES`): las 52 capitales de provincia, con Ceuta y Melilla, y las cinco
  islas canarias sin capital. Cada uno usa la estación de AEMET más cercana que da datos diarios
  y tiene valores normales 1991-2020. Casi siempre está en la ciudad o en su aeropuerto, salvo en
  Guadalajara: la suya no tiene normales y se usa la de Torrejón de Ardoz. En Palencia se usa
  Autilla del Pino. Oviedo y Santander dan los datos con la estación automática (X) del
  observatorio de siempre, en el mismo sitio, y usan las normales de ese observatorio
  (`normalsId`). Cada lugar lleva su cuenca del boletín de embalses o su isla, Ceuta o Melilla
  (`basin`), y su código del INE si es capital.
- AEMET publica los datos diarios con unos cuatro días de retraso, y no todas las estaciones a
  la vez. El script pide los últimos 14 días de todas las estaciones en una sola petición. La
  semana son los siete días que acaban en el último con dato en al menos el 80 % de los lugares.
  La media de la semana necesita al menos seis días. Lo normal de cada día sale de las medias
  mensuales (`tm_mes_md`), repartidas en línea recta entre el centro de un mes y el del
  siguiente. Lo normal de la semana es la media de los mismos días que tienen dato.
- Las normales no cambian: se piden una vez y se guardan en el propio fichero (`normals`). Solo
  se vuelven a pedir si se añade una estación. Un lugar sin días suficientes sale «sin dato» (en
  diciembre de 2026, Ceuta, Lanzarote y Fuerteventura no daban diarios). No se publica si falta
  el dato de más del 20 % de los lugares, si hay temperaturas inverosímiles (por debajo de −25 °C,
  por encima de 40 °C o a más de 15 grados de lo normal), ni una semana anterior a la publicada o
  de hace más de tres semanas (`findProblem`).
- La acción `temperatura.yml` lo mira cada día a las 9:23 y a las 17:23 UTC y solo sube algo si
  llega un día nuevo. Antes de subir pasa lint, tests y build.
- Sale en el mapa de la portada (`?capa=temperatura`). Cada punto es un lugar, con el color de
  su diferencia con lo normal: menos de un grado es lo normal, y tres o más, mucho más frío o
  mucho más calor. También sale en la tabla del mapa, en cada cuenca (sus capitales) y en las
  fichas de las islas, Ceuta y Melilla (`src/components/WeekTemperature.tsx`), y con una frase
  en las páginas de cada provincia de embalses, carburantes y paro (`ProvinceLinks`). Todo va
  también en el HTML prerenderizado.
- Condiciones de la nota legal de AEMET: reutilización libre, también comercial, citando la
  fuente («Fuente: AEMET»), sin cambiar el sentido de los datos y con su fecha. Cada sitio donde
  sale lo dice, con la fecha del último dato y la aclaración de que la media de la semana y lo
  normal de esos días son cálculos nuestros. AEMET también está en el pie de la web.

### Ríos

- **Caudal de los ríos:** `public/data/rios.json`, que genera `npm run rios`
  (`scripts/actualizar-rios.mjs`, con la lógica en `scripts/rios.mjs`). Son las 124
  estaciones de aforo del boletín hidrológico del MITECO: el servicio ArcGIS `Caudales_Mapa`
  da sus coordenadas y el caudal del último boletín, en m³/s, y `Caudales_Total`, el histórico
  desde 2001. Lo normal es la mediana de esa semana y de las dos vecinas en los años anteriores
  (al menos cinco): una crecida no lo cambia. Las estaciones que no dan dato esa semana se
  guardan sin caudal y el mapa las muestra como «sin dato». Las semanas que el Ministerio
  cargue repetidas cuentan una vez (ver «Semanas repetidas» en la lluvia). Lo ejecuta el mismo flujo que los
  embalses; no publica boletines incompletos o inverosímiles y, si falla, los embalses se
  publican igual.
- **Estaciones bajo una presa:** unas 30 estaciones están justo debajo de una presa (Cedillo,
  Alcántara, Gabriel y Galán…) y miden lo que suelta el embalse, no lo que trae el río: pueden salir
  con 100 veces lo normal sin que haya crecida. El mismo script las marca con el campo `dam` (el
  nombre de la presa) a partir de la capa de puntos del Inventario de Presas y Embalses del MITECO
  (servicio ArcGIS `UP_Presas_y_embalses`, capa 0). Una estación está bajo una presa si hay una de
  al menos 5 hm³ a menos de 1 km, o en el mismo río a menos de 5 km. Las presas más pequeñas son
  azudes o balsas, y las estaciones de entrada a un embalse («Cíjara (Entrada)») quedan fuera
  porque están aguas arriba. Las correcciones a mano van en `DAM_CORRECTIONS`
  (`scripts/rios.mjs`). El mapa las pinta como rombos grises, sin compararlas con lo normal como
  si fuera una crecida; la tabla lo dice en «Frente a lo normal».

### Aeropuertos

- **Pasajeros por aeropuerto:** `public/data/aeropuertos.json`, que genera `npm run aeropuertos`
  (`scripts/actualizar-aeropuertos.mjs`, con la lógica pura y sus tests en `scripts/aeropuertos.mjs`
  y `scripts/aeropuertos.test.mjs`). Fuente: [Eurostat, `avia_paoa`](https://ec.europa.eu/eurostat/databrowser/view/avia_paoa/default/table),
  [CC BY 4.0](https://ec.europa.eu/eurostat/about-us/policies/copyright). Guarda el último mes completo,
  los pasajeros de cada aeropuerto, el mismo mes del año anterior, la variación, los totales y la
  fecha de actualización del conjunto en Eurostat. No mezcla meses. Eurostat publica con varios
  meses de retraso: el 14 de diciembre de 2026 el último mes completo es junio de 2026, con 34
  aeropuertos y 31.542.258 pasajeros. Solo cubre los aeropuertos principales, no los 46 de la red de
  Aena; el total es el de los aeropuertos incluidos, no el de toda esa red.
- **Definición:** frecuencia mensual (`freq=M`), pasajeros (`unit=PAS`), todos los vuelos
  (`schedule=TOTAL`, `tra_cov=TOTAL`) y «pasajeros a bordo» (`tra_meas=PAS_BRD`): los que llegan y
  los que salen, incluyendo el tránsito directo. Se elige frente a `PAS_CRD`, que excluye ese
  tránsito. El cotejo con la [nota de prensa de Aena de junio de 2026](https://www.aena.es/doc/detalleprensa/260714-aena-estadisticas-junio.pdf) da cifras próximas, sin
  convertirlas en equivalentes exactas: Eurostat registra 6.078.216 pasajeros en Madrid-Barajas,
  un 4,43 % más que un año antes; Aena registra 6.087.384 y un crecimiento del 4,5 %. La diferencia
  de pasajeros es del 0,15 % (`PAS_CRD`: 6.073.108, un 0,23 % menos). En los ocho aeropuertos
  que detalla esa nota, `PAS_BRD` difiere menos del 0,5 % y se acerca más que `PAS_CRD`, o igual
  en Valencia. No se usa el
  total de Aena para completar los aeropuertos ausentes. Si falta el dato de un aeropuerto hace
  un año, se indica «sin dato» y la variación del total compara solo los que tienen ambos meses.
- **Regla de publicación:** deben estar Madrid y Barcelona y todos los aeropuertos con dato el
  mes anterior o el mismo mes del año anterior. Además exige al menos 30 aeropuertos y no permite
  perder más de dos frente al fichero publicado. Rechaza cifras no enteras, pasajeros actuales
  nulos o negativos, más de 10 millones en un aeropuerto, totales fuera de 10–50 millones o una
  variación total superior al 30 %. Revisa también los saltos interanuales de cada aeropuerto:
  entre la mitad y 1,6 veces si tenía al menos 100.000 pasajeros, y entre 0,1 y 10 veces si tenía
  al menos 1000. Si falla la descarga o una comprobación, avisa y conserva el fichero anterior.
  `.github/workflows/aeropuertos.yml` reintenta los días 5, 12, 19 y 26 de cada mes; solo hace
  commit si cambian los datos, no por una nueva fecha global de Eurostat. Si la consulta completa
  devuelve 413 o una respuesta asíncrona, el script descarga mes a mes, con reintentos de red.
- **Mapa:** la capa `/?capa=aeropuertos` dibuja un círculo por aeropuerto, con área proporcional
  a los pasajeros y color según la variación interanual. Un toque o el ratón muestran su cifra;
  Canarias va en el recuadro. «Ver como tabla» incluye todos los aeropuertos, con las dos cifras
  mensuales y su variación, ordenables; la tabla también sale en el HTML prerenderizado de `/`.
  Los nombres y coordenadas se mantienen en `AIRPORTS`, de [OurAirports](https://ourairports.com/data/)
  (dominio público), con cuatro decimales. Un código nuevo conserva el dato en la tabla, sin
  colocarlo en el mapa, y el script avisa para revisar sus coordenadas.
- **Por qué Eurostat:** el [aviso legal de Aena, apartado 8](https://www.aena.es/es/aviso-legal.html)
  exige permiso escrito para reproducir los informes mensuales. Se usa la fuente abierta de
  Eurostat mientras Manuel solicita ese permiso. Un posible cambio de fuente se gestiona aparte
  en OD-68; las notas de prensa solo sirven para cotejar la definición, no para generar el JSON.

### Terremotos

- **Terremotos de los últimos 3, 10 y 30 días en España y su entorno:** la capa
  `/?capa=terremotos` consulta en directo el recurso web del IGN
  [`https://www.ign.es/web/resources/sismologia/tproximos/terremotos.js`](https://www.ign.es/web/resources/sismologia/tproximos/terremotos.js),
  citado por la tarea OD-48. **No es un GeoJSON puro ni está documentado:** es un
  JavaScript con tres variables (`var dias3`, `var dias10`, `var dias30`), cada una
  con un `FeatureCollection` de puntos y propiedades `evid`, `mag`, `magtype`,
  `depth`, `fecha`, `fechalocal`, `loc`, `intensidad`, `typeplot` y `tipoint`.
  El 14 de diciembre de 2026 respondía con `Content-Type: application/javascript`,
  `Access-Control-Allow-Origin: *`, `Cache-Control: s-maxage=120, public` y
  `Last-Modified` que cambiaba cada pocos minutos; los datos más recientes tenían
  unos minutos de retraso. Se comprobaron las ventanas: los 3, 10 y 30 días traían
  eventos hasta 2,98, 9,99 y 29,92 días de antigüedad, y un test sobre la instantánea
  publicada falla si alguna ventana deja de cubrir su periodo. La página oficial de
  [últimos terremotos](https://www.ign.es/web/ign/portal/ultimos-terremotos) y sus
  vistas `get10dias`, `get30dias` y `getAnio` devuelven HTML de solo 10 y 30 días
  (y un año), sin 3 días ni GeoJSON; el
  [GeoRSS del IGN](https://www.ign.es/ign/RssTools/sismologia.xml) solo cubre 10
  días; `todos_visualizadores.js` sirve 30 días próximos y 90 de Canarias, sin
  ventana de 3 días; el antiguo intento FDSN (`/fdsnws/event/1/query`) responde 404.
- **Arquitectura y respaldo:** como el recurso tiene CORS, el navegador lo pide en
  directo (TanStack Query, sin guardarlo en `localStorage`, con `cache: "no-store"`
  y actualización cada dos minutos mientras la capa está abierta). La hora que se
  muestra como «Actualizado por el IGN» es su cabecera `Last-Modified`; si falta o
  no es válida se muestra la hora de descarga y se dice. `public/data/terremotos.json`
  es una instantánea normalizada que genera `npm run terremotos`
  (`scripts/actualizar-terremotos.mjs`, con la lógica pura y sus tests en
  `scripts/terremotos.mjs` y `scripts/terremotos.test.mjs`); se usa para dibujar la
  capa en el HTML prerenderizado (que luego sustituye la consulta en directo) y como
  respaldo si el IGN falla, siempre avisando de que son los últimos datos guardados
  y de su fecha. El script no tiene flujo periódico: si se ejecuta y el IGN falla o
  devuelve algo incompleto, conserva el fichero anterior; conviene ejecutarlo de vez
  en cuando para que el prerender y el respaldo no sean muy antiguos. El endpoint no
  tiene garantía de estabilidad: si cambia de formato, desaparece, tarda más de 10
  segundos o no incluye alguna variable, se avisa, se desactivan las ventanas que
  falten y, si es posible, se recurre al respaldo; si tampoco se puede, se muestra el
  error con opción de reintentar. Una fuente vacía se presenta como ausencia de datos
  del IGN, no como ausencia de terremotos. Si la hora de actualización tiene más de
  20 minutos se avisa de que pueden faltar sismos recientes.
- **Datos y filtros:** `fecha` se interpreta como UTC explícito (no se usa
  `fechalocal`, que en el IGN llega a traer fechas imposibles como `1999-01-01`). Cada
  ventana se filtra con su variable (`dias3`, `dias10`, `dias30`) y la hora de
  actualización, en UTC. Se descartan fechas o coordenadas inválidas, fechas futuras
  y duplicados por `evid`; una magnitud no numérica queda como «sin dato». La zona es
  la que define el pie de la página oficial del IGN para los terremotos próximos:
  península, Baleares, Ceuta y Melilla entre 20 ºO y 6 ºE y 32 ºN y 45 ºN, y Canarias
  entre 19 ºO y 13 ºO y 27 ºN y 30 ºN; incluye el entorno próximo (Portugal, Francia,
  norte de África y Atlántico cercano) y deja fuera lo que publica el IGN fuera de
  esas cajas. La fuente es el Instituto Geográfico Nacional, **CC BY 4.0** según la
  Orden FOM/2807/2015 de su [aviso legal](https://www.ign.es/web/ign/portal/info-aviso-legal),
  con la fecha de actualización y el aviso de datos provisionales en el mapa y en la
  tabla. El detalle de cada círculo o fila lleva lugar, magnitud y tipo, profundidad,
  intensidad si la hay y hora UTC.
- **Mapa y tabla:** los círculos crecen y cambian de color con la magnitud (cuatro
  tramos y un gris para magnitud sin dato); Canarias va en su recuadro. Un selector de
  3, 10 o 30 días comparte estado entre el mapa y la tabla; un botón se desactiva si
  el IGN no envía esa ventana. «Ver como tabla» da fecha y hora UTC, magnitud,
  profundidad y lugar, ordenables, con la misma fuente, licencia y hora de
  actualización. La tabla de terremotos de la instantánea del build va también en el
  HTML prerenderizado, oculta, como la de aeropuertos.

### Aguas subterráneas

- **Estado de los acuíferos:** `public/data/subterraneas.json`, que genera `npm run subterraneas`
  (`scripts/actualizar-subterraneas.mjs`, con la lógica en `scripts/subterraneas.mjs`). Son los 50
  piezómetros de referencia del boletín hidrológico del MITECO, solo en las cuencas peninsulares que
  gestiona el Estado: el servicio ArcGIS `Piezómetros_Situacion_Evolucion_Mensual` da la situación de
  cada uno (nivel bajo, normal o alto) y su evolución frente a los dos meses anteriores, y
  `Evolucion_Mensual_2`, la cota del agua de cada mes desde los años setenta. El Ministerio lo
  actualiza una vez al mes y con retraso, así que la portada de los embalses muestra bien el mes del
  dato. Su regla: el nivel es bajo si la medida del mes queda por debajo del percentil 30 de toda la
  serie del piezómetro, y alto si pasa del 70. El script repite esa regla para comprobar la
  clasificación (si no cuadra, no publica) y para contar los cinco años anteriores con las medidas
  que había cada mes. Lo ejecuta el mismo flujo que los embalses; si falla, los embalses se publican
  igual. La reutilización pide citar la fuente y conservar la fecha de actualización.

### Escasez de agua

- **Escenarios de escasez:** `public/data/escasez.json`, que genera `npm run escasez`
  (`scripts/actualizar-escasez.mjs`, con la lógica en `scripts/escasez.mjs` y la lectura del PDF en
  `scripts/pdf.mjs`). Sale del [informe mensual de seguimiento](https://www.miteco.gob.es/es/agua/temas/observatorio-nacional-de-la-sequia/informes-mapas-seguimiento.html)
  del Observatorio Nacional de la Sequía (MITECO), que solo se publica en PDF y JPG. Su anexo 3
  («Indicadores por DH») trae, para cada unidad territorial de escasez (UTE) de las demarcaciones que
  gestiona el Estado, Ceuta y Melilla, el índice de escasez de los últimos doce meses. El escenario
  (normalidad, prealerta, alerta o emergencia) no va escrito: es el color de la celda. El script lee
  con `pdfjs-dist` los textos y los rectángulos de color del PDF, los cruza por su posición y
  clasifica el color por su tono; no lo deduce del índice, porque los planes de sequía tienen reglas
  para entrar y salir de cada escenario. Si un color no se reconoce, falta una demarcación, hay menos
  de 110 UTE o el informe es más antiguo que el publicado, no se publica (`findProblem`). Las
  demarcaciones de las comunidades autónomas (Galicia Costa, Cataluña, País Vasco, Andalucía…) no
  están en el anexo, así que no salen. El informe sale una vez al mes, sin día fijo: el flujo `.github/workflows/escasez.yml` lo
  mira cada tres días, primero solo con la página y la cabecera del PDF (`scripts/mirar-escasez.mjs`),
  y solo descarga, lee y sube algo cuando hay informe nuevo. La página cita el informe, su anexo, la fecha de la
  situación y la de publicación (la cabecera `Last-Modified` del PDF).

La página 888 del teletexto dice dónde lloverá en los próximos siete días. El
navegador lo pide en directo a [Open-Meteo](https://open-meteo.com/) (sin clave,
para uso no comercial, citando la fuente) para la capital de cada provincia.
El mapa a bloques es `src/data/teletextMap.json`, que genera `npm run mapa-teletexto`.

### Mapa

Las provincias, las cuencas y los países vecinos están en `src/data/spainMap.json`, que genera
`npm run mapa`. Solo hay que repetirlo para cambiar el tamaño o el detalle del
mapa. `src/lib/spainMap.ts` sitúa encima cada embalse por sus coordenadas.

El boletín semanal solo cubre la península, así que las islas, Ceuta y Melilla
se dibujan aparte con línea discontinua y sin círculos (`src/components/map/IslandZones.tsx`).
Son diez demarcaciones hidrográficas: Baleares, las siete islas canarias, Ceuta y
Melilla. Sus contornos salen del servicio `Demarcaciones` del MITECO, en el mismo
script. Su texto, el organismo que publica sus reservas y un punto para el tiempo
están en `src/lib/islands.ts`. Canarias va en su recuadro, y Ceuta y Melilla llevan
un anillo para que se vean y se puedan tocar.

El mapa de portada permite acercar con la rueda, los botones o un pellizco con
dos dedos, y desplazarse arrastrando. `src/components/map/MapViewport.tsx` separa
los gestos de los enlaces: un toque abre la ficha, pero un arrastre no navega.
Los controles permiten restablecer la vista; con el mapa enfocado, también
funcionan las flechas, +, − e Inicio. La misma interacción se aplica a las capas del paro (`src/components/map/UnemploymentLayer.tsx`),
del precio de la gasolina y el diésel (`src/components/map/FuelLayer.tsx`), de la lluvia, de los ríos, de los aeropuertos (`src/components/map/AirportLayer.tsx`) y de
los terremotos (`src/components/map/EarthquakeLayer.tsx`). La de la lluvia está en
`src/components/map/RainLayer.tsx` y la de los ríos, en `src/components/map/RiverLayer.tsx`;
las piezas que comparten las capas (leyenda, mapa con zoom), en `src/components/map/MapPanel.tsx`.

Junto a los botones de capa, «Ver como tabla» abre los datos de la capa activa en una tabla
(`src/components/map/MapTable.tsx`) para quien usa un lector de pantalla o el teclado, o prefiere
las cifras: los embalses por cuenca, con el total de la península aparte; el paro registrado por provincia,
con su cambio en un mes y en un año, la tasa de la EPA frente a la media de España y los afiliados a la Seguridad Social; el precio de la gasolina y el diésel por provincia, en céntimos frente
a la media; la lluvia y el caudal de cada estación frente a lo normal; los
pasajeros de cada aeropuerto frente al mismo mes del año anterior; y los terremotos recientes
de los últimos 3, 10 o 30 días. Las estaciones de aforo sin dato salen como «sin dato», y las
que están bajo una presa, como «Bajo la presa de…». Cada columna se ordena con el botón de su
cabecera (`src/components/map/SortableTable.tsx`, con la lógica en `src/lib/sortTable.ts`) y el
título de la tabla lleva la fuente y la fecha. Se cierra con Escape. La tabla está siempre en el
HTML, oculta, así que la de los embalses sale también prerenderizada. El prerender añade además
las tablas de aeropuertos y de terremotos, aunque la capa inicial sea la de embalses. Al cambiar
de capa, un aviso para lectores de pantalla dice cuál se muestra.

#### El mapa, dibujado desde el HTML

Los mapas llegan dibujados en el HTML prerenderizado, con los datos del build, para que nada
salte mientras carga la app (OD-69):

- **Portada.** La capa de los embalses va dibujada con sus círculos, cuencas y leyenda. Las otras
  cinco van en `<template>` con sus datos (la de terremotos, con la última instantánea del build y
  la de los 3 días por defecto). Cloudflare sirve el mismo HTML para cualquier `?capa=`,
  así que dos scripts en línea muy cortos (`HomePage.tsx`) eligen la capa mientras el navegador lee
  la página: el primero esconde la de los embalses y el segundo pone la de `?capa=` y marca su
  botón. Sin JavaScript se queda la de los embalses. Lo que no se ve (las plantillas y las tablas
  ocultas) va al final del HTML, para que un pintado a medias no mueva los botones. Se descartó un esqueleto neutro, porque la capa
  aparecería después igualmente, y también pedir el fichero de la capa antes de pintar, que
  retrasaría todo el primer pintado.
- **Peso.** La tierra (provincias y países vecinos) va una sola vez, sin estilo, y cada capa la
  reutiliza con `<use>` y sus colores (`LandDefs` en `MapBase.tsx`). De los vecinos va lo que se ve
  sin acercar, y las coordenadas de los círculos van redondeadas a la centésima, muy por debajo
  de un píxel (`roundDot` en `spainMap.ts`). El HTML de la portada pasa de 7 KB a unos 59 KB con
  compresión (de 56 a 328 KB sin ella).
- **Mapas pequeños.** Llevan solo la tierra de su recuadro, recortada en el build (`clipPath` y
  `MapBase` con `box`). Son el de la ficha de cada embalse, con sus vecinos enlazados, y el de cada
  isla, Ceuta y Melilla. El de Tenerife lleva también sus 1.839 galerías, pozos y manantiales.
- **La app.** Sustituye ese HTML cuando puede pintar lo mismo, así que espera también el fichero de
  la capa de `?capa=` (en terremotos, la consulta en directo al IGN con su respaldo) y, en las
  fichas, las siluetas (`siluetas.json`, que el HTML precarga), que también van prerenderizadas. En
  cuanto se abre la portada, pide los ficheros de las demás capas: son pequeños, y así cada botón
  pinta su capa al momento. Los terremotos no se precargan porque el recurso del IGN pesa bastante
  más y solo se pide al abrir su capa.
- **Leyenda.** En el móvil la leyenda tiene siempre la misma altura (el 40 % de la pantalla), así
  que el mapa no cambia de tamaño al cambiar de capa ni al tocar un sitio.

El teletexto sigue sin prerenderizar: se enciende con una animación, que se vería dos veces.

### Fuentes de las islas

Antes de publicar datos de las islas, Ceuta y Melilla hay que mirar qué deja hacer cada
fuente (revisado en diciembre de 2026, OD-22). Que una web no diga nada no equivale a una
licencia abierta. Las cifras de cada isla se citan siempre con su fuente y su fecha, y nunca
se suman a los totales del boletín.

| Fuente | Condiciones | Cómo citarla |
| --- | --- | --- |
| Confederación Hidrográfica del Guadalquivir: SAIH de Ceuta y Melilla | Se puede reproducir citando el origen ([aviso legal del SAIH](https://www.chguadalquivir.es/saih/AvisoLegal.aspx)). | «Fuente: SAIH Guadalquivir (CHG). Datos no contrastados», con la fecha y la hora de la lectura. |
| Consejo Insular de Aguas de Gran Canaria | Se puede reproducir citando el origen ([aviso legal](https://www.aguasgrancanaria.com/el_consejo/avisos.php)). | «Fuente: Consejo Insular de Aguas de Gran Canaria», con el mes de la lectura. |
| Govern de les Illes Balears: reservas hídricas e índice de sequía | Licencia CC BY-SA ([avís legal](https://www.caib.es/webgoib/av%C3%ADs-legal)): hay que citar y publicar lo que derivemos con la misma licencia. | «Fuente: Direcció General de Recursos Hídrics, Govern de les Illes Balears (CC BY-SA)», con el mes. |
| ISTAC | Licencia tipo de la Ley 37/2007 ([aviso legal](https://www.gobiernodecanarias.org/istac/aviso_legal.html)). | «Fuente: Instituto Canario de Estadística (ISTAC)», con la fecha de actualización. |
| MITECO: informe de seguimiento de los planes hidrológicos, con una ficha por isla | «Puede ser utilizada en parte o en su integridad, sin necesidad de autorización expresa, siempre que se cite la fuente» ([aviso legal](https://www.miteco.gob.es/es/atencion-al-ciudadano/aviso-legal.html)). | «Fuente: Ministerio para la Transición Ecológica y el Reto Demográfico», con el año del informe, la ficha y el día en que se subió. |
| INE | Reutilización citando la fuente ([aviso legal](https://www.ine.es/dyngs/AYU/index.htm?cid=125)). | «Elaboración propia con datos extraídos del sitio web del INE: www.ine.es», con la fecha. |
| Emaya: Cúber y Gorg Blau | Hace falta su permiso por escrito ([nota legal](https://www.emaya.es/nota-legal/)). | No usar hasta que contesten. |
| Consejo Insular de Aguas de La Palma | Todos los derechos reservados; uso público solo con permiso escrito ([aviso legal](https://lapalmaaguas.com/aviso-legal/)). | No usar hasta que contesten. |
| Consejo Insular de Aguas de Tenerife: obras de captación en [datos.tenerife.es](https://datos.tenerife.es/ckan/dataset/obras-de-captacion-de-aguas-subterraneas-de-la-isla-de-tenerife) | Licencia CC BY (`license_id` `cc-by` en el catálogo). | «Fuente: Consejo Insular de Aguas de Tenerife, datos.tenerife.es (CC BY)», con el mes de actualización del inventario. |
| BALTEN (Tenerife) | Solo copias privadas ([aviso legal](https://www.balten.es/Home/AvisoLegal)), y no publica las cifras en su web. | No usar hasta que contesten. |
| Consejos Insulares de Aguas de Lanzarote, Fuerteventura, La Gomera y El Hierro | Lanzarote pide permiso; los demás reservan los derechos o no dicen nada de los datos. | Para el origen del agua, mejor citar el plan hidrológico insular aprobado por decreto, el ISTAC o el INE. |

Las notas de origen del agua de Lanzarote, Fuerteventura, El Hierro, La Gomera, Tenerife,
La Palma, Ceuta y Melilla citan las memorias de los planes hidrológicos aprobados y sus
decretos (`src/components/embalses/IslandWaterOrigin.tsx`). Son contenido editorial
prerenderizado, sin un fichero de datos nuevo: describen el sistema y muestran el año de
referencia, sin presentarlo como reservas actuales. Separan abastecimiento, riego y usos
turísticos propios, y no publican porcentajes sin contraste entre documentos independientes.
En Fuerteventura se advierte de la información parcial del plan; en La Palma, del apoyo
excepcional de la desalación al riego tras la erupción, en los datos de 2022. Las fuentes
primarias son los documentos oficiales aprobados, no las webs de los consejos insulares.

La ficha de Tenerife dice si la isla está en emergencia hídrica
(`src/components/embalses/WaterEmergency.tsx`, con las fechas en `src/lib/waterEmergency.ts`).
Cada fecha sale de un documento oficial enlazado: el anuncio del Consejo Insular de Aguas en el
[BOC n.º 223 de 2025](https://sede.gobiernodecanarias.org/boc/boc-a-2025-223-3803.pdf) (última
prórroga, de cuatro meses, acordada el 16/10/2025) y la nota del Cabildo del 27/2/2026 que la da
por terminada. La prensa solo sirve para localizar esos documentos. La frase se calcula con la
fecha del día (la del build en el HTML prerenderizado): pasado el último día de la prórroga o tras
el cierre oficial, ya no dice que esté vigente. Si se declara una emergencia nueva o una prórroga,
se añade en `WATER_EMERGENCIES` con su anuncio oficial.

### Reservas de Baleares

| Fichero generado | Script |
| --- | --- |
| `public/data/baleares.json` | `npm run baleares` |

El script `scripts/actualizar-baleares.mjs` descubre el ODS enlazado desde el
[Portal del Agua del Govern](https://www.caib.es/sites/aigua/es/evolucion_de_las_reservas_hidricas_e_indice_de_sequia-22867/)
y lee los valores numéricos de sus medias ponderadas: Mallorca, Menorca, Eivissa,
el conjunto de Baleares y, si la hoja lo incluye, Illes Pitiüses. No calcula una
media simple entre islas ni atribuye a Formentera una cifra que no tiene.
La lógica pura y sus pruebas están en `scripts/baleares.mjs` y `scripts/baleares.test.mjs`.
El flujo `.github/workflows/baleares.yml` lo consulta mensualmente con reintentos
los días 6, 13, 20 y 27, y solo publica cuando cambian los datos.

La hoja disponible el 12 de diciembre de 2026 se llama
`Reserves_Hidriques_2026_10_com_sempre_editable_es.ods`: todavía es de octubre,
no de noviembre. Su URL de descarga es
`https://www.caib.es/sites/aigua/f/569422`; el script descubre el enlace de nuevo
en cada ejecución, por si el Govern cambia el identificador. Se ha contrastado
el 37 % de Mallorca y el 39 % de Menorca de octubre con la
[noticia oficial del 6 de diciembre](https://www.caib.es/pidip2front/ficha_convocatoria.xhtml?lang=ca&urlSemantica=les-reserves-hidriques-de-les-illes-balears-pugen-fins-al-41-durant-el-mes-de-novembre),
que los cita como el valor previo a noviembre. Esa noticia confirma el 41 % de
reservas totales en noviembre, pero no enlaza un ODS nuevo: esa cifra no se
transcribe ni se adelanta en nuestra sección de reservas.

**El índice de sequía no está en ese ODS.** Se lee por separado del
[índice oficial del Portal del Agua](https://www.caib.es/sites/aigua/es/index_de_sequera/).
Mientras ese portal se actualiza (aún muestra septiembre de 2026), se consulta
también la noticia oficial anterior, que publica el índice de noviembre de 2026
(0,403). Se elige el mes más reciente, conservando el anterior si no hay uno nuevo.
Cada bloque muestra su propio mes y enlace: no se mezclan las fechas ni se
confunde el índice, de 0 a 1, con el porcentaje de reservas o con los escenarios
de sequía de cada unidad de demanda.

Antes de escribir se comprueban el mes del nombre frente a la última columna,
las tres islas, los rangos, las celdas vacías y la coherencia del total ponderado.
Si falta la hoja, cambió el formato, una isla desaparece o el dato retrocede,
el script avisa y conserva íntegro el fichero anterior. No completa huecos con
cifras del mes anterior. La ficha `/embalses/cuenca/islas-baleares` incorpora
esta pequeña instantánea en su HTML prerenderizado y la consulta desde el JSON
con la caché habitual de la web; no entra en las cifras peninsulares. Junto a cada bloque figura «Fuente: Direcció
General de Recursos Hídrics, Govern de les Illes Balears (CC BY-SA)», el mes y
el aviso de que los datos derivados se publican también bajo CC BY-SA. El JSON
incluye la misma atribución y licencia.

### Embalses de Ceuta y Melilla

| Fichero generado | Script |
| --- | --- |
| `public/data/ceuta-melilla.json` | `npm run ceuta-melilla` |

Los embalses del Renegado y del Infierno (Ceuta) y de Las Adelfas (Melilla) no salen en el
boletín semanal del Ministerio. Los publica al momento el
[SAIH Guadalquivir](https://www.chguadalquivir.es/saih/CeutaMelilla.aspx), de la Confederación
Hidrográfica del Guadalquivir. El script `scripts/actualizar-ceuta-melilla.mjs` lee esa página
una vez al día (flujo `.github/workflows/ceuta-melilla.yml`, a las 8:17 UTC, la hora de la primera pasada de embalses) y guarda, de cada
embalse, la capacidad, el volumen y el porcentaje en hm³, el nivel y el máximo normal, con la
hora de la lectura que da la página («Actualizados: …», hora peninsular). La página va en
Latin-1 y con coma decimal. La lógica pura y sus pruebas están en `scripts/ceuta-melilla.mjs`
y `scripts/ceuta-melilla.test.mjs`, con un recorte de la página real en `scripts/fixtures/`.

Antes de escribir se comprueba que están los tres embalses, que el porcentaje cuadra con su
volumen y su capacidad, que la capacidad no cambia, que la lectura no es anterior a la publicada
ni futura y que no hay saltos de más de 40 puntos. Si algo falla, o el SAIH no responde, el
script avisa y conserva la lectura anterior. La página responde desde GitHub Actions
(comprobado el 17/12/2026).

Son **datos no contrastados**. El [aviso legal del SAIH](https://www.chguadalquivir.es/saih/AvisoLegal.aspx)
autoriza la reproducción citando el origen: junto a las cifras figuran «Fuente: SAIH Guadalquivir
(Confederación Hidrográfica del Guadalquivir)», «Datos no contrastados», la fecha y la hora de la
lectura y el enlace a la página. Salen en las fichas `/embalses/cuenca/ceuta` y
`/embalses/cuenca/melilla` (HTML prerenderizado), en la lista de islas y ciudades de `/embalses`
y en la leyenda y el tooltip de Ceuta y Melilla del mapa de la portada. No entran en los totales
de España. El porcentaje de cada ciudad es el volumen de sus embalses entre su capacidad; son
cifras del mismo momento y la misma fuente.

### Presas de Gran Canaria

| Fichero generado | Script |
| --- | --- |
| `public/data/presas-gran-canaria.json` | `npm run presas-gran-canaria` |

El Consejo Insular de Aguas de Gran Canaria publica en
[su página de volúmenes](https://www.aguasgrancanaria.com/presas/volumenes.php) un Excel por año
(`/pdfs/Presas/Volumenes/2026.xlsx`) con la altura y el volumen de sus siete presas (Chira,
Ayagaures, Gambuesa, El Mulato, Candelaria, Fataga y Vaquero) a fin de cada mes; cada libro trae
también las hojas de los dos años anteriores. El script `scripts/actualizar-presas-gran-canaria.mjs`
busca en esa página el Excel más reciente, lo lee y guarda, de cada presa, la capacidad, el volumen
(en m³), la altura y la altura máxima del último mes con las siete leídas, y el total de las siete
a fin de cada mes del libro. Un mes en el que falta alguna presa no entra en la serie (en enero de
2025 no se leyó El Mulato). Si la hoja del año nuevo aún no tiene meses, toma el último de la hoja
anterior. El flujo `.github/workflows/presas-gran-canaria.yml` lo mira los días 2, 7, 12, 17, 22
y 27 de cada mes y solo hace commit si cambia. La lógica pura y sus pruebas están en
`scripts/presas-gran-canaria.mjs` y `scripts/presas-gran-canaria.test.mjs`, con el Excel real en
`scripts/fixtures/`.

Antes de escribir se comprueba que están las siete presas, que el volumen no pasa de la capacidad,
que la capacidad no cambia, que el mes no es anterior al publicado ni futuro, que ninguna pierde
más de la mitad de su capacidad en un mes (una tormenta puede llenarlas, pero no vaciarlas tan
deprisa) y que la serie cuadra con las presas. Si algo falla, o el Consejo no responde, el script
avisa y conserva el mes anterior. La página y el Excel responden desde GitHub Actions (comprobado
el 18/12/2026).

**Soria va aparte.** Es la mayor presa de la isla, pero no es del Consejo, sino de la Comunidad de
Aguas La Lumbre (en la que participa el Cabildo), y la hoja la da a cero todos los meses desde al
menos enero de 2024 sin explicar si está vacía o si falta la lectura. Además, la hoja la mide
frente a su máximo histórico (13,0 hm³), no frente a su capacidad (32,0 hm³). Por eso el
porcentaje de la isla es el de las siete presas del Consejo, el mismo «%EMBALSADO TOTAL» de su
hoja, y Soria se cuenta en un texto aparte.

El [aviso legal del Consejo](https://www.aguasgrancanaria.com/el_consejo/avisos.php) autoriza la
reproducción citando el origen: junto a las cifras figuran «Fuente: Consejo Insular de Aguas de Gran
Canaria», el mes de la lectura y los enlaces a la página y al Excel. Salen en la ficha
`/embalses/cuenca/gran-canaria` (HTML prerenderizado, con una barra por mes), en la lista de islas
de `/embalses` y en la leyenda y el tooltip de Gran Canaria del mapa de la portada. No entran en los
totales de España.

### Galerías, pozos y manantiales de Tenerife

| Fichero generado | Script |
| --- | --- |
| `public/data/captaciones-tenerife.json` | `npm run captaciones` |

El inventario «Obras de captación de aguas subterráneas de la isla de Tenerife» del
Consejo Insular de Aguas está en datos.tenerife.es con licencia CC BY. El script
`scripts/actualizar-captaciones.mjs` pide el conjunto a la API de CKAN (`package_show`) y
busca por su nombre el CSV y el diccionario de datos de galerías, pozos y manantiales:
no fija las URL de los recursos. La lógica pura y sus pruebas están en
`scripts/captaciones.mjs` y `scripts/captaciones.test.mjs`.

El JSON guarda el caudal total de la isla por año y tipo de obra, cuántas daban agua cada
año y los puntos del mapa: longitud y latitud con cuatro decimales y el caudal del último
año (unos 40 KB, 12 KB comprimido). Los manantiales no tienen caudal en el inventario.
Los CSV traen decimales con coma en unos años y con punto en 2022, y cabeceras con un
espacio delante (« caudal_aprovechado_2005»); los pozos no tienen columna de 2005, y la
gráfica lo dice en lugar de rellenarlo. Una celda vacía es un dato que falta, no un cero.

**Unidad.** El caudal va en litros por segundo (l/s): caudal aprovechado en las galerías y,
en los pozos, caudal medio continuo como si bombearan las 24 horas. Manuel la confirmó el
12 de diciembre de 2026 como criterio del mantenedor. Además, los diccionarios de datos
JSON del conjunto ponen «(litros/segundo)» en cada columna de caudal, y el script deja de
publicar si una columna deja de decirlo. La equivalencia anual se calcula con
1 l/s ≈ 0,0315 hm³/año.

No publica, y conserva el fichero anterior, si cambia la licencia, falta un recurso o una
columna, una fila viene cortada, un caudal no es un número, falta alguno de los años de
1985 a 2022 o uno de los ya publicados, hay menos filas de las esperadas o un 5 % menos que
la versión anterior, hay códigos repetidos, una obra cae fuera de Tenerife, una obra pasa
de 1000 l/s, un total anual sale de lo verosímil (galerías 1000–9000 l/s, pozos 500–4000) o
cambia más de un 20 % respecto a lo publicado. El flujo `.github/workflows/captaciones.yml`
lo ejecuta el día 9 de cada mes con `continue-on-error` y solo sube algo si los datos
cambian.

La ficha `/embalses/cuenca/tenerife` muestra, debajo de «De dónde sale el agua», un resumen
con cifras redondeadas, la gráfica del caudal de galerías y pozos y un mapa con las 1.839
obras (`src/components/embalses/TenerifeWaterWorks.tsx`, con el texto y los puntos en
`src/lib/tenerifeWorks.ts`). El texto y el mapa con sus puntos salen en el HTML
prerenderizado; la gráfica, solo en el navegador. Las demás islas no cambian.

### Agua desalada y regenerada en Canarias

| Fichero generado | Script |
| --- | --- |
| `public/data/agua-canarias.json` | `npm run agua-canarias` |

La ficha de cada isla canaria dice cuánta agua desalada y regenerada se suministró en los cinco
últimos años hidrológicos (OD-45, `src/components/embalses/CanaryWaterSupply.tsx`, con los textos en
`src/lib/canaryWater.ts`). Sale en el HTML prerenderizado.

- **Fuente:** el [informe de seguimiento de los planes hidrológicos](https://www.miteco.gob.es/es/agua/temas/planificacion-hidrologica/planificacion-hidrologica/seguimientoplanes.html)
  del MITECO, que trae una ficha en PDF por demarcación; en Canarias, cada isla es una. El último es
  el de 2023, publicado como avance en diciembre de 2025, con datos de 2018-19 a 2022-23.
- **Qué se toma:** la fila «Volumen suministrado» de las tablas de reutilización y de desalinización
  del apartado 2.3, en hm³. La lógica pura y sus pruebas están en `scripts/agua-canarias.mjs`; los
  textos del PDF los lee `scripts/pdf.mjs`.
- **Huecos:** «-» y «ND» son `null` y se muestran como «Sin dato». La memoria general del informe
  rellena algunos de esos huecos con un cero o con la cifra del plan, así que se usan las fichas.
- **Estimaciones:** salvo en Tenerife y La Palma, el informe repite la misma cifra varios años, y a
  veces es la del plan. La página lo avisa cuando pasa. El propio informe dice que el grado de
  incertidumbre es alto. Por eso no hay gráfico, ni total de Canarias, ni porcentajes.
- **Regla de publicación** (`findProblem`): deben estar las siete islas, con cinco años que acaben en
  el del informe y cifras verosímiles. No se pisa lo publicado con un informe anterior, con menos
  datos o con una cifra que cambie más de la mitad.
- **Cuándo:** es anual, así que se lanza a mano cuando sale un informe nuevo, sin acción de GitHub.
  Espera 10 segundos entre peticiones, como pide el `robots.txt` del Ministerio. Al cambiar de
  informe hay que repasar las notas de La Palma y La Gomera (`NOTES` en `src/lib/canaryWater.ts`).
- **Lo que no se usa:** el ISTAC publica cada dos años cifras de toda Canarias, no por isla, y su
  «agua para desalación» es la que se capta, no la que se produce. No se pueden comparar con estas.

El servidor MCP no lleva este fichero.

### Nivel del agua subterránea en Tenerife

La ficha de Tenerife da el nivel del agua en cuatro pozos y sondeos, año a año (OD-44,
`src/components/embalses/AquiferLevels.tsx`, con los textos en `src/lib/aquiferLevels.ts`). Sale en
el HTML prerenderizado.

- **Fuente:** la misma ficha por isla del MITECO que el agua desalada, apartado 2.2, «Niveles
  piezométricos». Va en el mismo fichero, `public/data/agua-canarias.json`, en `levels`, y lo genera
  el mismo `npm run agua-canarias`. Está en metros sobre el nivel del mar, con la altura del terreno.
- **Qué no se hace:** ni medias entre puntos, ni un titular para toda la isla, ni «normal» o «bajo»
  (haría falta una serie larga). Tampoco se mezcla con los piezómetros de la península. El cambio
  solo se calcula si hay dato del primer y del último año.
- **Solo Tenerife:** los otros planes no dan para contarlo sin engañar. En Gran Canaria, de diez
  puntos solo uno tiene los cinco años, dos no tienen ninguno, y hay saltos sin explicar (de 75,2 a
  46 m en Bco. María; de 195,6 a 175 y a 200,8 en Lomo Blanco). Fuerteventura solo tiene medidas de
  2021-22; La Gomera, de 2020-21; La Palma, de los dos primeros años, y Lanzarote y El Hierro, ninguna.
- **Por qué no se alarga la serie:** la ficha de 2021 solo da 2017 y 2021 y redondea al metro, y las
  memorias de 2018 a 2020 traen un solo punto por isla con otras cifras (1.820 m en Montaña Majúa en
  2019, frente a 1.816,2 en la de 2023). El nivel de referencia de 2009 tampoco se usa: el de Montaña
  Majúa cambió de 1.818 a 1.816 entre ediciones.
- **La Cañada:** la ficha de 2021 decía 295 m en 2021, y la de 2023, 299,5 en 2020-21. La página lo
  avisa (`NOTES` en `src/lib/aquiferLevels.ts`). En los otros tres puntos las dos ediciones cuadran.
- **Regla de publicación:** deben estar los cuatro puntos esperados (`LEVEL_POINTS`), con el agua por
  debajo del terreno, sin saltos de más de 10 m entre medidas y sin que una cifra ya publicada
  desaparezca o cambie más de 1 m. Si falla, no se escribe nada del fichero. Al cambiar de informe
  hay que repasar los textos.
- **Otras fuentes miradas (25/12/2026):** la base de puntos de agua del IGME no tiene ninguno en
  Canarias en su servicio web, y en datos.canarias.es y datos.tenerife.es solo está el mapa de
  isopiezas de Tenerife, que es una foto fija.

### Indicadores del INE

La API del INE no envía cabeceras CORS, así que el navegador no puede leerla.
`npm run indicadores` descarga las series de `src/constants/ineIndicators.ts` en
`public/data/indicadores.json`, y `.github/workflows/indicadores.yml` lo ejecuta
tres veces cada día laborable. El mismo script guarda en
`public/data/paro-provincias.json` la tasa de paro de cada provincia. Para añadir un indicador basta con declararlo en
ese archivo y volver a ejecutar el script.

Además de la economía, el empleo, la población y la vivienda, trae (OD-56):

- **Defunciones por semana** (`EDES52`, en «Demografía»): la Estimación de defunciones
  semanales (EDeS), que tiene página propia en `/defunciones`. Sus periodos son semanas ISO (`2026-W44`), que la web rotula con su
  lunes. La EDeS rellena con 0 las semanas que aún no ha estimado: el script las quita.
- **Hipotecas sobre viviendas** (`HPT34618`): las inscritas cada mes, en el tema «Hipotecas»
  junto al Euríbor y el tipo medio del Banco de España.
- **Turismo**: turistas internacionales de Frontur (`FREG337`) y, de la Encuesta de
  Ocupación Hotelera, la ocupación por plazas (`EOT57`) y las pernoctaciones de residentes
  en el extranjero (`EOT41`) y en España (`EOT33`).

La población de cada municipio va aparte, con su propio buscador: ver «Población por municipio».

### Paro registrado

El paro registrado de cada mes en cada provincia, con su cambio frente al mes anterior y al mismo
mes del año anterior (OD-49). En la capa del paro del mapa es lo que se ve primero; la tasa de la EPA
sigue a un clic. `/paro` lo da para España y `/paro/:slug` para cada provincia
(`src/pages/ParoPage.tsx`, `src/pages/ParoProvinciaPage.tsx`, con sus piezas en
`src/components/paro/`). Las tres páginas de cada provincia, la de sus embalses (si tiene), la de
la gasolina y la del paro, se enlazan entre sí (`src/components/ProvinceLinks.tsx`).

- **Qué es:** las personas apuntadas sin trabajo en las oficinas de empleo el último día del mes,
  según el Servicio Público de Empleo Estatal (SEPE). No es la tasa de paro de la EPA: la EPA es una
  encuesta trimestral del INE, cuenta también a quien busca trabajo sin apuntarse y da un porcentaje
  de la población activa. La capa y la tabla lo explican.
- **Fuente:** el conjunto [Paro registrado por municipio](https://datos.gob.es/es/catalogo/ea0041513-paro-registrado-por-municipio)
  del SEPE: un CSV por año (`Paro_por_municipios_AAAA_csv.csv`, en Latin-1 y separado por `;`) con
  todos los meses publicados. Se reutiliza con las condiciones generales de la Ley 37/2007 (aviso
  legal del SEPE): se cita al SEPE y el mes de los datos.
- **Cómo se calcula:** la suma de los municipios de cada provincia. El SEPE oculta el dato de los
  municipios con menos de cinco parados («<5»), y cuentan como 2. Con ese valor, en noviembre de 2026
  ninguna provincia se alejaba más de un 0,7 % del total por provincias que publica el propio SEPE
  (contarlos como 0 se quedaba hasta un 5 % corto en Teruel o Soria). España es la suma de las 52
  provincias, con Ceuta y Melilla, como el total nacional del SEPE. Por eso las cifras se muestran
  redondeadas («2,42 millones», «40.500», «3010»).
- **Ficheros:** `npm run paro-registrado` (`scripts/actualizar-paro-registrado.mjs`, con la lógica
  pura y sus tests en `scripts/paro-registrado.mjs` y `scripts/paro-registrado.test.mjs`) lee los
  CSV de los dos últimos años, junta sus meses con los que ya tenía y escribe
  `public/data/paro-registrado.json`: los 25 últimos meses de España y de cada provincia. Para
  empezar más atrás, `npm run paro-registrado -- --desde 2024`.
- **Regla de publicación:** al menos 13 meses con las 52 provincias, un total de España entre 1 y
  6 millones, un cambio de menos del 15 % frente al mes anterior y ningún mes más antiguo que el ya
  publicado. Si falla la descarga o una comprobación, avisa y conserva el fichero anterior.
- **Acción:** `.github/workflows/paro-registrado.yml` lo ejecuta cada día laborable a las 8:41 UTC y
  solo sube algo si cambia. Antes de subir pasa lint, tests y build. `sede.sepe.gob.es` a veces no
  acepta la conexión (timeout), desde GitHub y desde España: el script reintenta tres veces y, si no,
  conserva el fichero y lo vuelve a probar al día siguiente.

### Afiliados a la Seguridad Social

Los afiliados de cada mes en cada provincia y en España (OD-55), junto al paro: en `/paro` y
`/paro/:slug` son la tercera cifra grande y tienen su gráfica mes a mes; en la tabla de `/paro` y en
la de la capa del paro, dos columnas (afiliados del último mes y su cambio en un año); en la
leyenda de la capa, una línea con los de España o los de la provincia elegida; y en la capa, un
tercer botón, «Afiliados» (junto a «Paro» y «Tasa», con el nombre entero en su `title`), que colorea cada provincia por cuánto han crecido en un año (cinco tonos,
cortes en +1,5, +2,5, +3,5 y +4,5 %, porque crecen casi en todas: entre el 0,5 y el 6 % en 2026,
con Ceuta muy por encima).

- **Qué es:** la media de los afiliados en alta laboral de cada día del mes, de todos los regímenes
  (general, autónomos, mar, carbón) y de los dos sexos. Cuenta altas, no personas: quien tiene dos
  empleos cuenta dos veces. Cada alta va a la provincia donde se cotiza. Las páginas lo explican
  junto al paro registrado y la EPA.
- **Fuente:** la tabla [«03m. Por sexo, provincia y regimen»](https://w6.seg-social.es/PXWeb/pxweb/es/Afiliados%20en%20alta%20laboral/Afiliados%20en%20alta%20laboral__Afiliados%20Medios/03m.%20Por%20sexo,%20provincia%20y%20regimen.px/)
  de los afiliados medios del PX-Web de la Seguridad Social. Su API está desactivada, pero el
  fichero PC-Axis entero se descarga en `w6.seg-social.es/PXWeb/Resources/PX/Databases/…/03m….px`
  (2,4 MB, Latin-1, todos los meses desde enero de 2012). Los enlaces de datos.gob.es daban 404.
  El [aviso legal](https://www.seg-social.es/wps/portal/wss/internet/AvisoLegal) permite reutilizar
  la información para usos comerciales y no comerciales si se cita la fuente, se da la fecha de la
  última actualización y no se desnaturaliza: las páginas citan la tabla, el mes de los datos y el
  día en que la Seguridad Social cambió el fichero (`Last-Modified`).
- **Cómo se calcula:** se lee la celda de «todos los regímenes» y «total sexo» de cada mes y
  provincia, redondeada a la unidad. Las provincias se reconocen por su número, que es su código
  del INE («11. Cádiz»). España es el «Total Nacional» de la tabla, que coincide con la suma de las
  52 provincias.
- **Ficheros:** `npm run afiliados` (`scripts/actualizar-afiliados.mjs`, con la lógica pura y sus
  tests en `scripts/afiliados.mjs` y `scripts/afiliados.test.mjs`) escribe
  `public/data/afiliados.json`, con la misma forma que el del paro registrado: los 25 últimos meses
  de España y de cada provincia. Si las cifras no cambian, no toca el fichero.
- **Regla de publicación:** al menos 13 meses con las 52 provincias, un total de España entre 15 y
  30 millones, un cambio de menos del 5 % frente al mes anterior, unas provincias que sumen el total
  (±0,1 %) y ningún mes más antiguo que el ya publicado. Si falla la descarga o una comprobación,
  avisa y conserva el fichero anterior.
- **Acción:** `.github/workflows/afiliados.yml` lo ejecuta cada día laborable a las 8:53 UTC y solo
  sube algo si cambia. Antes de subir pasa lint, tests y build. Desde GitHub responde en un par de
  segundos (sonda del 17/12/2026). Desde España el servidor tarda a veces más de 10 s en aceptar la
  conexión: por eso el script descarga con `node:https` y no con `fetch`, que corta a los 10 s.

### Euríbor e hipotecas

El tema «Hipotecas» de `/indicadores` y la página `/euribor` (OD-51) muestran, mes a mes
desde enero de 1999, dos series de los tipos de referencia oficiales del mercado
hipotecario del Banco de España:

- `D_1NBAF472`: el **Euríbor a un año**, media de cada mes.
- `D_1T9H0000`: el **tipo medio de las hipotecas** a más de tres años para comprar
  vivienda libre del conjunto de entidades (el IRPH de entidades), una TAE que calcula el
  propio Banco de España.

`npm run hipotecas` las descarga de la API del Banco de España
(`app.bde.es/bierest/resources/srdatosapp/listaSeries?series=…&rango=MAX`, que sí envía
CORS) en `public/data/hipotecas.json`, con el mismo formato que `indicadores.json`, y
`.github/workflows/hipotecas.yml` lo ejecuta una vez al día. Antes de escribir,
`scripts/hipotecas.mjs` comprueba que cada serie empiece en 1999, no repita meses, no traiga
tipos absurdos y no sea más vieja que la publicada.

El Banco de España deja reutilizar sus datos citando la fuente, pero su aviso legal no
cubre los de terceros, y el Euríbor es del European Money Markets Institute (EMMI). Por
eso solo se usa la media mensual que el Banco de España publica como tipo de referencia
oficial (también sale en el BOE) y se cita al EMMI, sin los valores diarios.

### Carburantes

El precio medio de la gasolina 95 (E5) y del diésel (gasóleo A) de cada provincia, cada día (OD-53).

- **Fuente:** el servicio REST de precios de carburantes del Ministerio para la Transición
  Ecológica, el que alimenta el [Geoportal de Gasolineras](https://geoportalgasolineras.es/). Se
  mudó a [`energia.serviciosmin.gob.es/ServiciosRESTCarburantes`](https://energia.serviciosmin.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/help):
  la dirección antigua (`sedeaplicaciones.minetur.gob.es`) da 503 desde diciembre de 2026, y la
  nueva es la que da el propio Geoportal (`/geoportal/rest/properties/urlSedeAplicaciones`).
  `EstacionesTerrestres/` trae los precios en vigor de unas 11.500 gasolineras (se actualizan cada
  media hora) y `EstacionesTerrestresHist/dd-mm-aaaa`, los de un día pasado (el de hoy da 400).
  Licencia **CC BY 4.0**, según los metadatos del Geoportal en la IDEE («No se aplican condiciones
  de acceso y uso. MITERD CC BY 4.0»): las páginas citan al Ministerio, la licencia y la fecha y la
  hora de los precios (`src/components/carburantes/FuelSource.tsx`).
- **Ficheros:** `npm run carburantes` (`scripts/actualizar-carburantes.mjs`, con la lógica pura y
  sus tests en `scripts/carburantes.mjs` y `scripts/carburantes.test.mjs`) escribe
  `public/data/carburantes.json` (las medias de hoy de España y de cada provincia, con cuántas
  gasolineras cuentan y la media de hace una semana), `public/data/carburantes-gasolineras.json`
  (las cinco gasolineras más baratas de cada provincia y carburante) y
  `public/data/carburantes-historico.json` (una media por día, desde el 17 de diciembre de 2025).
  Cada ejecución rellena los días que falten de la última semana con el histórico del Ministerio;
  para ir más atrás, `npm run carburantes -- --desde 2025-12-17`.
- **Cómo se calcula:** la media simple de los precios de las gasolineras abiertas al público de la
  provincia (sin las de venta restringida). Cada gasolinera cuenta igual, venda lo que venda: es el
  precio que se ve en los postes, no el que se paga de media por litro vendido. Los precios fuera de
  0,5–4 €/l se descartan. España incluye Canarias, Ceuta y Melilla, que tienen otros impuestos; es la
  media de todas las gasolineras, con la misma fuente y la misma hora que las provincias.
- **Regla de publicación:** al menos 9.000 gasolineras con precio de cada carburante, las 52
  provincias, una media de España entre 0,80 y 3 €/l y un cambio de menos del 15 % frente al día
  anterior. Si falla la descarga o una comprobación, avisa y conserva los precios anteriores; el
  histórico se rellena igual, porque es otro servicio del Ministerio. Un día pasado que no pasa las
  comprobaciones no se guarda en el histórico.
- **Actualización diaria, desde Woody:** la API del Ministerio no responde desde GitHub Actions
  (parece que bloquea las IP de fuera de España), así que la ejecuta una tarea programada de
  Windows en Woody, el PC de Manuel. `.github/workflows/carburantes.yml` se queda solo para
  lanzarla a mano (`workflow_dispatch`), por si un día vuelve a responder.
  - **Qué hace:** la tarea «OpenData carburantes» lanza `scripts/woody/carburantes-oculto.vbs`
    (sin ventanas), que ejecuta `scripts/woody/actualizar-carburantes.ps1`: pone su clon igual que
    `origin/main`, sale si ya están los precios de hoy, hace `npm ci` solo si ha cambiado
    `package-lock.json`, ejecuta `npm run carburantes` rellenando todos los días que falten del
    histórico, y hace commit solo de los tres JSON (`data(carburantes): precios del …`) y push a
    `main`. El hook `pre-push` pasa lint, tests y build (menos de un minuto). Si el push choca con
    otro, hace `git pull --rebase` y lo reintenta, hasta 3 veces. Nunca `--force` ni `--no-verify`.
  - **Cuándo:** cada día a las 8:17 y a las 13:17 (hora de Woody); la segunda no hace nada si la
    primera ya publicó. Si el PC estaba apagado, corre en cuanto se enciende. Solo con la sesión de
    Manuel iniciada: usa sus credenciales de git y su `NODE_AUTH_TOKEN`.
  - **Dónde:** un clon propio en `%USERPROFILE%\.opendata-carburantes\opendata`, solo para la
    tarea (no se trabaja en él: cada ejecución descarta sus cambios locales). No es un worktree ni
    está en `Documents\projects`, así que la limpieza automática de worktrees no lo toca. El
    script se niega a correr en un repositorio sin `opendata.carburantes=clon` en su configuración.
  - **Log:** `%USERPROFILE%\.opendata-carburantes\carburantes.log`; al pasar de 1 MB pasa a
    `carburantes.log.1`. El «Último resultado» de la tarea en el Programador de tareas es 0 si ha
    ido bien y 1 si ha fallado.
  - **Si falla:** sale un aviso de Windows con el motivo (también si quedan huecos en el
    histórico de la última semana; los más antiguos solo van al log, porque son días que el
    Ministerio no tiene, como el 21/12/2026, que no dio precios), y la web sigue mostrando la fecha y la hora de los precios publicados. Fallar
    incluye que el Ministerio no dé los precios de hoy o que no pasen las comprobaciones: entonces
    solo se sube lo rellenado del histórico (`data(carburantes): histórico hasta el …`), y la
    ejecución de las 13:17 o la del día siguiente lo vuelve a intentar.
  - **Instalar o reinstalar:** `powershell -ExecutionPolicy Bypass -File
    scripts\woody\instalar-tarea-carburantes.ps1`, sin permisos de administrador. Clona el repo si
    falta, lo marca y registra la tarea (sustituye la anterior). Probarla ya:
    `Start-ScheduledTask 'OpenData carburantes'`.
  - **Pararla:** `Disable-ScheduledTask 'OpenData carburantes'` (y `Enable-ScheduledTask` para
    volver); quitarla, el instalador con `-Desinstalar` (el clon y el log se quedan).

### Muertos en carretera

La página `/trafico` (OD-61, `src/pages/TraficoPage.tsx`) cuenta cuántas personas mueren en las
carreteras de España: en lo que va de año frente al anterior, mes a mes, cada año desde 1993 y por
provincia.

- **Fuente:** la Dirección General de Tráfico (DGT), [DGT en cifras](https://www.dgt.es/menusecundario/dgt-en-cifras/):
  - el **informe diario** a 24 horas en vías interurbanas, provisional, que se rehace cada mañana
    hasta el día anterior: `accidentes-trafico-24h-CC.pdf` (fallecidos, siniestros mortales y
    heridos hospitalizados de cada mes de este año y del anterior) y `accidentes-trafico-24h-PROV.pdf`
    (lo mismo por provincia, en lo que va de año);
  - las **series históricas del anuario** de accidentes (`Series-Historicas-Anuario-Accidentes-AAAA.xlsx`,
    definitivo, sale durante el año siguiente): los fallecidos a 24 horas en vías interurbanas de
    cada mes desde 1993 (hoja `Fallec_24h_I`) y, por provincia y año, los fallecidos a 30 días y los
    accidentes con víctimas en todas las vías (`MU_I-U_Provincias` y `Acc_Vict_I-U_Provincias`).
- **Condiciones:** el aviso legal de dgt.es solo habla del portal, pero la DGT publica estos mismos
  ficheros en [datos.gob.es](https://datos.gob.es/es/catalogo?publisher_display_name=Direcci%C3%B3n+General+de+Tr%C3%A1fico)
  (los microdatos, las series del anuario y los informes a 24 horas) con su licencia, que son las
  condiciones generales de reutilización del Real Decreto 1495/2011: uso comercial y no comercial,
  citando la fuente y la fecha de los datos, sin cambiar su sentido ni sugerir que la DGT respalda la
  web. La página las explica en «Condiciones de uso» y las cumple al pie.
- **Cómo se calcula:** los meses salen del anuario; los años que aún no tiene (el actual y, hasta
  que sale el anuario, el anterior), del informe diario, y se marcan como provisionales. El gráfico de
  cada año solo pinta años completos. Las cifras a 24 horas en vías interurbanas y las de 30 días en
  todas las vías no se mezclan: la tabla las pone en columnas aparte y «Cómo se cuenta» lo explica.
- **Ficheros:** `npm run trafico` (`scripts/actualizar-trafico.mjs`, con la lógica pura y sus tests en
  `scripts/trafico.mjs` y `scripts/trafico.test.mjs`) escribe `public/data/trafico.json`. Lee los PDF
  con `scripts/pdf.mjs` y el XLSX con fflate.
- **Regla de publicación:** los acumulados de cada mes deben ser la suma de los meses (así se sabe que
  las columnas del PDF son las que creemos); las 52 provincias deben sumar el total de España, también
  en el anuario; los meses del año deben sumar los fallecidos del año; los dos PDF deben ser del mismo
  día y no anterior al publicado; ningún mes puede pasar de 600 muertos. Si algo falla, no se publica
  y se conserva el fichero anterior. Si el anuario y el informe diario no dan lo mismo para el año
  anterior, el log de la acción lo avisa.
- **Si los dos PDF no son del mismo día** (OD-89): la CDN de la DGT (Akamai) a veces sirve una copia
  vieja de uno de los dos; en diciembre de 2026, las provincias hasta el 15 con el resumen hasta el 16.
  El script los pide otra vez al servidor, sin la copia guardada (`?v=…`). Si aún no coinciden, nunca
  mezcla cifras de días distintos: conserva lo publicado, que es de un solo día y lo dice en la página,
  avisa en el log (`::warning::`) y la acción acaba bien. Falla solo si no hay nada publicado o si lo
  publicado se queda más de 7 días por detrás del PDF más reciente (`pairReports` en `scripts/trafico.mjs`).
- **Acción:** `.github/workflows/trafico.yml` lo ejecuta cada día a las 10:23 UTC (el informe sale
  hacia las 9, hora de España) y solo sube algo si cambia. La DGT responde desde GitHub Actions
  (comprobado el 18/12/2026).

### Valor de la vivienda

La página `/vivienda` (OD-65, `src/pages/ViviendaPage.tsx`) dice cuánto vale de media el metro
cuadrado de la vivienda libre en España y en cada provincia según las tasaciones, con su cambio en un
año y su evolución trimestral desde 1995. El selector del gráfico compara España con una provincia, y
`/vivienda?provincia=cadiz` la abre ya elegida: así la enlazan las páginas de cada provincia de
embalses, carburantes y paro (`ProvinceLinks`). No hay una página por provincia, y tampoco está en el
menú: también se llega desde «Vivienda» en `/indicadores`.

- **Fuente:** la [estadística de valor tasado de la vivienda](https://www.mivau.gob.es/el-ministerio/observatorios-y-estadisticas/estadisticas/valor-tasado-vivienda)
  del Ministerio de Vivienda y Agenda Urbana. Se usa el CSV que enlaza su
  [ficha de datos.gob.es](https://datos.gob.es/es/catalogo/e05233601-valor-tasado-de-la-vivienda)
  (`cdn.mivau.gob.es/…/VDP006_01.csv`), con una dirección fija. El 22/12/2026 traía los mismos 6.589
  valores que el XLS del boletín estadístico (`35101000.xls`), sin una sola diferencia.
- **Licencia:** la ficha indica CC BY 4.0, y el [aviso legal del Ministerio](https://www.mivau.gob.es/ministerio/aviso-legal)
  dice que la información del sitio «es susceptible de reutilización; quedando autorizada su reproducción
  total o parcial, modificación, distribución y comunicación, para usos comerciales y no comerciales».
  Pide citar la fuente («Origen de los datos: Ministerio de Vivienda y Agenda Urbana») y la fecha de la
  última actualización, no desnaturalizar los datos y no sugerir que el Ministerio respalda la web. La
  página lo cumple al pie, con la fecha del fichero (su `Last-Modified`).
- **Huecos:** el CSV los escribe como `0`; en el XLS están en blanco o como «n.r» («el dato no es
  representativo o no existen observaciones»). El script los guarda como `null`, la tabla dice «sin
  dato» y la línea del gráfico se corta (`gaps` en `timeSeriesOption`). Son 89: Ceuta y Melilla hasta
  2003, Melilla en un trimestre de 2013, y Teruel, Huesca, Ourense, Cuenca, Soria, Segovia y Palencia en
  alguno de 2011 y 2012.
- **Qué mide:** el valor de tasación, no el precio de venta, por m² construido. No está ajustado por la
  inflación. El IPV del INE mide otra cosa (cuánto cambian los precios escriturados, sin euros ni
  provincias), y la página lo explica.
- **Regla de publicación** (`findProblem` en `scripts/vivienda.mjs`): deben estar las 52 provincias en
  todos los trimestres desde 1995; ningún valor fuera de 200–12.000 €/m²; ningún salto trimestral de más
  del 25 % en una provincia o del 10 % en España; siete provincias sin dato como mucho en el último
  trimestre; la media de España, entre la más barata y la más cara; un trimestre ya terminado y no
  anterior al publicado; y no más del 10 % de los valores publicados cambiados. Si falla, se conserva el
  fichero anterior. El Ministerio no ha revisado trimestres pasados: las copias del XLS de octubre de
  2022 y enero de 2026 coinciden con el fichero de hoy. Si lo hace, el log de la acción lo avisa.
- **Acción:** `.github/workflows/vivienda.yml` lo mira los días 3, 9, 15, 21 y 27 de cada mes y solo sube
  algo si cambia un valor, no por una fecha nueva del fichero. Antes de subir pasa lint, tests y build.
  En diciembre de 2026 el último trimestre es el segundo: el Ministerio aplazó el tercero «por motivos
  técnicos», sin nueva fecha.

### Defunciones por semana

La página `/defunciones` (OD-54, `src/pages/DefuncionesPage.tsx`) dice cuántas personas mueren cada
semana en España y en cada comunidad, y si son más o menos que en las mismas fechas de otros años. Un
selector cambia entre España y las 19 comunidades y ciudades; `/defunciones?comunidad=galicia` la abre
ya elegida. No está en el menú: se llega desde «Demografía» en `/indicadores`.

- **Fuente:** la [Estimación del número de defunciones semanales](https://www.ine.es/dyngs/INEbase/es/operacion.htm?c=Estadistica_C&cid=1254736177074&menu=ultiDatos&idp=1254735573002)
  (EDeS) del INE, operación 406 de su API, tabla 35177. Se piden de una en una las 21 series que hacen
  falta (España, 19 comunidades y los no residentes; `src/constants/deaths.ts`): la tabla entera son
  varios MB y el INE corta la descarga. [Metodología](https://www.ine.es/metodologia/t15/metodologia_EDeS.pdf).
- **Condiciones:** el [aviso legal del INE](https://www.ine.es/dyngs/AYU/es/index.htm?cid=125) permite
  reutilizar sus datos, también con fines comerciales, si se cita la fuente («Elaboración propia con datos
  extraídos del sitio web del INE: www.ine.es»), se dice la fecha de la última actualización, no se
  desnaturaliza la información y no se sugiere que el INE respalda la web. La página lo cumple al pie.
- **MoMo no se usa.** El sistema del ISCIII, que calcula muertes esperadas y atribuibles al calor y al
  frío, no tiene licencia de datos y pide permiso por escrito. La EDeS no da nada de eso, así que la página
  **no habla de exceso de mortalidad ni de causas**, y lo dice.
- **Con qué se compara:** cada semana, con la misma semana ISO de los cinco años anteriores, sin contar
  2020 ni 2021 por la pandemia: 2026, con 2019, 2022, 2023, 2024 y 2025. Se dan la media, el mínimo y
  el máximo. Con solo cinco años, una de cada tres semanas se saldría de ese rango aunque nada
  cambiara; la página lo explica. No se corrige por el crecimiento ni por el envejecimiento de la población.
- **La semana 53** solo la tienen algunos años (2020, 2026). En los que no, se compara con la semana 1 del
  siguiente, que cae en las mismas fechas (`sameWeekIn`).
- **Provisional:** el INE marca como estimado todo el año en curso, y así lo dice la página. A las dos
  últimas semanas de cada publicación (`UNSETTLED_WEEKS`) les suelen faltar muertes: entre la de noviembre y
  la de diciembre de 2026, la última subió un 2,8 % en España, la anterior un 1,1 % y las demás menos de un
  0,3 %. Van aparte en el gráfico y en la tabla, y nunca en el titular.
- **Huecos:** la API rellena con 0 las semanas que aún no ha publicado. El script las quita; una que falte
  en medio queda como `null` y no se publica.
- **Fichero:** `npm run defunciones` (`scripts/actualizar-defunciones.mjs`, con la lógica pura y sus tests en
  `scripts/defunciones.mjs` y `scripts/defunciones.test.mjs`) escribe `public/data/defunciones.json`, de
  unos 44 KB (17 comprimido). Lleva solo los años que hacen falta para comparar las últimas 52 semanas,
  así que no crece sin fin, y no se publica si pasa de 80 KB.
- **Regla de publicación** (`findProblem`): deben estar todas las semanas y las 19 comunidades, sin huecos;
  las comunidades y los no residentes deben sumar el total (hoy cuadran exactos); España, entre 5.000 y
  25.000; ninguna de las cinco últimas semanas puede quedar por debajo del 80 % de la media de otros años en
  España, o del 50 % en una comunidad con más de 100 a la semana, porque sería una semana a medio contar; la
  última semana debe haber terminado y no ser anterior a la publicada; y lo ya publicado no puede cambiar
  más de un 5 %. Por arriba no hay límite por comunidad: en Ceuta, el INE da 86 defunciones en la semana del
  27 de julio al 2 de agosto de 2026, frente a una decena en las demás. Se muestra tal cual, con un aviso
  bajo el gráfico (`farAbove`).
- **Acción:** `.github/workflows/defunciones.yml` lo mira cada miércoles a las 9:37 UTC. El INE publica una
  vez al mes, un miércoles a las 9:00 de España (la próxima, el 20 de enero de 2027), aunque a veces corrige
  algo entre medias. Solo sube algo si la tabla ha cambiado y tras pasar lint, tests y build.

### Precio del aceite de oliva en origen

La página `/aceite` (OD-64, `src/pages/AceitePage.tsx`) dice a cuánto se paga el aceite de oliva en origen
cada semana, por categoría (virgen extra, virgen y lampante), con su cambio, la serie desde octubre de 2004 y
el último precio de cada mercado. No está en el menú: se llega desde «Economía» en `/indicadores`.

- **Fuente:** la [API agroalimentaria de la Comisión Europea](https://agridata.ec.europa.eu/extensions/DataPortal/API_Documentation.html)
  (`api.tech.ec.europa.eu/agrifood/api/oliveOil/prices`), con los precios que comunica España. **No es el boletín
  del MAPA**, que solo sale en PDF. La dirección antigua (`www.ec.europa.eu/agrifood/api`) se apagará. No tiene
  CORS: por eso se descarga por lotes.
- **Condiciones:** el pie del portal enlaza el [aviso legal de la Comisión](https://commission.europa.eu/legal-notice_es)
  (CC BY 4.0: citar la fuente e indicar los cambios), y [data.europa.eu](https://data.europa.eu/data/datasets/olive-oil-market-prices)
  da el conjunto con la licencia de reutilización de la Comisión. La página cita la fuente y dice qué hemos cambiado.
- **Qué mide:** el precio **a granel, a la salida de la almazara y sin IVA**, según el
  [Reglamento de Ejecución (UE) 2017/1185](https://www.boe.es/buscar/doc.php?id=DOUE-L-2017-81319) (artículo 10 y
  anexo I). No es el precio de la tienda: la página lo dice, no lo pasa a litros ni lo compara.
- **La media de España** es la de la fuente («Average national price»); no se calcula con los mercados. El JSON
  guarda los €/100 kg originales y la web los divide entre 100. Son euros corrientes, sin descontar la inflación.
- **Desde cuándo:** la fuente empieza en 1992, pero el lampante, en noviembre de 2003. Se muestra desde la semana del
  1 de octubre de 2004, la primera campaña (de octubre a septiembre) completa de las tres. Se quedan fuera los
  refinados y los orujos.
- **Huecos y duplicados:** desde 2004 faltan cuatro semanas (26/12/2005, 26/9/2011, 29/11/2021 y 17/1/2022), que quedan
  como `null` y cortan la línea. La semana del 1 de octubre viene dos veces, una en cada campaña, con el mismo
  precio: cuenta una, y si los precios no coinciden, no se publica.
- **Mercados:** los ocho que comunica España. No todos dan las tres categorías, y alguno se salta semanas: se guarda su
  último precio de las 13 últimas semanas, y la tabla pone la fecha si no es de la última.
- **Fichero:** `npm run aceite` (`scripts/actualizar-aceite.mjs`, con la lógica pura y sus tests en
  `scripts/aceite.mjs` y `scripts/aceite.test.mjs`) escribe `public/data/aceite.json`, de unos 40 KB (14 comprimido).
  Crece unos 2 KB al año y no se publica si pasa de 60 KB.
- **Regla de publicación** (`findProblem`): la última semana ya ha terminado, trae las tres categorías y no es anterior a la
  publicada; no aparecen más de dos huecos nuevos; ningún precio fuera de 80–2.000 €/100 kg ni saltos semanales de
  más del 30 % (el mayor ha sido del 14 %); la media cae entre los mercados de esa semana, con un 10 % de margen y
  al menos tres mercados; y de lo ya publicado no desaparece nada, ni cambia más de un 15 % ni en más del 10 % de los
  precios. Las revisiones pequeñas salen en el log. Si pasan más de tres semanas sin datos nuevos, el log avisa
  (`::warning::`).
- **Acción:** `.github/workflows/aceite.yml` lo mira cada viernes a las 9:47 UTC. España comunica los precios de una semana
  antes del miércoles siguiente a mediodía. Solo sube algo si cambia un precio y tras pasar lint, tests y build. Falta
  comprobar que la API responde desde GitHub Actions.

### Banda ancha fija

La página `/banda-ancha` (OD-66, `src/pages/BandaAnchaPage.tsx`) dice cuántas líneas de internet fijo hay
contratadas en España por tecnología (fibra, ADSL, cable y otras), mes a mes desde 2007, y qué parte es de fibra
en cada provincia en el último año. No está en el menú: se llega desde «Economía» en `/indicadores`. De la
CNMC solo se ha hecho esto: ni operadores, ni móvil, ni energía.

- **Fuente:** dos conjuntos del [catálogo de datos abiertos de la CNMC](https://catalogodatos.cnmc.es/), con API CKAN:
  [Telecomunicaciones Mensual](https://catalogodatos.cnmc.es/dataset/ds_24561_1) (España) y
  [Telecomunicaciones Geográfico](https://catalogodatos.cnmc.es/dataset/ds_24375_1) (provincias, cada año). La dirección
  del CSV cambia en cada publicación: el script la busca con `package_show` por el id del conjunto.
- **Licencia:** CC BY-SA 4.0, según los metadatos de los dos conjuntos y las
  [condiciones de reutilización](https://data.cnmc.es/recursos/licencias-y-reutilizacion). Hay que citar la fuente y la
  fecha, decir qué se ha cambiado, **compartir lo derivado con la misma licencia** y no sugerir que la CNMC lo
  respalda. Lo dicen la página y el propio JSON (`source`). El pie de las fichas de data.cnmc.es pone «CC BY 4.0» y otro
  metadato enlaza la ODbL: se cumple la BY-SA, la más exigente de las dos CC y la que da el campo de licencia. Si esa
  licencia cambia en el catálogo, el script falla.
- **Qué mide:** líneas **contratadas**, de hogares y de empresas. No es la cobertura ni los hogares con internet. En
  2025, las provincias suman 19.855.381 líneas, las mismas que el conjunto anual de España: 16.596.199
  residenciales y 3.259.182 de negocios.
- **Sin sumar dos veces:** los ficheros «no contienen totales ni agrupaciones» (nota de la CNMC). Cada fila es un
  operador con una tecnología, y se suman todas. Si aparece una fila repetida, un total o una tecnología nueva, el
  script falla. «Otras» junta «Otros accesos» y «WIFI-WIMAX-LMDS»; casi todo es internet fijo por la red móvil.
- **Líneas por cada 100 habitantes:** es la «tasa de penetración» de la CNMC, que divide entre la población del INE a 1 de
  enero. Viene por operador y redondeada a una décima, y sumarla se desvía hasta tres décimas. Por eso se deduce la
  población que cuadra con todas las tasas de una provincia (`impliedPopulation`) y se divide entre ella. Comprobado
  el 25/12/2026 con las 52 provincias y la población del INE: mismo número redondeado en todas. Si no hay una
  población que cuadre, el script falla.
- **Lo mensual y lo anual no se mezclan:** cada mes informan menos operadores y los datos son provisionales. El total anual
  va de un 0,4 % por debajo a un 2,9 % por encima del de diciembre. La página da a cada uno su fecha.
- **Saltos y huecos:** el total mensual salta en enero de 2014 (−1,8 %), 2023 (+1,6 %), 2024 (+3,3 %) y 2025 (+1,4 %), porque
  cambia lo que recoge el fichero. Por provincia los saltos son mucho mayores (Murcia, +41 % en 2024; Soria, −16 % en
  2021): por eso solo se da el último año. La serie mensual no trae fibra hasta 2010 ni «Otras» hasta 2014, y el
  ADSL desaparece en julio de 2025. Son `null`, nunca cero.
- **Fichero:** `npm run banda-ancha` (`scripts/actualizar-banda-ancha.mjs`, con la lógica pura y sus tests en
  `scripts/banda-ancha.mjs` y `scripts/banda-ancha.test.mjs`) escribe `public/data/banda-ancha.json`, de 14 KB (6
  comprimido). No se publica si pasa de 30 KB.
- **Regla de publicación** (`findProblem`): todos los meses desde enero de 2007, el último ya terminado y no anterior al
  publicado; ningún cambio del total de más del 5 % de un mes a otro, ni una tecnología con más de 50.000 líneas que
  desaparezca; la fibra, al menos el 80 % en España y el 60 % en cada provincia; las 52 provincias, y su suma a
  menos de un 5 % de la de España en diciembre de ese año; y de lo ya publicado no desaparece nada ni cambia un
  total más de un 5 %. Los meses corregidos salen en el log. Si pasan más de cuatro meses sin datos nuevos, el log
  avisa (`::warning::`).
- **Acción:** `.github/workflows/banda-ancha.yml` lo mira el 28 de cada mes a las 10:11 UTC. Solo sube algo si cambia un dato
  y tras pasar lint, tests y build. Falta comprobar que la CNMC responde desde GitHub Actions.

### Superficie quemada por incendios

La página `/incendios` (OD-58, `src/pages/IncendiosPage.tsx`) dice cuántas hectáreas han ardido en España en lo que va
de año, frente a la media en las mismas fechas, en qué semanas y en cada año desde 2006. No está en el menú: se llega
desde el final de `/indicadores` y de `/embalses`. No tiene perímetros, comunidades, grandes incendios ni emisiones.

- **Fuente:** [EFFIS](https://forest-fire.emergency.copernicus.eu/apps/effis.statistics/), el sistema europeo de información
  de incendios (Copernicus, Comisión Europea). Se usa la API de su portal de estadísticas
  (`api2.effis.emergency.copernicus.eu/statistics/v2/effis`), que es pública y abre CORS, pero **no está documentada**:
  `weekly?country=ESP&year=2026` (las semanas de un año) y `estimatesbycountry?country=ESP` (el total de cada año).
- **Licencia:** [CC BY 4.0](https://forest-fire.emergency.copernicus.eu/about-effis/data-license) para el contenido de la UE en
  su web, salvo que se indique otra cosa; en las estadísticas no se indica. Hay que citar la fuente y decir qué se ha
  cambiado: lo hace la página.
- **Qué mide:** una **estimación por satélite** de los incendios de unas 30 hectáreas o más (lo dice el portal). No
  distingue un incendio forestal de una quema controlada
  ([método](https://forest-fire.emergency.copernicus.eu/about-effis/technical-background/rapid-damage-assessment)). Por eso no
  damos el «número de incendios» que trae la API. Desde 2018 usa también Sentinel-2, más nítido: los años anteriores no
  son del todo comparables. Incluye Canarias: el incendio de Tenerife de agosto de 2023 está en su semana.
- **No es la estadística oficial.** La del MITECO se hace con los datos de las comunidades y cuenta también los incendios
  pequeños. Sus [avances](https://www.miteco.gob.es/es/biodiversidad/temas/incendios-forestales/estadisticas-avances.html) son
  PDF de imágenes. La página la enlaza y no mezcla sus cifras.
- **La media** es la de todos los años desde 2006 hasta el anterior, sin el año en curso, en las mismas semanas. La
  calculamos nosotros y coincide con la que da la API (comprobado el 25/12/2026: 94.827 ha). El script lo comprueba
  cada vez y, si no coincide, vuelve a pedir todos los años y avisa en el log.
- **Las semanas** son de siete días desde el 1 de enero, siempre 52, no de lunes a domingo. `mddate` es el último día (los
  incendios de Galicia del 15 de octubre de 2017 caen en la que acaba el 21) y viene con el año actual aunque se pida
  otro. El 31 de diciembre no está en ninguna y solo cuenta en el total anual: 2.735 ha en 2021. En un año bisiesto,
  las fechas se corren un día.
- **Semanas sin publicar:** vienen como `null` y no se guardan: no son ceros. Tampoco se guarda la que está en marcha. Un 0 es que
  el satélite no vio nada de ese tamaño. Un hueco entre dos semanas con dato detiene la publicación.
- **En enero** se queda el año anterior hasta que acaba la primera semana del nuevo. Hasta mediados de marzo, mientras la media
  no llega a 5.000 ha, la página no compara: dice que es pronto y da el total del año anterior.
- **Fichero:** `npm run incendios` (`scripts/actualizar-incendios.mjs`, con la lógica pura y sus tests en `scripts/incendios.mjs`
  y `scripts/incendios.test.mjs`) escribe `public/data/incendios.json`, de 5 KB. No se publica si pasa de 20 KB. Son dos
  peticiones por semana: un año cerrado solo se vuelve a pedir si falta o si su total ha cambiado.
- **Regla de publicación** (`findProblem`): todos los años desde 2006 con sus 52 semanas, que cuadren con su total; nada anterior a
  lo publicado; lo quemado este año no baja más de un 20 %, ni el total de otro año cambia más de eso. Un año muy malo
  pasa: solo se para por encima de tres millones de hectáreas, que sería un cambio de unidad (el peor, 2025, tiene
  393.079). Si pasan más de tres semanas sin datos nuevos, el log avisa (`::warning::`).
- **Acción:** `.github/workflows/incendios.yml` lo mira cada sábado a las 9:37 UTC. Solo sube algo si cambia un dato y tras pasar
  lint, tests y build. Falta comprobar que la API responde desde GitHub Actions.

### Población por municipio

La página `/padron` (OD-80, `src/pages/PadronPage.tsx`) tiene un buscador con todos los municipios de
España. `/padron?m=28065` enseña uno: su población del último año, su cambio en un año y desde 1996, su
puesto en la provincia, cuántos son hombres y mujeres, el gráfico y la cifra de cada año. `/padron/madrid`
(52 páginas, `src/pages/PadronProvinciaPage.tsx`) lista todos los de una provincia, con su cambio en uno y
en diez años, y suma sus hombres y mujeres: por municipio no van en la tabla, porque en un móvil no caben. No está en el menú: se llega desde «Demografía» en `/indicadores` y desde las páginas de cada
provincia (`ProvinceLinks`).

- **Fuente:** las [cifras oficiales de población de los municipios](https://www.ine.es/dyngs/INEbase/operacion.htm?c=Estadistica_C&cid=1254736177011&idp=1254734710990)
  del INE (operación DPOP), tabla [29005](https://www.ine.es/jaxiT3/Tabla.htm?t=29005) de la API Tempus.
  Con `tv=18:451` trae solo los totales, y con `tip=M`, el código de cada municipio: 29 MB en una
  petición que tarda de uno a varios minutos. Con `tv=18:452` y `tv=18:453` trae los hombres y las mujeres,
  y con `nult=1`, solo el último año: 4 MB cada una. Licencia y cita, como en los demás datos del INE.
- **Años:** de 1996 (a 1 de mayo) a hoy (a 1 de enero). **1997 no existe**: no hubo revisión. No está en
  los ficheros, y el gráfico pasa por encima sin inventar una cifra.
- **Hombres y mujeres:** solo del último año. No se restan ni se corrigen: son las dos cifras del INE. En
  2026 suman la población en los 8.132 municipios. Si en alguno faltan, o no suman, el script avisa y la
  página lo dice, sin poner un cero; si pasa en más del 1 %, no se publica nada. Los municipios que ya no
  existen no los tienen.
- **Altas y bajas:** los municipios nuevos empiezan más tarde, y los cuatro que se han fusionado (Cesuras,
  Oza dos Ríos, Cerdedo y Cotobade) acaban antes: lo que falta es `null`, nunca un cero. El buscador los
  encuentra y la página dice en cuál cuentan ahora (`MERGED_INTO` en `src/lib/padron.ts`; un test avisa si
  desaparece otro). Dos códigos sin ningún dato (Gátova, 12066, y Palmerola, 17122) se quedan fuera. Gátova
  sigue con el código 46902, de Valencia.
- **Nombres:** el INE pone el artículo detrás («Coruña, A»); el script lo pone delante (`naturalName`),
  también en los bilingües («La Vila Joiosa/Villajoyosa»). El buscador no mira acentos ni artículos,
  busca por cualquiera de los nombres y conoce unos pocos que el INE no usa («Gerona», «Ibiza»;
  `OTHER_NAMES`).
- **Ficheros** (en bruto / gzip): `padron.json`, el resumen que dibuja `/padron` (15 / 7 KB);
  `padron/municipios.json`, el índice del buscador (284 / 93 KB), que solo se descarga al ir a buscar; y
  `padron/28.json`, una provincia año a año, con los hombres y mujeres del último (27 / 12 KB de media; la
  mayor, Barcelona, 61 / 27 KB). Los hombres y mujeres suman 82 / 40 KB entre las 52, y 1,7 KB como mucho en una.
- **HTML:** `/padron` pesa 39 KB, y las provincias, de 35 a 157 KB (Burgos, con 371 municipios; 16 KB con
  gzip). Las 53 páginas suman 4,6 MB y dos décimas de segundo de prerender. Una página por municipio no cabe
  bien: serían unas 8.100 más en cada despliegue.
- **Regla de publicación** (`findProblem` en `scripts/padron.mjs`): entre 8.050 y 8.250 municipios con dato
  cada año, de las 52 provincias; ningún cero, decimal ni hueco en mitad de una serie; como mucho 25
  municipios que aparecen o desaparecen en un año; ningún salto anual de más del 4 % en España, del 20 % en
  una provincia o, en el último año, del 40 % en un municipio de más de 10.000 habitantes; todos los
  municipios ya publicados; y no más del 1 % de los valores publicados cambiados. Si falla, no se escribe nada.
- **Comprobado** el 25/12/2026 con la tabla 2852 del INE (población por provincias, que acaba en 2021): de
  1.300 sumas por provincia y año coinciden 1.299. La de Almería en 1996 se queda 76 personas por debajo.
- **Acción:** `.github/workflows/padron.yml` lo mira cada cuatro días en diciembre y enero. El script
  compara antes la fecha de la tabla y, si es la publicada, no descarga nada. Antes de subir pasa lint,
  tests y build. `npm run padron -- --forzar` la descarga aunque no haya cambiado.

### Delitos conocidos por provincia

La página `/criminalidad` (OD-62, `src/pages/CriminalidadPage.tsx`) dice cuántos delitos conocen los cuerpos policiales por
cada 1.000 habitantes en España y en cada provincia, y cuánto cambian en un año. No está en el menú: se llega desde el
final de `/indicadores`.

- **Fuente:** los [balances trimestrales](https://estadisticasdecriminalidad.ses.mir.es/publico/portalestadistico/balances.html) del
  Portal Estadístico de Criminalidad (Ministerio del Interior). Cada balance tiene una tabla de provincias, que se descarga en
  CSV sin claves. La cabecera dice que va en ISO-8859-15, pero va en UTF-8. El portal no tiene `robots.txt`.
- **Licencia:** el [aviso legal](https://estadisticasdecriminalidad.ses.mir.es/publico/portalestadistico/avisoLegal.html) del
  portal permite reutilizar los datos «para fines comerciales y no comerciales». Pide citar la fuente («Origen de los datos:
  Portal Estadístico de Criminalidad») y la fecha de actualización, no desnaturalizar los datos y no dar a entender que
  respaldan la página. La página lo cumple. No se usa `www.interior.gob.es`, que rechaza las descargas automáticas.
- **Son acumulados.** Cada balance suma desde el 1 de enero, no solo el trimestre. Siempre se comparan los mismos meses de dos
  años, y el gráfico también usa esos meses de cada año.
- **La tasa** son los delitos entre la población a 1 de enero de ese mismo año, por 1.000. La población es la de la Estadística
  Continua de Población del INE (tabla 56945, API `DATOS_TABLA` con filtros `tv`: entera no la da). No es anual. Interior sí la
  convierte en anual en sus notas; con sus datos de todo 2025 y esta población salen sus mismas tasas (40,4 y 10,0).
  No es la del padrón municipal de `/padron`, que da cifras algo distintas.
- **El cambio en un año** es el de la tasa, no el del número de delitos, que es el que da Interior. Si hay menos de 100 casos en
  alguno de los dos años (`MIN_CASES`), no se da el porcentaje. Con 100 casos, el azar solo ya suele mover la cifra cerca de un 10 %.
- **Categorías** (`src/constants/crime.ts`): cambian en 2017 y en el 4.º trimestre de 2022, cuando se separa la cibercriminalidad de
  los demás tipos. Por eso la serie desde 2016 es solo del total. Si vuelven a cambiar, el script falla.
- **Cuadre:** las 52 provincias y «En el extranjero» suman exactamente el total de España, en el total y en cada tipo.
- **Cómo se cuenta** (decidido por Manuel el 25/12/2026): las provincias, siempre en orden alfabético y en una tabla que no se puede
  ordenar. Sin mapa, sin clasificaciones, sin colores de bueno o malo y sin causas que la fuente no dé. Que haya más denuncias de
  delitos sexuales, y que los de drogas midan la actividad policial, lo dice el propio balance, y la página lo cita.
- **Fichero:** `npm run criminalidad` (`scripts/actualizar-criminalidad.mjs`, con la lógica pura y sus tests en
  `scripts/criminalidad.mjs` y `scripts/criminalidad.test.mjs`) escribe `public/data/criminalidad.json`, de 20 KB. No se publica si
  pasa de 45 KB. De cada año se toma la cifra ya corregida, la de la tabla del año siguiente. Sin un balance nuevo son dos
  peticiones; con uno, unas veinte, con pausas. `-- --rehacer` lo vuelve a pedir todo.
- **Regla de publicación** (`findProblem`): todas las provincias, años y tipos; que las partes sumen; tasas y saltos verosímiles; nada
  anterior a lo publicado, ni correcciones de más del 5 %. Un hueco o un texto donde va un número es un error, nunca un cero. Si
  aún no está la población del año, no se publica.
- **Acción:** `.github/workflows/criminalidad.yml` lo mira los días 4 y 18 de cada mes a las 10:53 UTC. Solo sube algo si cambia un dato y
  tras pasar lint, tests y build. Falta comprobar que el portal responde desde GitHub Actions.

### Anuncios del CIPAJ

La ficha `/datasets/l01502973-anuncios-para-jovenes-del-cipaj` es la única del
catálogo con página propia (OD-77), porque es la que llega desde Google
(«cipaj anuncios», «cipaj empleo», «cipaj clases particulares»). Muestra arriba
los anuncios para jóvenes del CIPAJ (hoy Info Joven) por tipo y con su fecha, y
debajo la ficha técnica de datos.gob.es, que se pide en directo.

- **Fuente:** el servicio de datos abiertos del Ayuntamiento de Zaragoza,
  [`/sede/servicio/anuncio-juventud`](https://www.zaragoza.es/sede/servicio/anuncio-juventud.json)
  y sus tipos (`/tipo.json`). `npm run cipaj` (`scripts/actualizar-cipaj.mjs`, con
  la lógica en `scripts/cipaj.mjs`) escribe `public/data/cipaj.json`. Lo ejecuta
  cada mañana la acción `cipaj.yml`, que solo sube un commit si cambian los
  anuncios o si la última comprobación tiene ya una semana (la página dice su
  fecha).
- **Estado el 17/12/2026:** el servicio responde, pero con 0 anuncios; los tipos
  sí (15: empleo, clases particulares, alojamiento, prácticas, compraventa,
  voluntariado… en oferta y demanda). El RSS que enlaza la ficha da 404, y las
  antiguas páginas de anuncios del CIPAJ llevan a la portada de Info Joven, donde
  el bloque de anuncios está comentado. La página lo dice, con la fecha, y enlaza
  las páginas oficiales de Info Joven. Si vuelven los anuncios, salen solos.
- **Privacidad:** solo se piden al servicio el id, el título, el texto, la fecha y
  el tipo (`fl=`), no el contacto, el teléfono ni el correo; y del texto se quitan
  teléfonos, correos y enlaces. Quien quiera responder va a Info Joven.
- **Indexable:** la página se prerenderiza en `anuncios-cipaj.html`, y
  `public/_redirects` sirve esa página en la dirección de la ficha antes de la
  regla de `/datasets/:id` (en Cloudflare manda la primera regla, aunque exista
  el fichero). `public/_headers` le quita el `noindex` de las demás fichas con
  `! X-Robots-Tag`, después de ponerlo. Su canónica es la dirección de la ficha,
  también en `/anuncios-cipaj`. Está en el sitemap, con la fecha de la última
  comprobación, y lleva un `Dataset` en los datos estructurados.

## Páginas

| Ruta | Descripción |
| --- | --- |
| `/` | Mapa de los embalses; con `?capa=paro`, el paro registrado del último mes de cada provincia, coloreado por su cambio en un año, o la tasa de paro de la EPA; con `?capa=carburantes`, el precio de la gasolina o del diésel de cada provincia frente a la media de España (cuanto más intenso el color, más caro); con `?capa=lluvia`, la lluvia de la última semana comparada con lo normal; con `?capa=temperatura`, la temperatura media de la última semana con datos de AEMET en cada capital y en las islas, frente a lo normal de 1991-2020; con `?capa=rios`, el caudal de los ríos; con `?capa=aeropuertos`, los pasajeros del último mes completo de Eurostat y su variación interanual; y con `?capa=terremotos`, los sismos de los últimos 3, 10 o 30 días del IGN |
| `/embalses` | Agua embalsada en España y por cuencas: histórico desde 1988, años superpuestos con el récord de la semana, lluvia desde octubre frente a lo normal, los que más suben y bajan, uso, electricidad hidráulica producida y buscador. Las aguas subterráneas de cada cuenca, del último mes publicado, y el escenario de escasez de cada unidad territorial del último informe de sequía, por demarcación. Aparte, fuera de los totales, las islas y ciudades autónomas |
| `/embalses/cuenca/:slug` | Los embalses de una cuenca, con su histórico, la lluvia desde octubre, la temperatura de la semana en sus capitales y, en las que gestiona el Estado, el escenario de escasez de cada unidad territorial. Para las islas, Ceuta y Melilla (p. ej. `gran-canaria`, `islas-baleares`, `ceuta`): por qué sus embalses no están en el boletín, de dónde sale su agua, en las canarias cuánta se desala y se regenera, en Tenerife el nivel del agua subterránea en cuatro puntos, la lluvia desde octubre frente a lo normal (la estación de la isla o, si no tiene, la media de Canarias), la temperatura de la semana y quién publica sus reservas. Ceuta y Melilla, además, su escenario de escasez y el agua de sus embalses del día, del SAIH Guadalquivir. Gran Canaria, el agua de sus siete presas a fin de cada mes, del Consejo Insular de Aguas. En Tenerife, además, el caudal de sus galerías y pozos desde 1985 y un mapa con galerías, pozos y manantiales |
| `/embalses/:slug` | Ficha de un embalse: su silueta con el agua que guarda, nivel, histórico y situación |
| `/embalses/teletexto/:page?` | Los embalses en el teletexto (la 200 es la portada) |
| `/carburantes` | Precio medio de la gasolina 95 y del diésel hoy en España y en cada provincia (tabla ordenable), su evolución diaria y cómo se calcula |
| `/carburantes/:slug` | Una provincia (p. ej. `cadiz`, con el mismo slug que `/embalses/provincia/:slug`): sus precios frente a la media de España y a la semana anterior, sus cinco gasolineras más baratas de cada carburante, su evolución diaria y las demás provincias. Título: «Precio de la gasolina en Cádiz hoy (17/12): 1,419 €/l» |
| `/electricidad` | De dónde sale la electricidad de España: la última semana fuente a fuente frente a hace un año y a lo normal, el porcentaje renovable y la demanda, y las 52 últimas semanas en gráficos, con datos de Red Eléctrica |
| `/indicadores` | Series del INE (también defunciones, hipotecas y turismo) y, en «Hipotecas», el Euríbor y el tipo medio de las hipotecas del Banco de España |
| `/euribor` | El último Euríbor a un año y el último tipo medio de las hipotecas, con su cambio en un mes y en un año, la gráfica desde 1999, el de cada mes de los dos últimos años y la media de cada año. Título: «Euríbor hoy: 3,314 % en noviembre de 2026» |
| `/paro` | Paro registrado del último mes en España y en cada provincia, con su cambio en un mes y en un año, la tasa de paro de la EPA y los afiliados a la Seguridad Social (tabla ordenable); la evolución mes a mes del paro y de los afiliados, y en qué se diferencian las cifras |
| `/paro/:slug` | Una provincia (p. ej. `cadiz`, con el mismo slug que las de embalses y carburantes): su paro registrado, su tasa de la EPA frente a la media y sus afiliados, la evolución mes a mes del paro y de los afiliados, y las demás provincias. Título: «Paro en Cádiz: 98.200 personas en noviembre de 2026» |
| `/trafico` | Muertos en las carreteras de España en lo que va de año frente al anterior, mes a mes, cada año desde 1993 y por provincia (tabla ordenable), con datos de la DGT |
| `/vivienda` | Valor tasado medio del metro cuadrado de la vivienda libre en España y en cada provincia (tabla ordenable), con su cambio en un año, la evolución desde 1995 comparada con la provincia que se elija (`?provincia=cadiz`) y en qué se diferencia del precio de venta y del índice del INE |
| `/defunciones` | Defunciones de cada semana en España o en la comunidad que se elija (`?comunidad=galicia`), frente a las mismas fechas de otros cinco años: la última semana asentada, lo que va de año, el gráfico y la tabla del último año, y cómo leerlo. Con datos del INE |
| `/aceite` | Precio del aceite de oliva en origen de la última semana, por categoría (virgen extra, virgen y lampante), con su cambio en una semana y en un año, la serie desde 2004, el último año semana a semana y el último precio de cada mercado. Con datos de la Comisión Europea |
| `/banda-ancha` | Líneas de internet fijo contratadas en España por tecnología (fibra, ADSL, cable y otras): el último mes, la serie desde 2007, cada año en una tabla y, por provincia (tabla ordenable), la parte de fibra y las líneas por cada 100 habitantes del último año. Con datos de la CNMC |
| `/incendios` | Hectáreas quemadas en España en lo que va de año, frente a la media de las mismas fechas desde 2006, con el acumulado, cada semana y cada año (tablas ordenables). Es una estimación por satélite de EFFIS (Copernicus), no la estadística oficial |
| `/padron` | Buscador de los municipios de España y, con `?m=28065`, la población de uno: la del último año, su cambio, sus hombres y mujeres y la de cada año desde 1996, según el padrón del INE. Debajo, España, los municipios más grandes y más pequeños y las provincias |
| `/padron/:slug` | Los municipios de una provincia (p. ej. `cadiz`, con el mismo slug que las demás): sus habitantes y su cambio en uno y en diez años (tabla ordenable), y la población de la provincia desde 1996, con sus hombres y mujeres. Título: «Población de Cádiz por municipios en 2026» |
| `/criminalidad` | Delitos conocidos por los cuerpos policiales en España o en la provincia que se elija (`?provincia=soria`), por cada 1.000 habitantes y con su cambio en un año: por tipo de delito, los mismos meses de cada año desde 2016 y todas las provincias en orden alfabético (tabla sin ordenar, a propósito), con cómo leerlo. Con datos del Ministerio del Interior y del INE |
| `/elecciones` | Enlaces a las fuentes de los datos electorales |
| `/catalogo` | Buscador, últimos conjuntos y otros portales |
| `/mcp` | Cómo conectar un asistente de IA (Claude, ChatGPT, Claude Code, Codex, Cursor o VS Code) al [servidor MCP](#servidor-mcp), qué datos da y con qué límites |
| `/datasets` | Explorador con búsqueda por título y filtros por sector/formato |
| `/datasets/:id` | Ficha de un conjunto con sus distribuciones |
| `/datasets/l01502973-anuncios-para-jovenes-del-cipaj` | Los anuncios para jóvenes del CIPAJ de Zaragoza (o dónde buscarlos si no hay) y, debajo, la ficha del conjunto |
| `/datos-gob-es` | Análisis del catálogo: sectores, formatos y organismos |
| `/europa` | España frente a la UE, con datos de Eurostat |

## Miniaturas al compartir

Las redes sociales no ejecutan la aplicación, así que al compilar se escribe una
copia de `index.html` por página con su título y su imagen (`src/lib/linkPreviews.ts`).
Las imágenes están en `public/og` y son capturas de la propia web: `npm run build`
y luego `npm run miniaturas`, que necesita Chrome. El flujo de los embalses las
rehace con cada boletín. La de los carburantes (`carburantes.png`) lleva la gráfica de
la evolución en España y un texto sin precios, porque no se rehace cada día. La de la
electricidad (`electricidad.png`), igual: la gráfica semana a semana y un texto sin cifras.
La del paro (`paro.png`), igual, con la del paro registrado. La de los muertos en carretera
(`trafico.png`), con la gráfica de cada año desde 1993. La de la vivienda (`vivienda.png`), con la
de España desde 1995. La de las defunciones (`defunciones.png`), con el último año en España.
La del aceite (`aceite.png`), con la serie desde 2004.
La de la banda ancha (`banda-ancha.png`), con la serie desde 2007.
La de los incendios (`incendios.png`), con lo quemado en el año; hay que rehacerla al cambiar de año.
La del padrón (`padron.png`), con la población de España desde 1996; la comparten las páginas de provincia.
La de los delitos conocidos (`criminalidad.png`), con los mismos meses de cada año desde 2016.
`npm run miniaturas -- vivienda` rehace solo la que se nombra.

Antes de guardar, el script comprueba cada captura: que el mapa ocupe la imagen
con sus embalses, que la leyenda quepa y que no se vean los botones; que el
teletexto y las tarjetas tengan su contenido; y que ninguna pese tan poco como una
captura vacía. Si alguna falla, no guarda ninguna y termina con error, así que el
boletín se publica con las miniaturas de antes. Si cambia la portada, revisa los
selectores de `scripts/generar-miniaturas.mjs`.

## Buscadores

`npm run build` termina con `src/prerender.tsx`, que escribe en `dist` el HTML de
cada página con su contenido, su título y su descripción, el `sitemap.xml` y el
feed RSS de los embalses (`embalses/feed.xml`).
Así los buscadores no tienen que ejecutar la app. Al cargar, la app sustituye ese
HTML cuando ya puede pintar lo mismo (`src/main.tsx`). Los mapas van dibujados en el
HTML (ver «El mapa, dibujado desde el HTML»); los gráficos no van, y el teletexto
tampoco. Los datos estructurados están en `src/lib/seo.ts` y los títulos y
descripciones de los embalses, compartidos con las miniaturas de `linkPreviews.ts`,
en `src/lib/embalsesSeo.ts`. Están pensados para lo que se busca en Google
(Search Console, OD-72): «nivel pantano X», «X hoy», «embalse de X», «pantano de
X», «cuenca del Ebro».

- **Títulos**: «Embalse de Charco Redondo: nivel del pantano hoy, al 55 %»,
  «Cuenca del Ebro: nivel de los embalses hoy, al 48 %» y «Embalses y pantanos de
  España: nivel hoy, al 57 %». Si no caben en 60 caracteres, pierden primero «del
  pantano» y luego «nivel» u «hoy». Los «Sistema…» y Guadalhorce-Guadalteba van
  sin «Embalse de» («…: nivel de los embalses hoy»).
- **Descripciones** de 160 caracteres como mucho, con el %, la fecha del boletín,
  los hm³ y el cambio de la semana: «El pantano de Mequinenza (Mar de Aragón, en
  Huesca y Zaragoza) estaba al 42 % el 8 de diciembre de 2026: 583 de 1.373 hm³…».
  Si no cabe, se quitan por este orden el final, los otros nombres y la provincia.
- **Texto de la ficha**, en el HTML prerenderizado: migas visibles (Todos los
  embalses › cuenca), la frase con los hm³ y la fecha del boletín, «También se le
  llama pantano de X» con sus otros nombres, y la provincia.
- **Otros nombres** (`src/lib/reservoirNames.ts`): una lista corta, cada uno con su
  fuente (el inventario del MITECO, Wikipedia o Search Console). Escribe enteros
  los nombres que el boletín abrevia o invierte («Loteta (La)» → «La Loteta»,
  «Sta Uxia» → «Santa Uxía», «Embalse del Ebro»), y añade los que la gente usa
  («Mar de Aragón», «Las Cogotas», «Sant Antoni»). Los slugs no cambian: unos pocos
  alias llevan con una 301 a la ficha (`/embalses/las-cogotas`, `pedrezuela`,
  `porma` y `la-loteta`, en `public/_redirects`), y un test comprueba que
  `_redirects` y la lista dicen lo mismo y que ningún alias pisa un embalse.
- **Datos estructurados**: cada cuenca y cada embalse llevan sus migas de pan
  (Embalses de España › Embalses de la cuenca › Embalse de X, las mismas que se
  ven) y un `Dataset` con su fecha, lo que mide (`variableMeasured`), su cobertura
  espacial (coordenadas y provincia en los embalses), el Ministerio como autor y
  sus ficheros. El de España y los de las cuencas apuntan a los JSON y CSV del
  boletín y del histórico, que empieza en 1988 (`temporalCoverage`). Los de los
  embalses, a los ficheros del boletín y a la serie de ese embalse en el servicio
  del Ministerio, que es la que dibuja la ficha; no llevan `temporalCoverage`,
  porque cada serie empieza cuando la tiene el Ministerio (1988 en la mayoría),
  y tienen como `alternateName` «Nivel del pantano de X».
- **Provincias** (OD-73): `/embalses/provincia/:slug` para cada provincia con
  embalses en el boletín (47), según `src/data/provinciasEmbalses.json`
  (`src/lib/provincias.ts`). Título «Embalses de Cádiz: nivel de los pantanos hoy,
  al 73 %», el total con su %, la tabla de sus embalses con el % y los hm³ de cada
  uno, sus cuencas y las demás provincias, todo en el HTML prerenderizado. Llevan
  migas (Embalses de España › Embalses de Cádiz) y un `Dataset` con la provincia
  como `AdministrativeArea`. Un embalse entre dos provincias cuenta entero en las
  dos, porque el inventario no reparte su agua: por eso las provincias no suman
  lo mismo que las cuencas ni que España, y la página lo dice.
- **Enlaces**: cada cuenca enlaza todos sus embalses en la tabla, y cada ficha,
  su cuenca (en las migas y en el texto), su provincia, los cercanos y los
  mayores de su cuenca. `/embalses` enlaza todas las provincias («Por
  provincias», con ancla `#provincias`).

El resto de páginas sigue las mismas reglas (OD-71):

- **Títulos** de menos de 60 caracteres, que es donde Google los corta.
  `fullTitle` (`src/lib/useDocumentMeta.ts`) añade « | OpenData» solo si cabe, y
  los títulos de cuencas y embalses se acortan si no caben («Cuencas Internas del
  País Vasco: embalses hoy, al 62 %»).
- **Descripciones** de unos 150 caracteres con un dato y su fecha, si la página lo
  tiene: `/indicadores` dice la última inflación y el último paro
  (`src/lib/pagesSeo.ts`), y `/euribor`, el último Euríbor y cuánto ha cambiado en un
  mes (`src/lib/hipotecas.ts`). Las islas dicen las reservas de Baleares, el agua de
  las galerías y pozos de Tenerife o la lluvia desde octubre de su propia
  estación (`src/lib/islandSeo.ts`). Las islas sin estación no usan la media de
  Canarias. Sus títulos empiezan por «Embalses y agua de…».
- **Datos estructurados** (`src/lib/seo.ts`): un `Dataset` por cada serie que se
  puede descargar o consultar, con su fuente como `creator`. Son los pasajeros de
  los aeropuertos y los terremotos recientes (en la portada), las series del INE
  (`/indicadores` y `/defunciones`), el Euríbor y las hipotecas del Banco de España (`/euribor`), las de Eurostat (`/europa`), el precio del aceite en origen de la Comisión Europea (`/aceite`), las líneas de banda ancha de la CNMC (`/banda-ancha`), la superficie quemada de EFFIS (`/incendios`), los delitos conocidos del Ministerio del Interior (`/criminalidad`), los precios de los carburantes
  (`/carburantes` y cada provincia, con sus migas), el paro registrado y los afiliados (`/paro` y cada
  provincia, con sus migas), las reservas de Baleares y las
  galerías y pozos de Tenerife. Las páginas de una sola sección no llevan migas, y
  ninguna lleva `WebPage`, porque Google no muestra nada con ellos.
- **Canónica y `og:url`** en cada página. La página 200 del teletexto apunta a
  `/embalses/teletexto`, que es la misma.
- **Sitemap**: `lastmod` solo cuando se sabe la fecha. Es la del boletín en las
  páginas de embalses, la de los precios en las de carburantes, y en la portada, la
  más reciente entre el boletín, los aeropuertos, la instantánea de terremotos y los
  precios de los carburantes. Las demás no lo llevan, porque una
  fecha falsa hace que Google deje de fiarse de todas. Están todas las fichas de
  embalse, de cuenca y de provincia, y los alias no, porque redirigen. Como el sitemap sale del
  build, cada boletín nuevo (el flujo `embalses.yml` sube a `main` y Cloudflare
  Pages vuelve a construir) lo rehace con la fecha nueva.

Cada página nueva se añade en `src/routes.tsx` y en `src/lib/linkPreviews.ts`.

### Fichas del catálogo, sin indexar

Salvo la de los anuncios del CIPAJ (ver «Anuncios del CIPAJ»), las fichas
`/datasets/:id` no se prerenderizan (`public/_redirects` sirve
`shell.html`) y copian lo que publica datos.gob.es, así que no deben salir en los
buscadores: `public/_headers` les pone `X-Robots-Tag: noindex`, y la página
añade además `<meta name="robots" content="noindex">` al cargar. No están en el
sitemap ni se bloquean en `robots.txt`, porque Google tiene que rastrearlas para
ver el `noindex`. La lista (`/datasets`) y `/datos-gob-es` sí se indexan. Lo fija
`src/lib/noindex.test.ts`. La tarea OD-39 propone servirlas desde Workers con
contenido propio; entonces se quitará el `noindex`.

### Icono y nombre del sitio

Google muestra junto a cada resultado el icono y el nombre del sitio, y los toma
de la portada:

- **Icono** ([guía de Google](https://developers.google.com/search/docs/appearance/favicon-in-search)):
  `index.html` enlaza `favicon.ico` (16, 32 y 48 px), `favicon.svg`, los PNG de 48,
  96 y 192 px, `apple-touch-icon.png` (180 px, sobre el papel claro de Savia) y
  `site.webmanifest`, que añade el de 512 px. Todo sale de `public/favicon.svg`
  con `npm run iconos`, que necesita Chrome; si cambias el SVG, rehazlos con
  ese script. Las direcciones no deben cambiar.
- **Nombre** ([guía de Google](https://developers.google.com/search/docs/appearance/site-names)):
  el JSON-LD `WebSite` de la portada (`src/lib/seo.ts`) dice «OpenData», con la
  `url` igual a la canónica (`https://opendata.manuelcerezo.com/`). Los nombres
  alternativos van por orden de preferencia y el último es el dominio en
  minúsculas, que Google tiene en cuenta si no se fía del nombre. El título de la
  portada, `og:site_name` y la cabecera dicen lo mismo.

Tras un cambio, en Search Console hay que inspeccionar la portada y solicitar la
indexación. Google tarda de días a semanas en mostrar el icono y el nombre nuevos.

## Estadísticas

Las visitas se miden con PostHog (`src/lib/analytics.ts`), en modo sin cookies,
sin identificadores persistentes de analítica ni perfiles personales, y solo en
el dominio de producción: no cuentan localhost, las vistas previas de Cloudflare
Pages ni los navegadores automatizados (`navigator.webdriver`, como Playwright o
Puppeteer, Chrome sin interfaz y Lighthouse). Para revisar cambios, mejor en local
(ver «Probar en local» en [AGENTS.md](AGENTS.md#probar-en-local)). El token de `.env.production` es público. El país se
consulta a Cloudflare (`/cdn-cgi/trace`), sin bloquear el arranque de la medición;
solo se incorpora el código de país, no el resto del diagnóstico.

La primera página se encola al arrancar, antes de `window.load`, y `main.tsx`
informa de cada navegación completada del router, incluido el teletexto. Las
páginas vistas automáticas del SDK están desactivadas para evitar duplicados.
Las interacciones esperan al SDK si aún está cargando.

La lista de Personas no representa las visitas: con `person_profiles: "never"`
no se crean perfiles. Para contar tráfico hay que consultar visitantes y páginas
vistas en Web Analytics o agregaciones de eventos `$pageview`. Los visitantes sin
cookies son estimaciones, no personas identificadas ni un recuento exacto entre días.

`/privacidad` explica el tratamiento y está enlazada también desde el teletexto.
Se usa localStorage para el tema (`color-theme`) y la caché de datos públicos. El modo sin cookies,
por sí solo, no acredita el cumplimiento de todas las obligaciones de privacidad y
consentimiento.

Además de las páginas vistas, los clics, los errores y la velocidad de carga:

| Evento | Cuándo |
| --- | --- |
| `map_place_selected`, `map_layer_changed` | Se toca un sitio o se cambia la capa del mapa |
| `map_quake_window_changed` | Se cambia el periodo de 3, 10 o 30 días de la capa de terremotos |
| `map_fuel_changed` | Se cambia entre gasolina y diésel en la capa de carburantes |
| `map_unemployment_changed` | Se cambia entre el paro registrado, la tasa de la EPA y los afiliados en la capa del paro (`source`: `sepe`, `epa` o `ss`) |
| `map_table_opened` | Se abre la tabla del mapa, con la capa que muestra |
| `housing_province_changed` | Se elige una provincia en el gráfico de `/vivienda` (`province`: su slug, o `none`) |
| `deaths_community_changed` | Se elige una comunidad en `/defunciones` (`community`: su slug, o `none` para España) |
| `crime_province_changed` | Se elige una provincia en `/criminalidad` (`province`: su slug, o `none` para España) |
| `teletext_tuned` | Se cambia de página en el teletexto |
| `reservoir_searched`, `dataset_searched`, `municipality_searched` | Se busca un embalse, un conjunto de datos o un municipio |
| `basin_sorted` | Se cambia el orden de una cuenca |
| `page_not_found` | La dirección no existe |
| `data_failed` | No llegan los datos de una fuente |

## Rendimiento

- Code-splitting por ruta (`React.lazy`) y chunks separados para `echarts` y `vendor`.
- ECharts se carga solo cuando se renderiza un gráfico.
- Tras un despliegue nuevo, los chunks viejos desaparecen. Si una página o un gráfico
  no se puede descargar, la web se recarga una sola vez (`src/lib/lazyWithReload.ts`,
  con una marca en `sessionStorage` contra los bucles). Los gráficos cargados en diferido
  se declaran con `lazyChart` (`src/lib/lazyChart.tsx`): si la recarga ya se intentó,
  muestran un aviso con un botón «Recargar» en lugar del gráfico, sin romper la página (OD-32).
- Caché de consultas con `staleTime` de 10 min y `keepPreviousData` en la paginación.
- Tema claro/oscuro aplicado antes del primer paint para evitar parpadeos (el script
  temprano de Savia, ver Diseño).
- Fuentes servidas desde la propia web, sin pedir nada a Google Fonts (OD-38).
  Geist, la de todo el texto, llega con Savia (`@manuel-cerezo/savia/fonts.css`):
  un solo woff2 variable, con su fuente de reserva ajustada («Geist Fallback», sobre
  Arial) para que el texto no salte al cargar; `index.html` la precarga.
  `npm run fuentes` (`scripts/generar-fuentes.mjs`) descarga VT323, la del
  teletexto, del repositorio `google/fonts` en un commit fijo y la deja en
  `src/assets/fonts/` en woff2, con el subconjunto latino y su licencia (SIL Open
  Font License 1.1). El script genera también `src/fonts.css`: la `@font-face` con
  `font-display: swap` y la reserva (Courier New) con las métricas ajustadas, y
  borra de `src/assets/fonts/` las caras que ya no se sirven. Vite pone un hash a
  cada woff2, así que se sirven desde `/assets/` con caché inmutable.
- Esqueletos en vez de spinners en lo que llega en directo de datos.gob.es
  (OD-70): «Lo último» de `/catalogo`, `/datasets` y `/datos-gob-es`. Las piezas
  están en `src/components/ui/Skeleton.tsx` (`Loading`, `SkeletonLine`,
  `SkeletonCard`, `SkeletonChart`…) y tienen el tamaño de lo que sustituyen: la
  misma caja que `DatasetCard`, una línea de la altura del texto (`1lh`) y la
  altura final de cada gráfico. Así, al llegar los datos, la página no salta.
  Salen ya en el HTML prerenderizado, laten (`sv-skeleton`) solo si el visitante
  no pide menos movimiento y `Loading` marca el bloque con `aria-busy` y un texto para lectores
  de pantalla. En `/datos-gob-es` los títulos y las secciones se pintan desde el
  principio y solo esperan las cifras.

## Scripts

Savia es un paquete privado de GitHub Packages: para instalar hace falta la variable
`NODE_AUTH_TOKEN`, un token con `read:packages` (`.npmrc` solo nombra la variable).

```bash
npm install      # instalar dependencias (con NODE_AUTH_TOKEN)
npm run dev      # servidor de desarrollo
npm run build    # typecheck + build de producción + HTML de cada página
npm run preview  # previsualizar el build
npm test         # ejecutar los tests (Vitest)
npm run lint     # comprobación de tipos (tsc -b, el mismo tipado que el build)
npm run check    # lint + tests
npm run build:pages  # tests + build: el comando de build de Cloudflare Pages
npm run fuentes  # regenerar las fuentes (src/assets/fonts y src/fonts.css)
npm run mcp:dev     # servidor MCP en local, con los datos de public/data (puerto 8787)
npm run mcp:deploy  # tipos, tests del servidor MCP y despliegue de su Worker
```

Los JSON generados de `public/data/` y `src/data/` salen siempre con saltos de línea LF,
también en Windows con `core.autocrlf=true` (`.gitattributes`): algunos tests comparan el
fichero publicado byte a byte con lo que escribe su script.

### Comprobaciones antes de subir (hook `pre-push`)

`.githooks/pre-push` ejecuta `npm run check` (lint y tests) y `npm run build` antes de
cada `git push`; si algo falla, no se sube nada. Tarda menos de un minuto en Woody
(lint ~6 s, tests ~15 s, build con prerender ~25 s). Se activa solo: `npm install` o
`npm ci` ejecutan `prepare` (`scripts/activar-hooks.mjs`), que pone
`core.hooksPath = .githooks` en la configuración del repositorio, compartida por todos
sus worktrees. En CI (`CI`, `GITHUB_ACTIONS` o `CF_PAGES`) no se activa, y el hook
tampoco se ejecuta si `CI` o `GITHUB_ACTIONS` están definidas: las acciones de datos
suben sin pasar por él. El hook comprueba lo que hay en disco, así que avisa si hay
cambios sin commit. `.gitattributes` lo guarda con LF para que `sh` lo acepte también
en Windows.

## Tareas

Las tareas pendientes y sus criterios de aceptación se gestionan solo en
Kanvas, el tablero de Manuel (repo privado `manuel-cerezo/kanvas`, grupo
`OD`), con su CLI `kanvas.py`. Cómo trabajan con él los agentes está en
[AGENTS.md](AGENTS.md#tareas).

Cada tarea terminada se sube a `main` y se publica sola en Cloudflare Pages
(ver Despliegue).

## Servidor MCP

Un servidor [MCP](https://modelcontextprotocol.io/) público y de solo lectura, para que un
asistente de IA consulte los datos que ya publica la web (OD-78):
**https://mcp.opendata.manuelcerezo.com/mcp**. Sin clave ni cuenta. La página `/mcp` explica
cómo conectarlo y `public/llms.txt` lo anuncia.

- **Dónde está:** `mcp/`, un Worker de Cloudflare aparte (`opendata-mcp`). La web sigue en Pages
  y no depende de él. `src/lib/mcp.ts` tiene la dirección y la lista de herramientas, que
  comparten el Worker y la página; un test comprueba que `llms.txt` y `mcp/wrangler.jsonc`
  dicen lo mismo.
- **Transporte:** Streamable HTTP sin estado. Habla la versión 2026-07-28 del protocolo y las de
  2025, que aún usan muchos clientes.
- **Ficheros:** `src/index.ts` (el Worker), `src/http.ts` (petición, límites y CORS),
  `src/server.ts` (parámetros de cada herramienta), `src/tools.ts` (qué responde cada una),
  `src/names.ts` (provincias y cuencas por cualquiera de sus nombres), `src/sources.ts` (fuentes,
  licencias e índice) y `src/data.ts` (lectura de los JSON, con caché).
- **Datos:** lee solo los ficheros de `/data` de la lista de `src/data.ts`. Nada de lo que envía
  un cliente llega a una dirección, y nunca llama a las fuentes originales. Guarda cada fichero
  10 minutos en memoria y 5 en la red de Cloudflare: un dato nuevo tarda como mucho un cuarto de
  hora en llegar. Si no puede renovarlo, sirve la copia que tiene.
- **Respuestas:** `datos`, `avisos`, `fuentes` (organismo, licencia, condiciones, fecha del dato,
  si es provisional y cómo citarlo) y `pagina`. Los huecos van como `null`, nunca como cero. Como
  mucho 20.000 caracteres: hay un test con la pregunta más amplia de cada herramienta.

**Qué entra y qué no.** Solo lo que tiene unas condiciones claras para compartirlo:

| Dentro | Condiciones |
| --- | --- |
| Embalses, lluvia, ríos, aguas subterráneas y escasez (MITECO) | [Aviso legal](https://www.miteco.gob.es/es/atencion-al-ciudadano/aviso-legal.html): citar la fuente y la fecha |
| Carburantes (MITECO), INE, Eurostat e IGN | CC BY 4.0 |
| Paro registrado (SEPE) | CC BY 4.0, según su [ficha en datos.gob.es](https://datos.gob.es/es/catalogo/ea0041513-paro-registrado-por-municipio) |
| Temperatura (AEMET) | [Nota legal](https://www.aemet.es/es/nota_legal): citar a AEMET |
| Afiliados (Seguridad Social) | [Aviso legal](https://www.seg-social.es/wps/portal/wss/internet/AvisoLegal): citar la fuente y la fecha |
| Tráfico (DGT) | [Condiciones generales](https://datos.gob.es/es/aviso-legal) del Real Decreto 1495/2011 |
| Baleares; Tenerife; Gran Canaria; Ceuta y Melilla | CC BY-SA; CC BY; y las dos últimas, citando el origen |

| Fuera | Por qué |
| --- | --- |
| `electricidad.json` e `hidraulica.json` | Red Eléctrica no dice nada de redistribuir sus datos (OD-47) |
| `hipotecas.json` | El [aviso legal](https://www.bde.es/wbe/es/pie/aviso-legal/) del Banco de España no da una licencia general, y el Euríbor es del EMMI |
| `vivienda.json` | Llegó a la vez que el servidor: falta revisarlo |
| `defunciones.json` | Aún no se ha valorado (OD-54) |
| `aceite.json` | Aún no se ha valorado (OD-64) |
| `banda-ancha.json` | Aún no se ha valorado (OD-66). Su licencia es CC BY-SA, como la de Baleares |
| `incendios.json` | Aún no se ha valorado (OD-58) |
| `padron.json` y `padron/` | Es nuevo: tiene la misma licencia que los demás datos del INE, pero falta su herramienta |
| `criminalidad.json` | Aún no se ha valorado (OD-62). Un asistente podría hacer con él la clasificación que la página evita |
| `cipaj.json`, `siluetas.json` | Anuncios y dibujos: no son cifras que consultar |

**Límites.** El plan gratuito de Workers da 100.000 peticiones al día **entre todos los Workers
de la cuenta**, así que un abuso de este podría dejar sin cuota a los demás:

- El Worker admite 60 peticiones por minuto y dirección (`ratelimits`; aproximado y por cada
  centro de datos), 32 KB por petición y ninguna en lote. Pero una petición rechazada por el
  Worker ya ha gastado cuota.
- Por eso hay además tres reglas en la zona de Cloudflare, con el nombre «opendata-mcp», que actúan antes
  de llegar al Worker. La de límite («Rate limiting rules») corta 10 segundos a la dirección que pasa de 10 peticiones
  en 10 segundos a `/mcp`: como mucho unas 86.000 al día por dirección y centro de datos. El plan
  gratuito solo permite una de este tipo en toda la zona. Las otras dos cierran el resto de rutas
  del dominio, que si no gastarían cuota sin límite: una redirección a la página `/mcp` («Redirect rules») y
  un bloqueo de `/.well-known/` («Custom rules»).
- Un abuso desde muchas direcciones a la vez sí podría agotarla. En ese caso, se apaga (abajo).
- El plan gratuito da 10 ms de CPU por petición. Lo normal son unos 3; la primera de cada copia del Worker
  puede pasar de 10, y Cloudflare lo tolera si es de vez en cuando. Por eso `warmUp` prepara los
  parámetros al arrancar. Si aparecen errores 1102, ese es el motivo.

**Privacidad.** Los registros del Worker están desactivados (`observability`) y el código no
escribe ninguno: ni direcciones IP ni consultas. No lleva analítica.

**Probarlo en local.** `npm run mcp:dev` lo sirve en `http://127.0.0.1:8787/mcp` con los ficheros
de `public/data` de esta carpeta, nunca con los de la web publicada. Con el
[MCP Inspector](https://github.com/modelcontextprotocol/inspector):

```bash
npx @modelcontextprotocol/inspector --cli http://127.0.0.1:8787/mcp --transport http --method tools/list
npx @modelcontextprotocol/inspector --cli http://127.0.0.1:8787/mcp --transport http \
  --method tools/call --tool-name paro --tool-arg provincia=Soria
```

Los tests (`mcp/src/*.test.ts`) van con los demás en `npm test` y usan un cliente MCP real.

**Desplegarlo.** A mano, con `npm run mcp:deploy` y la sesión de Wrangler iniciada
(`npx wrangler login`). Ni los pushes ni los commits de datos lo despliegan: no gasta minutos de build, y los datos
nuevos le llegan solos. Hay que desplegarlo al cambiar `mcp/` o algo de `src/` que use.

**Apagarlo.** `npx wrangler delete --cwd mcp` borra el Worker y su dominio, y deja de responder
al momento. Después, quita la página `/mcp`, sus enlaces y la entrada de `llms.txt`, y borra en Cloudflare las tres
reglas «opendata-mcp» de la zona. El certificado del dominio también se borra aparte. La web no se ve afectada.

## Despliegue (Cloudflare Pages)

La app es estática y se sirve en **opendata.manuelcerezo.com** vía Cloudflare Pages,
conectada a este repositorio (auto-deploy en cada push a `main`).

Ajustes del proyecto en Cloudflare Pages:

| Ajuste | Valor |
| --- | --- |
| Framework preset | None / Vite |
| Build command | `npm run build:pages` |
| Build output directory | `dist` |
| Node version | `22` (fijado en `.nvmrc`) |

- `npm run build:pages` pasa los tests antes del build (OD-88): si fallan, Cloudflare no
  despliega y la web sigue con la versión anterior. El tipado ya lo hace el `tsc -b` del
  build. Sin navegador: los tests añaden unos 30 s y cada build pasa de unos 35 s a algo
  más de un minuto. Cloudflare reparte 3.000 minutos de build al mes entre todos los
  proyectos de la cuenta; opendata hace unos 115 builds al mes y gasta unos 150 minutos
  (unos 90 antes de los tests).
- Las acciones de GitHub (`.github/workflows/`) solo actualizan datos: algunas fuentes
  no tienen CORS, se actualizan por lotes o solo responden desde GitHub (geobloqueo). Las
  comprobaciones del código no van en Actions: las hace el hook `pre-push` en local
  (ver Scripts) y Cloudflare antes de desplegar.
- Cada página tiene su HTML (ver Buscadores). Las direcciones sin fichero reciben
  `404.html`, que es la propia app, salvo las fichas del catálogo
  (`public/_redirects`).
- No requiere backend: los datos se consultan directamente contra la API pública de
  datos.gob.es (CORS abierto). La única variable es `NODE_AUTH_TOKEN`, en producción
  y en preview, para instalar Savia desde GitHub Packages.
- Las acciones de datos que instalan con `npm ci` configuran el registro en
  `actions/setup-node` (`registry-url` y `scope: '@manuel-cerezo'`) y pasan el secreto
  `NODE_AUTH_TOKEN` al paso que instala. Una acción nueva que instale necesita lo mismo.
