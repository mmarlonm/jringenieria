# Calendario del equipo: rediseño (escritorio y celular)

Fecha: 2026-12-05 · Estado: pendiente de aprobación · Maqueta aprobada: artefacto «Calendario del equipo · mezcla A+C y celular» (fuente en `G:\dev\jr\maquetas-calendario\src\F-escritorio.html` y `E-movil.html`).

## Intención

Hoy `/calendario` es una lista de tarjetas en 7 columnas: no muestra la hora en el espacio, no distingue de un vistazo qué choca con qué y en el celular casi no se usa. El dueño pidió que se vea «más moderno» y mejore la UX, y aprobó una mezcla de dos maquetas: la **semana en horas** (A) con el **panel de detalle** de la agenda (C), y para el celular las **tres pantallas de E** (día con tira de semana, hoja de calendarios, hoja de detalle).

## Objetivos

1. Semana en rejilla de horas, eventos con ancho repartido cuando se traslapan, banda de «todo el día» y línea roja de «ahora».
2. Vista Agenda (lista por día) como alternativa a la semana.
3. Panel de detalle al elegir un evento: calendario, hora grande, título, lugar, «Abrir en Google», copiar enlace, y «Así queda el día» con la barra de 7 am a 7 pm y el hueco libre.
4. Barra lateral: mini mes, calendarios (propios y compartidos) con conteo y casilla, botón Nuevo evento.
5. Celular (< 600 px): encabezado con tira de la semana y puntos de color, día en horas, botón flotante `+`, hoja inferior de calendarios y hoja inferior de detalle.
6. Fase 2 (API): descripción y asistentes del evento → personas en el detalle, filtro por persona y aviso de choque («Luis ya tiene … a esa hora»).

## No objetivos

- Vista Mes y la «B por carriles» (equipo en filas): fuera de esta entrega. El botón Mes de la maqueta no se construye.
- Editar o borrar eventos existentes (hoy solo se crean, y así se queda).
- Cambiar `calendario-flotante` ni el diálogo `nuevo-evento-dialog` (solo se reutilizan).
- Sincronización en vivo o notificaciones.

## Anti-objetivos (sería un fracaso aunque «funcione»)

- Romper la app móvil: el DTO del API solo puede **crecer** (campos nuevos opcionales), nunca cambiar los existentes.
- Mostrar horas corridas por zona horaria: se sigue usando `new Date(iso)` del navegador y las mismas fechas locales que ya manda el servicio; **no** se asume la zona del contenedor.
- Perder la selección de calendarios que ya guarda cada usuario (`calendarioSeleccionados` en localStorage).

## Restricciones

- Angular 18 standalone, Fuse, Tailwind (breakpoints de Fuse: `sm` = 600, `md` = 960, `lg` = 1280), Angular Material, modo oscuro con `dark:`.
- Los eventos vienen de Google Calendar vía `GET /api/mi-calendario/eventos` (máx. 62 días, 250 por calendario). El usuario sale del token.
- Mismo patrón de scroll móvil que acabamos de corregir: raíz con scroll por debajo de `sm`, no `overflow-hidden` con hijos `flex-auto min-h-0`.
- API y front se publican por separado; el API primero (los campos nuevos son opcionales, el front viejo los ignora).

## Enfoques considerados

| | Qué es | Costo / riesgo |
|---|---|---|
| **1. Reescribir la pantalla con componentes propios (elegido)** | Rejilla, agenda, detalle y hojas hechos en Angular + Tailwind, con la lógica de posiciones en funciones puras probables. | Más trabajo inicial, pero sin dependencias nuevas, se ve exactamente como la maqueta y la lógica queda con pruebas. |
| 2. Librería de calendario (FullCalendar, angular-calendar) | Rejilla lista. | Peso grande, estilos difíciles de llevar a la maqueta, el panel/hojas se hacen igual por fuera. |
| 3. Solo retocar los estilos actuales | Cambiar colores y bordes de la lista de 7 columnas. | Barato, pero no da la rejilla de horas ni el celular que se aprobó. |

El dueño no escogió entre enfoques (dejó la técnica a mi criterio); **el enfoque 1 es mi llamada**.

## Diseño

### Partes del front (`src/app/modules/admin/calendario/`)

- `calendario.utils.ts` (se amplía, funciones puras con pruebas): `columnasDelDia(eventos)` (reparto de columnas por traslape, igual que la maqueta), `posicionEvento(evento, horaInicioRejilla, pxPorHora)`, `huecoLibre(eventosDelDia, mínimoMin)`, `eventosDeTodoElDia` por columna con su `span`, `choques(eventos)` (Fase 2).
- `calendario.component` pasa a ser el contenedor: estado (semana, vista `semana|agenda|dia`, evento elegido, calendarios) y carga; delega a presentacionales:
  - `calendario-rejilla` (semana y día), `calendario-agenda`, `calendario-detalle` (panel en ≥ `lg`, hoja inferior debajo), `calendario-lateral` (mini mes + calendarios; en < `lg` se abre como hoja desde el botón de filtro), `calendario-mini-mes`.
- Celular (< `sm`): vista por defecto **Día**, tira de la semana arriba con puntos de color, botón `+` flotante, hoja de calendarios y hoja de detalle. Entre `sm` y `lg`: escritorio sin panel fijo (el detalle abre como hoja).
- Se mantienen `CalendarioService`, `nuevo-evento-dialog` y `leerSeleccion/guardarSeleccion`.

### Comportamiento

- Rejilla de 24 h con scroll vertical; al abrir se coloca en la hora actual − 1 h (o 7 am si es otro día). Alto de hora 56 px.
- Evento de todo el día (o que cruza días): banda arriba con `span` de columnas; eventos que cruzan medianoche se recortan al día.
- Elegir un evento resalta el bloque y llena el detalle; sin selección se elige el primero de hoy (o el primero de la semana).
- «Hoy», flechas y mini mes navegan; la Agenda lista solo los días con eventos de la semana cargada.
- Sin eventos / sin conexión de Google / error: mensajes explícitos con la acción (volver a conectar, reintentar), como hoy.
- Colores: el del calendario que manda el API; fondos con `color-mix` sobre blanco/oscuro para el modo claro y oscuro.

### Fase 2 · API (aditivo)

`EventoGoogleDto` gana `Descripcion?: string` y `Asistentes?: List<AsistenteDto>` (`Nombre`, `Correo`, `Estatus`), leídos de `description` y `attendees` de Google en `ListarEventosAsync`. La app móvil no los usa. El front en Fase 2 muestra descripción y personas en el detalle, el filtro «Personas» en la barra lateral y el aviso de choque cuando una persona está en dos eventos que se traslapan.

## Entrega en dos fases

1. **Fase 1 (solo front, publicable sola):** todo lo de objetivos 1–5 con los datos actuales; el detalle no muestra personas ni descripción.
2. **Fase 2 (API + front):** objetivo 6.

## Pruebas

- Unitarias de las funciones puras (traslapes, posiciones, hueco libre, bandas de todo el día, cruce de medianoche, choques).
- Componentes: la semana pinta los eventos en el día correcto, elegir uno llena el detalle, el interruptor Semana/Agenda, selección de calendarios que se conserva.
- Diseño en celular: igual que el scroll de Cotizaciones, medido con el HTML real compilado con Tailwind en Chrome a < 600 px (Karma no carga Tailwind).
- API (Fase 2): pruebas del mapeo de `attendees`/`description`, incluyendo eventos sin ellos.

## Lo que queda al constructor

Nombres de componentes y archivos, alto exacto de bloques y tamaños de fuente (la maqueta usa Plus Jakarta Sans; el front mantiene la fuente de la app y no carga Google Fonts), animación de las hojas, orden de teclas y accesibilidad (foco visible, etiquetas), y el criterio exacto de «primer evento» seleccionado.

## Mis llamadas (revísalas)

- Quitar el botón **Mes** de la maqueta y dejar **Día** (se necesita en el celular).
- Fuente de la app en lugar de Plus Jakarta Sans.
- Detalle en panel fijo solo desde `lg` (1280); debajo, hoja inferior.
- El aviso de choque va en la Fase 2 porque necesita asistentes.
