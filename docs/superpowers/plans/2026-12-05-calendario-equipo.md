# Calendario del equipo: rediseño Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reemplazar la pantalla `/calendario` (lista de 7 columnas) por semana en horas + agenda + panel de detalle en escritorio y día/hojas en celular, y sumar asistentes y choques con una extensión aditiva del API.

**Architecture:** La lógica de posiciones, traslapes, huecos y choques va en funciones puras en `calendario.utils.ts` (con pruebas). El componente `calendario.component` queda como contenedor (estado y carga) y delega el dibujo a componentes presentacionales standalone. El API solo agrega campos opcionales a `EventoGoogleDto`.

**Tech Stack:** Angular 18 standalone + Fuse + Tailwind (sm 600 / md 960 / lg 1280) + Angular Material, Karma/Jasmine; .NET 8 + xUnit (jr_api.Tests).

**Spec:** `docs/superpowers/specs/2026-12-05-calendario-equipo-design.md` (front). Maqueta aprobada: `G:\dev\jr\maquetas-calendario\src\F-escritorio.html` (escritorio) y `E-movil.html` (celular).

## Global Constraints

- El DTO del API solo crece: campos nuevos opcionales; no se cambia ni se quita ninguno existente (la app móvil lo usa).
- Las horas se leen con `new Date(iso)` del navegador; NO asumir la zona horaria del contenedor.
- La selección de calendarios sigue guardándose con `leerSeleccion/guardarSeleccion` (`calendarioSeleccionados` en localStorage).
- Texto de la interfaz en español; sin cargar fuentes de Google (se usa la de la app).
- Celular = menos de 600 px (`sm`): la raíz hace scroll por debajo de `sm` (no `overflow-hidden` con hijos `flex-auto min-h-0`). Panel de detalle fijo solo desde `lg` (1280 px); debajo abre como hoja inferior.
- Vistas: `semana`, `agenda`, `dia`. No hay vista Mes. No se edita ni borra eventos.
- Sin tocar `calendario-flotante` ni `nuevo-evento-dialog` (solo se siguen usando).
- Node: anteponer `export PATH="/c/Users/chiva/AppData/Local/nvm/v22.23.3:$PATH"` a `npx ng test|build`; nunca `nvm use`.
- Front y API: trabajar en `main`; no subir (push) sin autorización explícita del usuario; commits por ruta (hay cambios ajenos sin confirmar en el árbol del front).

## Review Focus

- Evento que cruza medianoche (22:00→02:00): se recorta en cada día y no desborda la rejilla (Task 1, Task 3).
- Evento de duración 0 o muy corto (< 30 min): sigue siendo clicable, alto mínimo 20 px (Task 1).
- Dos eventos idénticos o tres traslapados: ninguno queda tapado, ancho repartido (Task 1).
- Día sin eventos / semana sin calendarios seleccionados / error 409 de Google: mensajes con acción, no pantalla en blanco (Task 5).
- Evento sin asistentes ni descripción (Google no los manda): el detalle no muestra bloques vacíos ni rompe (Task 7, Task 8).

---

### Task 1: Funciones puras del calendario

**Files:**
- Modify: `src/app/modules/admin/calendario/calendario.utils.ts`
- Create: `src/app/modules/admin/calendario/calendario.utils.spec.ts`

**Interfaces:**
- Produces (en `calendario.utils.ts`):
  - `interface EventoColocado { evento: EventoGoogle; columna: number; columnas: number; arriba: number; alto: number }`
  - `colocarEventosDelDia(eventos: EventoGoogle[], dia: Date, pxPorHora: number): EventoColocado[]` — solo eventos con hora (no `esTodoElDia`); recorta al día `dia` (00:00–24:00 local); `arriba` y `alto` en px desde las 00:00; alto mínimo 20; reparte columnas por grupos de traslape (mismo algoritmo que `columnas()` de la maqueta).
  - `bandasTodoElDia(eventos: EventoGoogle[], semana: Date): { evento: EventoGoogle; columnaInicio: number; span: number }[]` — `columnaInicio` 0–6; recorta a la semana que empieza en `semana`; el `fin` de Google para todo el día es exclusivo.
  - `huecoLibre(eventosDelDia: EventoGoogle[], dia: Date, minimoMin: number): { desde: Date; hasta: Date } | null` — primer hueco ≥ `minimoMin` entre 08:00 y 19:00 del día.
  - `tiraDeSemana(fecha: Date): Date[]` (7 días lunes–domingo), `diasDelMes(mes: Date): { fecha: Date; delMes: boolean }[]` (cuadrícula de semanas completas lunes–domingo para el mini mes).
  - Existentes se conservan: `inicioSemana, sumarDias, claveDia, horaCorta, leerSeleccion, guardarSeleccion, agruparPorDia`.

- [ ] **Step 1: Escribir las pruebas que fallan** en `calendario.utils.spec.ts`: `colocarEventosDelDia_reparte_ancho_en_traslapes` (dos eventos 10–11 y 10:30–11:30 → `columnas` 2 y columnas 0/1; tres idénticos → 3), `colocarEventosDelDia_alto_minimo_20` (evento de 10:00–10:00 y de 10:00–10:10 con 56 px/h → `alto` 20), `colocarEventosDelDia_recorta_cruce_de_medianoche` (22:00→02:00 del día siguiente: en el día 1 `arriba` = 22×56 y `alto` = 2×56; en el día 2 `arriba` = 0 y `alto` = 2×56), `colocarEventosDelDia_ignora_todo_el_dia`, `bandasTodoElDia_recorta_a_la_semana_y_fin_exclusivo` (evento todo el día mié→vie con fin = sábado 00:00 → `columnaInicio` 2, `span` 3; evento que empieza el domingo anterior → `columnaInicio` 0), `huecoLibre_devuelve_primer_hueco_de_90_min` y `huecoLibre_null_si_el_dia_esta_lleno`, `diasDelMes_diciembre_2026_empieza_en_lunes_30_nov` (primer elemento 30 nov con `delMes` false; longitud múltiplo de 7).
- [ ] **Step 2: Ejecutar para verlas fallar:** `npx ng test --watch=false --browsers=ChromeHeadless --include='**/calendario.utils.spec.ts'` → FAIL (funciones no definidas).
- [ ] **Step 3: Implementar** las funciones listadas en `calendario.utils.ts`. Fechas siempre locales; comparar con `getTime()`.
- [ ] **Step 4: Ejecutar** el mismo comando → PASS.
- [ ] **Step 5: Commit** (`git add` solo los dos archivos): `Calendario: funciones puras de rejilla, bandas y huecos`.

### Task 2: Barra lateral (mini mes y calendarios)

**Files:**
- Create: `src/app/modules/admin/calendario/calendario-lateral/calendario-lateral.component.{ts,html}`
- Create: `src/app/modules/admin/calendario/calendario-lateral/calendario-lateral.component.spec.ts`

**Interfaces:**
- Consumes: `diasDelMes`, `claveDia`, `inicioSemana` (Task 1).
- Produces: `CalendarioLateralComponent` (selector `calendario-lateral`, standalone, OnPush) con `@Input() calendarios: CalendarioGoogle[]`, `@Input() semana: Date`, `@Input() conteos: Record<string, number>`, `@Output() alternar = new EventEmitter<CalendarioGoogle>()`, `@Output() irA = new EventEmitter<Date>()` (día clicado en el mini mes), `@Output() nuevo = new EventEmitter<void>()`. Secciones «Mis calendarios» (`rol === 'owner'`) y «Del equipo» (el resto), casilla accesible por calendario con su color y conteo.

- [ ] **Step 1: Pruebas que fallan:** `pinta_mis_calendarios_y_del_equipo_por_rol`, `alternar_emite_el_calendario_al_marcar`, `clic_en_un_dia_del_mini_mes_emite_irA_con_esa_fecha`, `marca_hoy_y_los_dias_de_la_semana_visible`.
- [ ] **Step 2: Ejecutar** `--include='**/calendario-lateral.component.spec.ts'` → FAIL.
- [ ] **Step 3: Implementar** el componente con las clases de la maqueta (`F-escritorio.html`: `.mini`, `.cal`), usando Tailwind y `dark:`.
- [ ] **Step 4: Ejecutar** → PASS.
- [ ] **Step 5: Commit:** `Calendario: barra lateral con mini mes y calendarios`.

### Task 3: Rejilla de horas (semana y día)

**Files:**
- Create: `src/app/modules/admin/calendario/calendario-rejilla/calendario-rejilla.component.{ts,html}` y `.spec.ts`

**Interfaces:**
- Consumes: `colocarEventosDelDia`, `bandasTodoElDia` (Task 1).
- Produces: `CalendarioRejillaComponent` (selector `calendario-rejilla`) con `@Input() dias: Date[]` (7 para semana, 1 para día), `@Input() eventos: EventoGoogle[]`, `@Input() seleccionadoId: string | null`, `@Input() ahora: Date`, `@Output() elegir = new EventEmitter<EventoGoogle>()`, `@Output() crearEn = new EventEmitter<Date>()` (clic en hueco de un día/hora redondeada a 30 min). 24 h × 56 px, cabecera con día y número, banda de todo el día, línea roja de ahora solo en la columna de hoy, scroll inicial a `ahora − 1 h` si hoy está visible, si no a las 7 am (método público `desplazarAHora(h: number)`).

- [ ] **Step 1: Pruebas que fallan:** `pinta_el_evento_en_la_columna_de_su_dia_con_top_y_height`, `evento_que_cruza_medianoche_aparece_en_ambos_dias`, `banda_de_todo_el_dia_abarca_sus_columnas`, `clic_en_evento_emite_elegir_y_marca_seleccionado`, `linea_de_ahora_solo_en_hoy`, `con_un_solo_dia_pinta_una_columna`.
- [ ] **Step 2: Ejecutar** `--include='**/calendario-rejilla.component.spec.ts'` → FAIL.
- [ ] **Step 3: Implementar** con posiciones por `style.top/height/left/width` (px y %), colores `color-mix` desde `evento.color`, bloques como `<button>` (foco visible).
- [ ] **Step 4: Ejecutar** → PASS.
- [ ] **Step 5: Commit:** `Calendario: rejilla de horas para semana y día`.

### Task 4: Agenda y detalle

**Files:**
- Create: `src/app/modules/admin/calendario/calendario-agenda/calendario-agenda.component.{ts,html}` y `.spec.ts`
- Create: `src/app/modules/admin/calendario/calendario-detalle/calendario-detalle.component.{ts,html}` y `.spec.ts`

**Interfaces:**
- Consumes: `agruparPorDia`, `huecoLibre`, `claveDia` (Task 1).
- Produces:
  - `CalendarioAgendaComponent` (`calendario-agenda`): `@Input() dias: Date[]`, `@Input() eventos: EventoGoogle[]`, `@Input() seleccionadoId`, `@Input() ahora: Date`, `@Output() elegir`. Solo días con eventos, etiqueta «Hoy»/«Mañana», eventos pasados atenuados.
  - `CalendarioDetalleComponent` (`calendario-detalle`): `@Input() evento: EventoGoogle | null`, `@Input() delDia: EventoGoogle[]` (eventos del mismo día con hora), `@Input() calendarioNombre: string`, `@Output() cerrar`. Muestra etiqueta del calendario, hora de inicio grande y «a HH:mm · día», título, lugar (si hay), botón «Abrir en Google» (`window.open(enlace,'_blank','noopener')`; deshabilitado si no hay `enlace`), «Copiar enlace», y «Así queda el <día>» con la barra 7 am–7 pm (un segmento por evento, el elegido resaltado) y «Libre de X a Y» si `huecoLibre(...,90)`. Sin evento: texto «Elige un evento para ver su detalle». Todo el día: «Todo el día» en lugar de la hora.

- [ ] **Step 1: Pruebas que fallan:** `agenda_omite_dias_sin_eventos_y_etiqueta_hoy`, `agenda_emite_elegir`, `detalle_sin_evento_muestra_el_texto_guia`, `detalle_muestra_hora_titulo_y_lugar`, `detalle_todo_el_dia_no_muestra_hora_grande`, `detalle_sin_enlace_deshabilita_abrir`, `detalle_muestra_el_hueco_libre`.
- [ ] **Step 2: Ejecutar** ambos specs → FAIL.
- [ ] **Step 3: Implementar** ambos con las clases de la maqueta (`.fila`, `.det`, `.diabar`).
- [ ] **Step 4: Ejecutar** → PASS.
- [ ] **Step 5: Commit:** `Calendario: agenda y panel de detalle`.

### Task 5: Contenedor responsivo (escritorio y celular)

**Files:**
- Modify: `src/app/modules/admin/calendario/calendario.component.ts` y `.html`
- Create: `src/app/modules/admin/calendario/calendario.component.spec.ts`

**Interfaces:**
- Consumes: componentes de Task 2–4, `tiraDeSemana`, `CalendarioService` (sin cambios).
- Produces: `CalendarioComponent` con `vista: 'semana' | 'agenda' | 'dia'` (por defecto `dia` si `window.innerWidth < 600`, si no `semana`), `diaActual: Date`, `eventoElegido: EventoGoogle | null`, `panelDetalleAbierto`, `lateralAbierto`; conserva `cargarCalendarios/cargarEventos`, `abrirNuevoEvento(fecha?)`, `alternarCalendario`, `irAHoy`, `cambiarSemana`. Distribución: ≥ `lg` lateral fijo + centro + panel de detalle fijo; `sm`–`lg` lateral oculto (botón de filtro abre hoja) y detalle como hoja inferior; < `sm` encabezado con tira de la semana (puntos de color por día), día en horas, botón flotante `+`, hoja de calendarios y hoja de detalle. Interruptor Día/Semana/Agenda (Día solo visible < `lg`... visible siempre; Semana/Agenda siempre). Mensajes: sin calendarios seleccionados («Elige al menos un calendario»), 409 («Conecta tu cuenta de Google…» con la acción), error genérico con botón «Reintentar», semana vacía. Raíz: `absolute inset-0 flex flex-col overflow-y-auto sm:overflow-hidden` (patrón del arreglo de scroll móvil).

- [ ] **Step 1: Pruebas que fallan** (con `CalendarioService` simulado): `por_defecto_en_celular_arranca_en_dia` (forzando el ancho con un método inyectable `anchoVentana()`), `carga_eventos_de_los_calendarios_seleccionados_y_los_pasa_a_la_rejilla`, `elegir_un_evento_lo_marca_y_abre_el_detalle`, `sin_calendarios_seleccionados_muestra_el_mensaje_y_no_pide_eventos`, `error_409_muestra_el_mensaje_de_conexion`, `error_generico_ofrece_reintentar_y_reintenta`, `alternar_calendario_guarda_la_seleccion_y_recarga`, `crearEn_abre_el_dialogo_con_esa_fecha`.
- [ ] **Step 2: Ejecutar** `--include='**/calendario.component.spec.ts'` → FAIL.
- [ ] **Step 3: Reescribir** `calendario.component.{ts,html}` conservando la lógica de carga existente; hojas inferiores con `@if` + clases Tailwind (sin CDK nuevo).
- [ ] **Step 4: Ejecutar** → PASS, y `--include='**/calendario/**/*.spec.ts'` completo → PASS.
- [ ] **Step 5: Commit:** `Calendario: pantalla nueva con semana en horas, agenda, detalle y celular`.

### Task 6: Verificación de diseño y cierre de la Fase 1

**Files:**
- Create: `src/app/modules/admin/calendario/calendario.layout.spec.ts` (contrato de clases, como `quotes-list.scroll-movil.spec.ts`)

- [ ] **Step 1: Prueba** `la_raiz_hace_scroll_en_celular_y_solo_se_recorta_desde_sm` (raíz con `overflow-y-auto` y `sm:overflow-hidden`, sin `overflow-hidden` a secas) y `ningun_ancestro_del_contenido_es_flex_auto_sin_prefijo` (mismo recorrido que en Cotizaciones). Ejecutar → PASS.
- [ ] **Step 2: Medición real:** volcar el HTML renderizado de la pantalla, compilar Tailwind con `npx tailwindcss -c tailwind.config.js -i in.css --content <html>` y medir en Chrome (`--headless=new --window-size=390,640 --dump-dom`, ancho efectivo 500) que a) la raíz hace scroll y alcanza el final del día, b) la rejilla tiene 24 × 56 px de alto y los eventos quedan dentro, c) a 1400 px el detalle es columna fija. Anotar resultados en el mensaje del commit. (Solo scratchpad; sin capturas de pantalla.)
- [ ] **Step 3: Suite completa** `npx ng test --watch=false --browsers=ChromeHeadless` → todo verde; `npx ng build` sin errores.
- [ ] **Step 4: Commit** de la prueba. `graphify update .` desde la raíz del front. No subir.

### Task 7: API — asistentes y descripción (Fase 2)

**Files (repo `jr_api`):**
- Modify: `jr_api/DTOs/MiCalendarioDtos.cs`, `jr_api/Services/MiCalendarioService.cs`
- Create: `jr_api.Tests/Calendario/MiCalendarioMapeoTests.cs`

**Interfaces:**
- Produces: `public record AsistenteDto(string? Nombre, string? Correo, string Estatus);` y en `EventoGoogleDto` dos parámetros finales opcionales: `string? Descripcion = null, List<AsistenteDto>? Asistentes = null`. `public static EventoGoogleDto? MiCalendarioService.MapearEvento(JsonElement ev, string calendarioId, string color)` (extraído del `foreach` de `ListarEventosAsync`; devuelve `null` si está cancelado o sin fecha de inicio). `Estatus` toma `responseStatus` de Google (`accepted|declined|tentative|needsAction`, por omisión `needsAction`); `Nombre` = `displayName`; `Correo` = `email`; se omiten los asistentes con `resource: true` (salas) y se limita a 50.

- [ ] **Step 1: Pruebas que fallan** en `MiCalendarioMapeoTests`: `mapea_descripcion_y_asistentes`, `evento_sin_attendees_ni_description_devuelve_nulos`, `omite_salas_y_limita_a_50`, `responseStatus_ausente_es_needsAction`, `evento_cancelado_devuelve_null`, `todo_el_dia_conserva_EsTodoElDia`, `los_campos_existentes_no_cambian` (título por omisión «(Sin título)», ubicación, enlace, color).
- [ ] **Step 2: Ejecutar** `dotnet test jr_api.Tests --filter MiCalendarioMapeoTests` → FAIL (compilación).
- [ ] **Step 3: Implementar** el DTO, `MapearEvento` y que `ListarEventosAsync` lo use (sin cambiar la URL ni el rango).
- [ ] **Step 4: Ejecutar** el filtro y luego la suite completa del API → PASS.
- [ ] **Step 5: Commit** en `main` local del API: `Calendario: asistentes y descripción del evento (campos opcionales)`. No subir; el contenedor lo reconstruye el usuario.

### Task 8: Front — personas, filtro y choques (Fase 2)

**Files:**
- Modify: `calendario.service.ts` (`EventoGoogle` gana `descripcion?: string | null; asistentes?: AsistenteGoogle[] | null` y `export interface AsistenteGoogle { nombre: string | null; correo: string | null; estatus: string }`), `calendario.utils.ts`, `calendario-detalle`, `calendario-lateral`, `calendario.component`, y sus specs.

**Interfaces:**
- Produces: `choquesDe(evento: EventoGoogle, delDia: EventoGoogle[]): { otro: EventoGoogle; personas: string[] } | null` (evento con hora que se traslapa con otro del día y comparte al menos un asistente por correo, sin distinguir mayúsculas), `personasDe(eventos: EventoGoogle[]): { correo: string; nombre: string }[]` (únicas, ordenadas por nombre). `calendario-lateral` gana `@Input() personas`, `@Input() personasOcultas: Set<string>`, `@Output() alternarPersona = new EventEmitter<string>()` (sección «Personas»); el contenedor filtra eventos cuyos asistentes estén todos ocultos (sin asistentes → siempre visibles). El detalle muestra descripción y chips de personas con estatus, y el aviso «<Nombre> ya tiene «<título>» a esa hora.» cuando `choquesDe` no es null.

- [ ] **Step 1: Pruebas que fallan** (utils y componentes): `choquesDe_detecta_traslape_con_persona_en_comun`, `choquesDe_ignora_traslape_sin_persona_en_comun`, `choquesDe_null_para_eventos_sin_asistentes`, `personasDe_unicas_y_ordenadas`, `detalle_sin_asistentes_ni_descripcion_no_muestra_esos_bloques`, `detalle_muestra_aviso_de_choque_con_nombre`, `filtro_de_personas_oculta_solo_eventos_cuyos_asistentes_estan_todos_ocultos`.
- [ ] **Step 2: Ejecutar** los specs afectados → FAIL.
- [ ] **Step 3: Implementar** lo anterior; los campos nuevos son opcionales para que el front funcione contra el API viejo.
- [ ] **Step 4: Ejecutar** specs afectados y suite completa del front + `ng build` → PASS.
- [ ] **Step 5: Commit:** `Calendario: personas, filtro por persona y aviso de choque`; `graphify update .`. No subir.
