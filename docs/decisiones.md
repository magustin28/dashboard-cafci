# Decisiones de arquitectura — Dashboard CAFCI

> Documento **versionado**: registra las decisiones de fondo y el porqué de cada una. El detalle
> cronológico de cada cambio (mediciones, incidentes, pasos) está en la bitácora local
> (`docs/bitacora.md`, no se versiona).
>
> Formato: **Decisión / Por qué / Consecuencia**. Cuando una decisión se revisa, se agrega la
> entrada nueva en la bitácora y se actualiza acá el estado.

## 1. Los datos llegan por una API propia, no por consulta directa a Supabase

**Decisión:** el dashboard consume `GET /api/fondos?fields=slim` de la API en Render; no lee la
tabla de planillas desde el navegador.

**Por qué:** la planilla completa son 5,53 MB de jsonb (848 KB en slim) y la clave que la lee
saltea RLS, así que no puede viajar al cliente. La API baja el Excel de CAFCI una vez al día, lo
guarda en Supabase y sirve el payload liviano. El dashboard cachea la respuesta en
`sessionStorage` por 60 minutos.

**Consecuencia:** si Render está dormido (plan free) la primera carga espera el cold start; el
skeleton y el aviso de estado lo explican. Si la API cambia el payload, el dashboard se adapta
con el fallback local (ver decisión 2).

## 2. El mapa de ids de CAFCI vive en Supabase y se reemplaza en cada refresco

**Decisión:** la ficha de cada fondo en el sitio de CAFCI se arma con dos ids
(`/fondos/{idFondo}?clase={idClase}`); el `idClase` es el Código CAFCI de la planilla y el
`idFondo` no viene en el Excel. Se baja del catálogo público `consulta-de-fondos.json` y se
guarda en la tabla `cafci_ids` (una sola fila, upsert).

**Por qué:** usar el código CNV en el lugar del idFondo abría otro fondo (1810 Ahorro → Delta
Pesos). El catálogo cambia cuando CAFCI suma fondos, así que se refresca con la descarga diaria
y a demanda con `POST /api/ids/refrescar`; el ETag evita bajarlo si no cambió.

**Consecuencia:** el payload slim agrega `idFondo` al final de cada fila; si el mapa no está
disponible, el dashboard usa su copia local `src/lib/cafciIds.js` (`npm run ids` la regenera).
Las clases sin ficha pública no muestran el botón ↗.

## 3. Skeleton de pantalla en lugar de spinner

**Decisión:** mientras llega la primera respuesta se muestra un skeleton con la forma real de la
pantalla (header, KPIs, tabla), no un spinner centrado.

**Por qué:** el cold start de Render puede tardar varios segundos y el spinner no explicaba qué
estaba pasando. El skeleton conserva el layout (usa el mismo `<header>` sticky) y anuncia el
estado con `role="status"`.

**Consecuencia:** `.skeleton` y el shimmer viven en `skeleton.css`, con `prefers-reduced-motion`
para dejar las cajas quietas. El overlay de consulta conserva su spinner.

## 4. PWA escrita a mano, sin dependencias, con precache por contenido

**Decisión:** manifest y service worker propios (`public/`), sin `vite-plugin-pwa`.

**Por qué:** la app sólo necesita el app shell; un plugin sumaba configuración y dependencias
para lo mismo. Los assets llevan hash en el nombre, así que la lista del precache no se puede
escribir a mano: la arma `scripts/pwa-precache.mjs` leyendo `dist/` después del build.

**Consecuencia:** el nombre del caché lleva hash del contenido de la lista, así cada deploy
estrena caché y no quedan versiones viejas colgadas. El SW no cachea `/api/*` (los datos son
intradiarios) y se registra sólo en producción.

## 5. Estilos estáticos en CSS, dinámicos inline

**Decisión:** los estilos que no dependen de los datos pasan a clases en `src/styles/`; los que
sí (posición de tooltips, color según el dato, `zIndex` por prop) quedan inline.

**Por qué:** la auditoría encontró ~195 estilos inline en 13 archivos. Los estáticos repetidos
hacían ruido en el JSX y bloqueaban el trabajo por lotes de CSS.

**Consecuencia:** el trabajo se hizo en 4 lotes y el verde único quedó en `#059669`. El criterio
"estático → CSS, dinámico → inline" se aplica en cada cambio nuevo.

## 6. Formato del repo con Prettier propio y fin de línea LF

**Decisión:** Prettier como devDependency con `.prettierrc.json` propio (`printWidth` 150,
comillas dobles, `endOfLine: "lf"`), `.gitattributes` con `eol=lf` y `core.autocrlf false` local.

**Por qué:** el formato dependía del editor de cada uno; un guardado reformateaba el archivo
entero (caso real: 93 líneas de ruido por 3 de cambio real).

**Consecuencia:** `npm run format` escribe y `npm run format:check` sólo verifica. El chequeo
está dentro de `npm run check`, así que un archivo sin formatear no se commitea.

## 7. Validación única (`npm run check`) y también en el deploy

**Decisión:** `scripts/check.mjs` corre lint, `format:check`, tests y build; el workflow de Pages
corre ese mismo script antes de publicar.

**Por qué:** cuatro comandos sueltos se olvidan; un solo comando es la puerta de entrada y además
evita el build duplicado en CI.

**Consecuencia:** un push con lint, formato, test o build roto no llega a producción.

## 8. Tests con el runner de Node, sobre la lógica pura

**Decisión:** `node --test` sin framework, con la lógica extraída a `src/lib/` (`utils`, `format`,
`portfolio`, `historial`).

**Por qué:** no sumar dependencias para tests; lo que se puede probar sin navegador ni base es la
lógica de cálculo y agrupación.

**Consecuencia:** no hay tests de render ni de consultas a Supabase; eso requiere un end-to-end
con la base.

## 9. La composición de cartera se scrapea a demanda, con caché en memoria y en Supabase

**Decisión:** la cartera de cada fondo (la torta de la ficha de CAFCI) se obtiene de la ficha
pública `estadisticas.cafci.org.ar/fondos/{idFondo}?clase={código CAFCI}` con
`GET /api/cartera/:cafci`, y **sólo** para los fondos que el usuario consulta: el pedido baja la
ficha la primera vez, la parsea y la guarda (24 h en memoria, 7 días en la tabla `cartera_fondos`).

**Por qué:** la cartera **no** está en la planilla diaria (ninguna de sus 50 claves la trae), así que
había que ir a buscarla afuera. De las dos alternativas —recorrer los ~4.400 fondos con un cron
mensual, o bajar cada ficha cuando alguien la mira— se eligió la segunda: consultar la cartera de
todos los fondos cuando en la práctica se miran de a uno es trabajo tirado. Los datos están en el
atributo `data-pie-chart-items-value` de un `<canvas>` (JSON escapado), así que el parseo es trivial
y no hace falta un navegador headless. La cartera es **mensual** (CAFCI la publica con ~1 mes de
rezago), así que cachear una semana no deja el dato viejo y casi no genera pedidos. El refresco es
**perezoso**: no hay cron; pasados los 7 días, la próxima consulta de ese fondo vuelve a scrapear y
el `upsert` **pisa la fila** (misma PK), así el dato se pone al día solo.

**Consecuencia:** el primer pedido de un fondo tarda ~0,5-1,5 s (scrape + guardado) y los siguientes
salen en milisegundos; después de un reinicio de Render el primero lo resuelve la tabla. Un fondo sin
cartera publicada responde 404 y se recuerda 6 h para no insistir. El botón vive **sólo en el panel de
detalle**, no en la tabla: así no se dispara un pedido por cada fila. Si CAFCI cambia la ficha, el
parser devuelve una lista vacía, el endpoint responde 404 y deja un aviso en los logs (los tests con
el HTML real están en `cafci-api/test/cartera.test.js`). En el modal la torta muestra **todas** las
porciones (sin agrupar) y los activos van en dos columnas para que la lista no obligue a scrollear;
como la paleta tiene 12 colores y una cartera puede traer ~25 activos, cada vuelta a la paleta aclara
el tono en vez de repetirlo.

## 10. La variación del día se calcula sólo con las cuotapartes que ya existían ayer

**Decisión:** en "Mi Portfolio", la nota `~ +$ xx ~` de la columna "Valor Actual" (la variación del
día en importe) se calcula sobre las cuotapartes que **ya existían al cierre de ayer y siguen en
cartera hoy**. Quedan afuera, cada una por su motivo:

- las suscripciones del **mismo día** de la planilla: sus cuotapartes entraron al valor de hoy, así
  que de ayer a hoy no ganaron ni perdieron;
- las cuotapartes **rescatadas hoy**: `cuotapartes_disponibles` ya viene neta de los rescates (FIFO),
  así que una suscripción vieja tocada por un rescate de hoy aporta sólo lo que le queda.

Si la base queda en cero (toda la tenencia nació hoy), el cálculo devuelve `null` y la nota no se
dibuja. El encabezado de la columna aclara que la nota es la variación diaria.

**Por qué:** el importe se calcula como `cuotapartes × (valor de hoy − valor de ayer)`. Atribuirle ese
cambio a cuotapartes que no existían ayer —o que ya no están— da un número que la posición nunca
tuvo. El criterio anterior miraba sólo la **última** suscripción y anulaba la nota entera: con una
suscripción nueva, la posición se quedaba sin nota aunque el resto de la tenencia sí hubiera variado.
La columna "Var. Diaria %" **sí** se sigue mostrando siempre: es la variación del **fondo** (un dato
de la planilla), no de la posición.

**Consecuencia:** una posición ampliada el día de la planilla muestra la variación de lo que ya tenía,
y una cargada entera ese día no muestra la nota. La comparación es por día (`parseFechaAPI`, el mismo
criterio que los días de la TNA) y no por texto de fecha, así que acepta ISO y DD/MM/AAAA.

## 11. La columna acumulada de "Mi Portfolio" se llama "Rendimiento Total"

**Decisión:** la columna del importe acumulado contra el costo pasa de "Rendimiento Importe" a
"Rendimiento Total".

**Por qué:** "Rendimiento Importe" se leía como "el importe del rendimiento" y se confundía con la
nota `~ +$ xx ~` de "Valor Actual", que es la variación del **día** en importe (ver la decisión 10).
"Total" nombra lo que la columna realmente muestra: el rendimiento acumulado de la posición desde la
suscripción, no la variación de una jornada.

**Consecuencia:** la distinción queda explícita en los dos encabezados — "Valor Actual ~ var. diaria ~"
(día) contra "Rendimiento Total" (acumulado). Es un cambio de etiqueta: el cálculo no se toca.

## 12. Los colores de signo toleran el ruido de coma flotante (y los cálculos se redondean a lo que se muestra)

**Decisión:** dos cambios que apuntan al mismo problema:

1. `signoDe` / `claseSigno` (`lib/format.js`) comparan con una **tolerancia** en vez de contra cero
   exacto: media unidad del último decimal que se muestra (medio centavo con 2 decimales, 0,0005 con
   3). Un valor que se imprime igual a cero no lleva color ni signo `+`. `VActualCell` usa la misma
   función contra el costo (`claseSigno(vActual - costoTotal)`).
2. Los valores derivados de "Mi Portfolio" (`lib/portfolio.js`) se **redondean a la precisión con la
   que se muestran**: importes a centavos, porcentajes a 2 decimales.

**Por qué:** el costo y el valor actual se calculan por caminos distintos (el precio ponderado del
grupo divide por las cuotapartes; el valor actual divide el valor de la planilla por 1000), así que el
mismo número puede quedar a **1 ULP** de distancia. Caso real ("Super Ahorro Plus - Clase A", cargada
al valor exacto del 04/12): `costoTotal = 80000000.03316893` contra `vActual = 80000000.03316894`
—diferencia 1,49e-8, invisible: los dos se imprimen `$ 80.000.000,03`— y el `>` exacto pintaba el
"Valor Actual" de verde. El "Rend. %" mostraba `+0,00 %` en verde por lo mismo (`rendPct = 1,86e-14`).

**Consecuencia:** un cero real (o un `—`) va neutral en toda la app: la tabla de Mi Portfolio, el
informe PDF, el historial y los modales. En la tabla de Fondos, una variación que se imprime
`+0.000 %` pasa a neutral (es la misma regla: lo que se muestra igual a cero no es positivo). El
redondeo es defensa en profundidad: los datos que salen de `portfolio.js` ya vienen exactos, así que
la comparación no depende de la tolerancia.
