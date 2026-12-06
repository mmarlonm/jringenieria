import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from 'environments/environment';
import { Observable } from 'rxjs';
import { ChatContacto, ChatConversacion, ChatMensaje, ChatMiembro, ChatPendiente, ChatPendienteCrear } from './chat.types';

/** Rutas de `api/Chat`. El usuario lo toma el servidor de la sesión: aquí nunca se manda. */
@Injectable({ providedIn: 'root' })
export class ChatApiService {
    private _http = inject(HttpClient);
    private _url = `${environment.apiUrl}/Chat`;

    conversaciones(): Observable<ChatConversacion[]> {
        return this._http.get<ChatConversacion[]>(`${this._url}/conversaciones`);
    }

    contactos(): Observable<ChatContacto[]> {
        return this._http.get<ChatContacto[]>(`${this._url}/contactos`);
    }

    directo(usuarioId: number): Observable<ChatConversacion> {
        return this._http.post<ChatConversacion>(`${this._url}/directo`, { usuarioId });
    }

    crearGrupo(nombre: string, miembros: number[]): Observable<ChatConversacion> {
        return this._http.post<ChatConversacion>(`${this._url}/grupos`, { nombre, miembros });
    }

    renombrar(id: number, nombre: string): Observable<void> {
        return this._http.put<void>(`${this._url}/${id}`, { nombre });
    }

    miembros(id: number): Observable<ChatMiembro[]> {
        return this._http.get<ChatMiembro[]>(`${this._url}/${id}/miembros`);
    }

    agregarMiembros(id: number, usuarioIds: number[]): Observable<void> {
        return this._http.post<void>(`${this._url}/${id}/miembros`, { usuarioIds });
    }

    quitarMiembro(id: number, usuarioId: number): Observable<void> {
        return this._http.delete<void>(`${this._url}/${id}/miembros/${usuarioId}`);
    }

    mensajes(id: number, antesDe?: number, cantidad = 50): Observable<ChatMensaje[]> {
        let params = new HttpParams().set('cantidad', cantidad);
        if (antesDe != null) params = params.set('antesDe', antesDe);
        return this._http.get<ChatMensaje[]>(`${this._url}/${id}/mensajes`, { params });
    }

    enviar(id: number, contenido: string): Observable<ChatMensaje> {
        return this._http.post<ChatMensaje>(`${this._url}/${id}/mensajes`, { contenido });
    }

    enviarArchivo(id: number, archivo: File, texto?: string): Observable<ChatMensaje> {
        const datos = new FormData();
        datos.append('archivo', archivo, archivo.name);
        if (texto) datos.append('texto', texto);
        return this._http.post<ChatMensaje>(`${this._url}/${id}/archivos`, datos);
    }

    /** El archivo se baja como blob con la sesión puesta (la ruta exige sesión: nunca como `src`/`href`). */
    descargar(mensajeId: number): Observable<Blob> {
        return this._http.get(`${this._url}/archivos/${mensajeId}`, { responseType: 'blob' });
    }

    leido(id: number, hastaMensajeId: number): Observable<void> {
        return this._http.post<void>(`${this._url}/${id}/leido`, { hastaMensajeId });
    }

    silenciar(id: number, silenciado: boolean): Observable<void> {
        return this._http.put<void>(`${this._url}/${id}/silenciar`, { silenciado });
    }

    pendientes(id: number): Observable<ChatPendiente[]> {
        return this._http.get<ChatPendiente[]>(`${this._url}/${id}/pendientes`);
    }

    misPendientes(): Observable<ChatPendiente[]> {
        return this._http.get<ChatPendiente[]>(`${this._url}/mis-pendientes`);
    }

    crearPendiente(id: number, dto: ChatPendienteCrear): Observable<ChatPendiente> {
        return this._http.post<ChatPendiente>(`${this._url}/${id}/pendientes`, dto);
    }

    cambiarPendiente(pendienteId: number, hecho: boolean): Observable<ChatPendiente> {
        return this._http.put<ChatPendiente>(`${this._url}/pendientes/${pendienteId}`, { hecho });
    }
}
