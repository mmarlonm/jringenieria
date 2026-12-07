# Chat del equipo: stickers y GIFs

Fecha: 2026-12-07 · Estado: pendiente de aprobación · Enfoque elegido por el dueño: **1 + 3** (paquete propio + «Mis stickers»).

## Intención

El equipo pidió poder mandar stickers y GIFs en el chat. Se descartó la búsqueda en servicios externos (Tenor cerró su API el 30-jun-2026; GIPHY pide cuenta, aprobación y saca las búsquedas de la empresa). Todo vive en nuestro servidor.

## Objetivos

1. Botón 😊 junto a «Adjuntar» que abre un panel con dos pestañas: **Paquete JR** (lo ven todos) y **Mis stickers** (solo los míos).
2. Un clic en un sticker lo manda: se ve grande y sin globo, y los GIF se mueven.
3. **Guardar como sticker**: en el menú de un mensaje con imagen o GIF (mío o de otro) y con un botón «Subir» en «Mis stickers».
4. **Quitar** un sticker de «Mis stickers». Un admin puede subir al Paquete JR y quitar de él.
5. El Paquete JR trae de inicio ~12 stickers de trabajo hechos para JR (p. ej. «¡Listo!», «Gracias», «Revisando», «En camino», «Autorizado», «Urgente», «Buen trabajo», «Va», «Llamada», «En junta», «Enviado», «Ok»).

## No objetivos

- Búsqueda de GIFs en internet (GIPHY/Klipy). Se puede agregar después encima del mismo panel.
- Crear tareas desde el chat (el dueño lo pidió omitir).
- Stickers en la app móvil.
- Ordenar, renombrar o agrupar stickers; límites por persona.

## Anti-objetivos

- Que una imagen subida como sticker pueda ejecutar código: **no se aceptan SVG subidos**, solo PNG, JPG, GIF y WebP (se revisa la firma del archivo, no solo la extensión). Los SVG del paquete inicial son nuestros y van dentro del front.
- Que un sticker ya enviado se rompa porque alguien lo quitó de su colección: quitar solo borra el renglón, el archivo se queda.
- Que alguien vea los stickers personales de otro: «Mis stickers» solo los lista y descarga su dueño; lo enviado lo ven los miembros del chat, como cualquier archivo.

## Restricciones

- Angular 18 standalone + Fuse + Tailwind; API .NET 8 + EF Core 8 + SignalR (el chat ya emite por hub).
- Los archivos protegidos se descargan como blob por `HttpClient` (con token), nunca por `src` directo ([[authorize-rompe-descargas-por-url]]).
- Migración EF limpia de lo ajeno (Encuestas, Minutas, Leads, semilla del Checador).
- API primero, luego front. Los clientes viejos del front ignoran un tipo de mensaje que no conocen.

## Enfoques (decidido)

| | Qué es | Por qué sí / no |
|---|---|---|
| **1 + 3 (elegido)** | Paquete JR + «Mis stickers», todo en nuestro servidor | Sin dependencias, sin datos fuera, apto para el trabajo |
| 2. Búsqueda GIPHY | Buscador externo | Cuenta y aprobación de GIPHY, búsquedas fuera de la empresa |

## Diseño

### Datos (API)

- Tabla nueva **`ChatStickers`**: `Id`, `UsuarioId` (null = Paquete JR), `Nombre`, `Ruta` (`Chat/Stickers/{guid}.{ext}` bajo `RutaArchivos`), `Tipo` (content-type), `Tamano`, `CreadoEn`. Índice por `UsuarioId`.
- Mensaje nuevo con `Tipo = "sticker"`:
  - de un sticker subido: copia `ArchivoRuta`, `ArchivoTipo`, `ArchivoTamano` y `ArchivoNombre` del sticker (el mensaje no depende del renglón del sticker);
  - del paquete inicial del front: sin archivo y `Contenido = "base:{clave}"`.
- La vista previa de la conversación dice «Sticker» (o «GIF» si es `image/gif`).

### Rutas (API, todas con sesión)

- `GET  api/chat/stickers` → `{ paquete: [...], mios: [...] }` (id, nombre, tipo).
- `GET  api/chat/stickers/{id}/imagen` → bytes; Paquete JR para cualquiera, personal solo para su dueño.
- `POST api/chat/stickers` (multipart, `paquete=true|false`) → subir; `paquete=true` solo admin (rol cuyo nombre contiene «admin», como en Minutas). Máx. 8 MB.
- `POST api/chat/stickers/desde-mensaje/{mensajeId}` → guarda en «Mis stickers» la imagen/GIF de un mensaje de un chat del que soy miembro.
- `DELETE api/chat/stickers/{id}` → dueño, o admin si es del Paquete JR.
- `POST api/chat/conversaciones/{chatId}/sticker` con `{ stickerId }` o `{ base: "listo" }` → publica el mensaje (mismo camino que texto/archivo: hub, no leídos, vista previa).
- La descarga de archivo de mensaje existente acepta también `Tipo = "sticker"`.

### Front (`src/app/modules/admin/chat/`)

- `stickers-panel` (presentacional): pestañas, rejilla de miniaturas (cargadas como blob y guardadas en memoria mientras dure la sesión), botón Subir, quitar con confirmación, vacío con invitación («Guarda una imagen del chat o sube la tuya»).
- `conversacion`: botón 😊 abre el panel (menú flotante en escritorio, hoja inferior en celular); mensajes `sticker` sin globo, máx. 160 px; menú del mensaje con «Guardar como sticker» en imágenes/GIF.
- `chat-api.service`: las rutas de arriba.
- Paquete inicial: SVG en `src/assets/stickers/` + lista con clave y nombre.

## Pruebas

- API: validar tipo por firma (PNG/JPG/GIF/WebP sí; SVG, ejecutable renombrado no), permisos (personal ajeno → 404, paquete por no admin → 403), enviar sticker (mensaje con los datos del archivo, sin depender del renglón), guardar desde mensaje de chat ajeno → 403, quitar no borra el archivo, migración aislada verificada.
- Front: el panel lista y envía, el mensaje sticker se pinta sin globo, guardar desde el menú, el admin ve «Subir al Paquete JR».

## Lo que queda al constructor

Dibujo exacto de los 12 stickers iniciales, tamaños de la rejilla, animación del panel, textos de confirmación, nombre de los componentes.

## Mis llamadas (revísalas)

- Los 12 stickers iniciales los dibujo yo (SVG con el estilo de la app); ustedes suben GIFs y fotos al Paquete JR.
- Admin = rol cuyo nombre contiene «admin» (mismo criterio que Minutas).
- Tamaño máximo 8 MB por sticker; solo PNG, JPG, GIF, WebP.
- Quitar un sticker no borra el archivo para no romper los ya enviados.
