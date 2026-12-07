# Stickers y GIFs en el chat · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mandar stickers y GIFs en el chat del equipo desde un Paquete JR común y una colección personal «Mis stickers».

**Architecture:** API: tabla `ChatStickers` + `ChatStickersService` (colección, archivos en `RutaArchivos/Chat/Stickers`) y un tipo de mensaje `sticker` que copia los datos del archivo al mensaje (o `Contenido = "base:{clave}"` para los SVG del front). Front: `stickers-panel` presentacional + integración en `conversacion` (botón 😊, pintado sin globo, «Guardar como sticker»).

**Tech Stack:** .NET 8, EF Core 8, xUnit + InMemory; Angular 18 standalone, Angular Material, Tailwind, Karma/Jasmine.

**Spec:** `docs/superpowers/specs/2026-12-07-chat-stickers-gifs-design.md`

## Global Constraints

- Repos: API `G:\dev\jr\jr_api` (rama `main`), front `G:\dev\jr\jringenieria` (rama `main`). Commit por ruta; hay cambios ajenos sin commit (`ISyncCotizacionRemote.cs` en el API; pedidos-list, requerimientos.component.html, quotes-details, permisos-especiales en el front): no se tocan.
- Node: `export PATH="/c/Users/chiva/AppData/Local/nvm/v22.23.3:$PATH"`; nunca `nvm use`.
- Tipos aceptados para subir: solo `image/png`, `image/jpeg`, `image/gif`, `image/webp`, decididos por la **firma** del archivo; SVG subido se rechaza. Máximo **8 MB** (`8 * 1024 * 1024`).
- Admin = algún rol del usuario cuyo `NombreRol` contiene «admin» (sin distinguir mayúsculas), como `MinutasService.EsAdminAsync`.
- Quitar un sticker borra el renglón, **no** el archivo.
- Descargas protegidas: siempre blob por `HttpClient`, nunca `src` con URL del API.
- Clave de sticker base: `^[a-z0-9-]{1,40}$`; el front la pinta como `assets/stickers/{clave}.svg` (ruta relativa, sin `/` inicial, por GitHub Pages).
- Vista previa de conversación: «Sticker», o «GIF» si `ArchivoTipo == "image/gif"`.
- Tras cambiar código: `graphify update .` en el repo tocado. No push ni despliegue sin permiso.

## Review Focus

- Un `.exe` o `.svg` renombrado a `.png` → 400 «Solo imágenes PNG, JPG, GIF o WebP.» (prueba en Task 2).
- Alguien pide la imagen o quita un sticker personal de otro → 404, sin revelar que existe (Task 2).
- Guardar como sticker un archivo PDF del chat o de un chat donde no soy miembro → 400 / 403 (Task 2).
- `base` con `../` o mayúsculas al enviar → 400; el front nunca arma una ruta con eso (Task 3).
- Se quita un sticker ya enviado → el mensaje sigue descargándose (Task 3).

---

### Task 1: Modelo `ChatSticker` y migración

**Files:**
- Create: `jr_api/Models/ChatSticker.cs`
- Modify: `jr_api/Data/ApplicationDbContext.cs` (DbSet + `entity.ToTable("ChatStickers")` junto a `ChatPendientes`, ~línea 333)
- Create: `jr_api/Migrations/<ts>_ChatStickers.cs`, `.Designer.cs`; Modify: `ApplicationDbContextModelSnapshot.cs`
- Test: `jr_api.Tests/Chat/ChatModeloTests.cs`

**Interfaces:**
- Produces: `class ChatSticker { int Id; int? UsuarioId; string Nombre (max 200); string Ruta (max 300); string Tipo (max 50); long Tamano; DateTime CreadoEn }`, `DbSet<ChatSticker> ChatStickers`, índice en `UsuarioId`, sin FK (como ChatPendientes hacia usuarios no hace falta borrar en cascada).

- [ ] **Step 1:** Prueba `ChatStickers_se_guarda_y_lee_con_y_sin_dueno` en `ChatModeloTests.cs`: guarda uno con `UsuarioId = null` y otro con `UsuarioId = Ana`, los lee y compara `Nombre`, `Ruta`, `Tipo`, `Tamano`.
- [ ] **Step 2:** `dotnet test --filter ChatStickers_se_guarda` → FAIL (no compila).
- [ ] **Step 3:** Crear modelo, DbSet y configuración.
- [ ] **Step 4:** Prueba → PASS.
- [ ] **Step 5:** Migración aislada siguiendo la memoria «migraciones-ef-arrastran-lo-ajeno»: `git add` lo legítimo, respaldar snapshot, `dotnet ef migrations add ChatStickers --context ApplicationDbContext`, reescribir la migración a mano solo con `CreateTable ChatStickers` + `CreateIndex IX_ChatStickers_UsuarioId` (y su `Down`), Designer = Designer anterior renombrado + bloque de `ChatSticker`, snapshot = respaldo + bloque. Verificar con migración de prueba `ZZPrueba`: no debe mencionar `ChatSticker`; borrarla a mano y restaurar el snapshot.
- [ ] **Step 6:** `dotnet ef migrations script <anterior> <nueva> --context ApplicationDbContext` muestra solo `CREATE TABLE [ChatStickers]` y su índice.
- [ ] **Step 7:** Commit `Chat: tabla ChatStickers`.

### Task 2: Colección de stickers (`ChatStickersService`)

**Files:**
- Create: `jr_api/Services/ChatEquipo/ChatStickersService.cs`
- Modify: `jr_api/DTOs/ChatEquipo/` (archivo de DTOs del chat): `ChatStickerDto`, `ChatStickersDto`
- Test: `jr_api.Tests/Chat/ChatStickersServiceTests.cs` (mismo arranque que `ChatArchivosServiceTests`: carpeta temporal como `RutaArchivos`; agregar un rol «Administrador» a Caro para las pruebas de admin)

**Interfaces:**
- Consumes: `ChatSticker`, `ChatAcceso.MiembroAsync(db, chatId, yo)`, `RutaSegura.Dentro(raiz, partes...)`.
- Produces:
  - `record/clase ChatStickerDto { int Id; string Nombre; string Tipo; bool EsPaquete }`
  - `ChatStickersDto { List<ChatStickerDto> Paquete; List<ChatStickerDto> Mios; bool PuedoEditarPaquete }`
  - `ChatStickersService(ApplicationDbContext db, IChatEmisor emisor, IConfiguration config)`
  - `const long TamanoMaximo = 8 * 1024 * 1024`
  - `static string? TipoPorFirma(ReadOnlySpan<byte> cabecera)` → `image/png` (`89 50 4E 47`), `image/jpeg` (`FF D8 FF`), `image/gif` (`GIF87a`/`GIF89a`), `image/webp` (`RIFF` + bytes 8–11 `WEBP`), si no `null`
  - `Task<ChatStickersDto> ListarAsync(int yo)` — paquete y míos por `CreadoEn` descendente
  - `Task<(byte[] Bytes, string Tipo)> ImagenAsync(int yo, int id)`
  - `Task<ChatStickerDto> SubirAsync(int yo, IFormFile archivo, bool paquete)` — guarda en `Chat/Stickers/{guid:N}.{png|jpg|gif|webp}`; `Nombre` = nombre original limpio (sin carpetas, máx. 200)
  - `Task<ChatStickerDto> GuardarDesdeMensajeAsync(int yo, int mensajeId)` — copia el archivo del mensaje (tipo `archivo` o `sticker`) a la carpeta de stickers como personal
  - `Task QuitarAsync(int yo, int id)`
  - `private Task<bool> EsAdminAsync(int yo)`

- [ ] **Step 1: Pruebas que fallan**, una por regla:
  - `TipoPorFirma_reconoce_png_jpg_gif_webp_y_rechaza_svg_y_texto` (bytes de cada firma; `"<svg"` y `"MZ"` → null)
  - `Subir_personal_lo_guarda_y_lo_lista_en_Mios` (`ListarAsync(Ana).Mios` tiene 1; `Paquete` vacío; el archivo existe bajo `Chat/Stickers`)
  - `Subir_al_paquete_sin_ser_admin_da_403` / `Subir_al_paquete_siendo_admin_lo_ven_todos` (`ListarAsync(Beto).Paquete` tiene 1; `ListarAsync(Caro).PuedoEditarPaquete == true`, Beto `false`)
  - `Subir_un_svg_o_un_exe_renombrado_da_400` (mensaje exacto «Solo imágenes PNG, JPG, GIF o WebP.»)
  - `Subir_mas_de_8MB_da_400`
  - `Imagen_de_sticker_personal_ajeno_da_404` / `Imagen_del_paquete_la_ve_cualquiera`
  - `Guardar_desde_mensaje_de_imagen_lo_agrega_a_Mios` (mensaje enviado con `ChatArchivosService.EnviarAsync` con bytes PNG)
  - `Guardar_desde_mensaje_pdf_da_400` / `Guardar_desde_mensaje_de_chat_ajeno_da_403`
  - `Quitar_propio_borra_el_renglon_pero_no_el_archivo` / `Quitar_personal_ajeno_da_404` / `Quitar_del_paquete_sin_ser_admin_da_403`
- [ ] **Step 2:** `dotnet test --filter ChatStickersServiceTests` → FAIL.
- [ ] **Step 3:** Implementar el servicio (errores con `ChatException(código, mensaje)` como el resto del chat). Registrar `AddScoped<ChatStickersService>()` en `Program.cs` junto a `ChatArchivosService` (línea ~164).
- [ ] **Step 4:** Pruebas → PASS.
- [ ] **Step 5:** Commit `Chat: colección de stickers (paquete JR y míos)`.

### Task 3: Enviar sticker como mensaje

**Files:**
- Modify: `jr_api/Services/ChatEquipo/ChatStickersService.cs`, `ChatAcceso.cs` (`ADto`), `ChatService.cs` (vista previa, buscar `📎`), `ChatArchivosService.cs` (`DescargarAsync`)
- Modify: DTOs del chat: `ChatEnviarStickerDto { int? StickerId; string? Base }`
- Test: `jr_api.Tests/Chat/ChatStickersServiceTests.cs`

**Interfaces:**
- Produces: `Task<ChatMensajeDto> EnviarAsync(int yo, int chatId, ChatEnviarStickerDto dto)` en `ChatStickersService`; publica con `new ChatService(_db, _emisor).PublicarAsync(mio, m)` como `ChatArchivosService`.
- Mensaje: `Tipo = "sticker"`; con `StickerId` → `Contenido = ""`, `ArchivoNombre/Ruta/Tipo/Tamano` copiados del sticker; con `Base` → `Contenido = "base:{clave}"`, sin archivo. Exactamente uno de los dos, si no 400.
- `ChatAcceso.ADto`: `Archivo` también para `Tipo == "sticker"` con `ArchivoNombre != null`.
- `DescargarAsync`: acepta `Tipo == "archivo" || Tipo == "sticker"`.

- [ ] **Step 1: Pruebas que fallan:**
  - `Enviar_sticker_subido_publica_mensaje_con_el_archivo_y_avisa` (`m.Tipo == "sticker"`, `m.Archivo.Tipo == "image/gif"`, el emisor falso recibió el mensaje)
  - `Enviar_sticker_base_guarda_la_clave` (`m.Contenido == "base:listo"`, `m.Archivo == null`)
  - `Enviar_base_invalida_da_400` (`"../x"`, `"Listo"`, `""`) / `Enviar_sin_sticker_ni_base_o_con_ambos_da_400`
  - `Enviar_sticker_personal_ajeno_da_404`
  - `Sticker_quitado_despues_de_enviado_se_sigue_descargando` (`ChatArchivosService.DescargarAsync` devuelve los bytes)
  - `Vista_previa_dice_GIF_o_Sticker` (`ConversacionesAsync(Beto)` → `UltimoMensaje == "GIF"`; con PNG → `"Sticker"`)
- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS y suite completa del API verde (`dotnet test`).
- [ ] **Step 5:** Commit `Chat: enviar stickers y GIFs`.

### Task 4: Rutas del API

**Files:**
- Modify: `jr_api/Controllers/ChatController.cs` (constructor recibe `ChatStickersService`; usar `Con(...)`)
- Test: `jr_api.Tests/Chat/ChatControllerTests.cs` (actualizar la construcción del controlador)

**Interfaces (todas con sesión, como el resto del controlador):**
- `GET  api/chat/stickers` → `ChatStickersDto`
- `GET  api/chat/stickers/{id:int}/imagen` → `File(bytes, tipo)`
- `POST api/chat/stickers` multipart `archivo` + `[FromForm] bool paquete` con `[RequestSizeLimit(9 * 1024 * 1024)]` → `ChatStickerDto`
- `POST api/chat/stickers/desde-mensaje/{mensajeId:int}` → `ChatStickerDto`
- `DELETE api/chat/stickers/{id:int}` → 204
- `POST api/chat/{id:int}/sticker` body `ChatEnviarStickerDto` → `ChatMensajeDto`

- [ ] **Step 1:** Prueba `Stickers_sin_sesion_da_401` y `Enviar_sticker_por_controlador_devuelve_el_mensaje` en `ChatControllerTests`. **Step 2:** FAIL. **Step 3:** rutas. **Step 4:** PASS + suite completa.
- [ ] **Step 5:** Commit `Chat: rutas de stickers`; `graphify update .`.

### Task 5: Front · tipos, API y paquete inicial

**Files:**
- Modify: `src/app/modules/admin/chat/chat.types.ts`, `chat-api.service.ts`, `chat.store.ts`
- Create: `src/app/modules/admin/chat/stickers-base.ts`, `src/assets/stickers/*.svg` (12)
- Test: `chat-api.service` no tiene spec: probar en `chat.store.spec.ts`

**Interfaces:**
- `ChatMensaje.tipo: 'texto' | 'archivo' | 'sistema' | 'sticker'`
- `interface ChatSticker { id: number; nombre: string; tipo: string; esPaquete: boolean }`
- `interface ChatStickers { paquete: ChatSticker[]; mios: ChatSticker[]; puedoEditarPaquete: boolean }`
- `ChatApiService`: `stickers(): Observable<ChatStickers>`, `imagenSticker(id): Observable<Blob>`, `subirSticker(archivo: File, paquete: boolean): Observable<ChatSticker>`, `guardarStickerDesdeMensaje(mensajeId): Observable<ChatSticker>`, `quitarSticker(id): Observable<void>`, `enviarSticker(chatId, dto: { stickerId?: number; base?: string }): Observable<ChatMensaje>`
- `ChatStore.enviarSticker(chatId, dto)` → igual que `enviarArchivo`: `tap(m => this.alLlegarMensaje(m))`
- `export const STICKERS_BASE: ReadonlyArray<{ clave: string; nombre: string }>` con: `listo` ¡Listo!, `gracias` Gracias, `revisando` Revisando, `en-camino` En camino, `autorizado` Autorizado, `urgente` Urgente, `buen-trabajo` Buen trabajo, `va` Va, `llamada` Llamada, `en-junta` En junta, `enviado` Enviado, `ok` Ok; `export function claveBase(contenido: string): string | null` (`"base:listo"` → `"listo"`, valida el patrón)
- SVG: 160×160, sin scripts ni referencias externas, fondo transparente, texto grande en español y un ícono simple; colores de la paleta de la app (primario `#2596be`, ámbar para «Urgente», verde para «Autorizado»/«Listo»).

- [ ] **Step 1:** Pruebas en `chat.store.spec.ts`: `enviarSticker_agrega_el_mensaje_a_la_conversacion`; en un spec nuevo `stickers-base.spec.ts`: `claveBase_acepta_solo_claves_del_patron` (`"base:listo"`→`"listo"`, `"base:../x"`→null, `"hola"`→null) y `cada_sticker_base_tiene_su_svg` (verifica con `fetch('assets/stickers/'+clave+'.svg')` no es posible en Karma: en su lugar, prueba que las 12 claves cumplen el patrón y son únicas; la existencia de los archivos se revisa en el Step 4 con `ls`).
- [ ] **Step 2:** FAIL. **Step 3:** implementar y dibujar los SVG. **Step 4:** PASS; `ls src/assets/stickers | wc -l` = 12; `grep -l "<script\|href=\"http" src/assets/stickers/*.svg` vacío.
- [ ] **Step 5:** Commit `Chat: tipos y paquete inicial de stickers`.

### Task 6: Front · `stickers-panel`

**Files:**
- Create: `src/app/modules/admin/chat/stickers-panel/stickers-panel.component.{ts,html,spec.ts}`

**Interfaces:**
- Standalone, OnPush. Consume `ChatApiService` directamente (carga al abrir).
- `@Output() elegir = new EventEmitter<{ stickerId?: number; base?: string }>()`
- Estado: `pestana: 'paquete' | 'mios'`, `datos: ChatStickers | null`, `urls: Record<number, string>` (blob, se revocan en `ngOnDestroy`).
- Paquete JR = `STICKERS_BASE` primero (img `assets/stickers/{clave}.svg`) + `datos.paquete`. Botón «Subir al Paquete JR» solo si `puedoEditarPaquete`; «Subir» en Mis stickers siempre. Quitar (✕ al pasar el mouse; en Paquete solo admin y nunca en los base) con confirmación `Swal`. Vacío de Mis stickers: «Guarda una imagen del chat o sube la tuya.» Errores del API: mensaje del `error.mensaje` en un snackbar/Swal como el resto del chat.
- `data-testid`: `stickers-panel`, `pestana-paquete`, `pestana-mios`, `sticker-base-{clave}`, `sticker-{id}`, `stickers-subir`, `stickers-quitar-{id}`, `stickers-vacio`.

- [ ] **Step 1:** Pruebas: `muestra_los_base_y_los_del_paquete`, `clic_en_base_emite_base`, `clic_en_subido_emite_stickerId`, `subir_al_paquete_solo_para_admin`, `mis_stickers_vacio_invita`, `quitar_pide_confirmacion_y_llama_al_api`, `revoca_las_urls_al_destruirse`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `Chat: panel de stickers`.

### Task 7: Front · integración en la conversación

**Files:**
- Modify: `src/app/modules/admin/chat/conversacion/conversacion.component.{ts,html,spec.ts}`

**Interfaces:**
- Consume: `StickersPanelComponent` (`elegir`), `ChatStore.enviarSticker`, `ChatApiService.guardarStickerDesdeMensaje`, `claveBase`.
- Botón 😊 (`aria-label="Stickers"`, `data-testid="chat-stickers"`) entre Adjuntar y el texto; abre el panel encima del cuadro de texto (ancho completo bajo `sm`, 360 px desde `sm`); se cierra al elegir o con Escape/clic fuera.
- Mensaje `sticker`: sin globo ni fondo, `max-h-40` (160 px), hora debajo; base → `assets/stickers/{clave}.svg`; subido → blob por `pedirMiniatura` (ya existente).
- Menú del mensaje: «Guardar como sticker» (`data-testid="guardar-sticker"`) solo si `tipo === 'sticker'` con archivo, o `tipo === 'archivo'` y `archivo.tipo` empieza con `image/`; al terminar, aviso «Guardado en Mis stickers».

- [ ] **Step 1:** Pruebas: `boton_stickers_abre_el_panel`, `elegir_un_sticker_lo_envia_y_cierra_el_panel`, `mensaje_sticker_base_se_pinta_sin_globo_con_su_svg`, `mensaje_sticker_subido_pide_su_imagen`, `guardar_como_sticker_solo_en_imagenes`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS + specs del chat completos (`--include='src/app/modules/admin/chat/**/*.spec.ts'`).
- [ ] **Step 5:** Medir en celular (500 px) con el método de siempre (HTML del spec + Tailwind CLI + Chrome headless): el panel cabe en pantalla y el cuadro de texto sigue visible.
- [ ] **Step 6:** Commit `Chat: stickers en la conversación`; `graphify update .`.
