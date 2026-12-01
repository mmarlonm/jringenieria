import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'environments/environment';

/** Carpetas predeterminadas del apartado SSMA (el API las declara; esta es la copia de respaldo si aún no las manda). */
export const SSMA_NOMBRE_APARTADO = 'SSMA';
export const SSMA_SUBCARPETA_INCIDENTES = 'Registro de incidentes';

export interface SsmaCatalogos {
    tipos: string[];
    gravedades: string[];
    estatus: string[];
}

export interface SsmaIncidenteResumen {
    id: number;
    idSeguimiento: number;
    /** UTC con Z */
    fecha: string;
    titulo: string;
    tipo: string;
    gravedad: string;
    estatus: string;
    tieneSolucion: boolean;
    totalArchivos: number;
    creadoPorUsuarioId: number;
    creadoPorNombre?: string | null;
    fechaRegistro: string;
}

export interface SsmaIncidenteArchivo {
    id: number;
    nombreOriginal: string;
    tamanoBytes: number;
    contentType: string;
    comentario?: string | null;
    subidoPorNombre?: string | null;
    fechaSubida: string;
}

export interface SsmaIncidenteDetalle extends Omit<SsmaIncidenteResumen, 'totalArchivos'> {
    totalArchivos?: number;
    descripcion: string;
    causa?: string | null;
    solucionAplicada?: string | null;
    actualizadoPorNombre?: string | null;
    fechaActualizacion?: string | null;
    archivos: SsmaIncidenteArchivo[];
}

export interface SsmaIncidenteGuardar {
    fecha: string;
    titulo: string;
    tipo: string;
    gravedad: string;
    estatus: string;
    descripcion: string;
    causa?: string | null;
    solucionAplicada?: string | null;
}

export interface SsmaIncidentesPagina {
    total: number;
    items: SsmaIncidenteResumen[];
}

export interface SsmaCasoParecido {
    id: number;
    idSeguimiento: number;
    proyecto: string;
    fecha: string;
    titulo: string;
    tipo: string;
    gravedad: string;
    descripcion: string;
    solucionAplicada: string;
    puntaje: number;
}

@Injectable({ providedIn: 'root' })
export class SsmaService {
    private readonly base = `${environment.apiUrl}/SeguimientoEjecucion`;

    constructor(private _http: HttpClient) {}

    catalogos(): Observable<SsmaCatalogos> {
        return this._http.get<SsmaCatalogos>(`${this.base}/ssma/catalogos`);
    }

    listar(idSeguimiento: number, filtros: { estatus?: string; texto?: string; page?: number; size?: number } = {}): Observable<SsmaIncidentesPagina> {
        let params = new HttpParams().set('page', String(filtros.page ?? 1)).set('size', String(filtros.size ?? 20));
        if (filtros.estatus) params = params.set('estatus', filtros.estatus);
        if (filtros.texto) params = params.set('texto', filtros.texto);
        return this._http.get<SsmaIncidentesPagina>(`${this.base}/${idSeguimiento}/ssma/incidentes`, { params });
    }

    obtener(idSeguimiento: number, id: number): Observable<SsmaIncidenteDetalle> {
        return this._http.get<SsmaIncidenteDetalle>(`${this.base}/${idSeguimiento}/ssma/incidentes/${id}`);
    }

    crear(idSeguimiento: number, dto: SsmaIncidenteGuardar): Observable<SsmaIncidenteDetalle> {
        return this._http.post<SsmaIncidenteDetalle>(`${this.base}/${idSeguimiento}/ssma/incidentes`, dto);
    }

    actualizar(idSeguimiento: number, id: number, dto: SsmaIncidenteGuardar): Observable<SsmaIncidenteDetalle> {
        return this._http.put<SsmaIncidenteDetalle>(`${this.base}/${idSeguimiento}/ssma/incidentes/${id}`, dto);
    }

    darDeBaja(idSeguimiento: number, id: number, motivo: string): Observable<void> {
        return this._http.delete<void>(`${this.base}/${idSeguimiento}/ssma/incidentes/${id}`, { params: new HttpParams().set('motivo', motivo) });
    }

    subirArchivo(idSeguimiento: number, id: number, archivo: File, comentario?: string): Observable<SsmaIncidenteArchivo> {
        const form = new FormData();
        form.append('archivo', archivo, archivo.name);
        if (comentario) form.append('comentario', comentario);
        return this._http.post<SsmaIncidenteArchivo>(`${this.base}/${idSeguimiento}/ssma/incidentes/${id}/archivos`, form);
    }

    /** Descarga con la sesión (blob por HttpClient): un enlace directo iría sin token y daría 401. */
    descargarArchivo(idSeguimiento: number, id: number, archivoId: number): Observable<Blob> {
        return this._http.get(`${this.base}/${idSeguimiento}/ssma/incidentes/${id}/archivos/${archivoId}/descargar`, { responseType: 'blob' });
    }

    darDeBajaArchivo(idSeguimiento: number, id: number, archivoId: number, motivo: string): Observable<void> {
        return this._http.delete<void>(`${this.base}/${idSeguimiento}/ssma/incidentes/${id}/archivos/${archivoId}`, {
            params: new HttpParams().set('motivo', motivo)
        });
    }

    /** Incidentes de cualquier proyecto con una solución aplicada, parecidos al texto dado. */
    similares(texto: string, max = 5): Observable<SsmaCasoParecido[]> {
        return this._http.get<SsmaCasoParecido[]>(`${this.base}/ssma/incidentes/similares`, {
            params: new HttpParams().set('texto', texto).set('max', String(max))
        });
    }
}
