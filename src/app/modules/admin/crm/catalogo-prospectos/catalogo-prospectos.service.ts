import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'environments/environment';

export interface CatalogoSeguimiento {
    id: number;
    fechaSeguimiento: string;
    usuarioId: number;
    usuarioNombre?: string | null;
    medio: string;
    resultado: string;
    acuerdos?: string | null;
    proximoSeguimiento: string;
    fechaRegistro: string;
}

export interface CatalogoProspecto {
    id: number;
    empresa: string;
    nombreContacto: string;
    puesto?: string | null;
    telefono?: string | null;
    email?: string | null;
    origen: string;
    /** Solo si el origen es «Expo». */
    nombreExpo?: string | null;
    fechaPrimerContacto: string;
    unidadNegocioInteres: string;
    asesorUsuarioId: number;
    asesorNombre?: string | null;
    observaciones?: string | null;
    estatus: 'Activo' | 'Convertido' | 'Descartado' | string;
    motivoDescarte?: string | null;
    ultimoSeguimiento?: string | null;
    proximoSeguimiento: string;
    /** La alarma de 30 días está encendida (sigue activa hasta registrar un contacto). */
    alarmaVencida: boolean;
    /** Días que faltan para el próximo seguimiento; negativo = días de atraso. */
    diasParaSeguimiento: number;
    totalSeguimientos: number;
    leadId?: number | null;
    fechaConversion?: string | null;
    fechaRegistro: string;
}

export interface CatalogoProspectoDetalle extends CatalogoProspecto {
    seguimientos: CatalogoSeguimiento[];
}

export interface CatalogoProspectosPagina {
    items: CatalogoProspecto[];
    total: number;
    page: number;
    size: number;
}

export interface CatalogoProspectosResumen {
    activos: number;
    vencidos: number;
    proximosSieteDias: number;
    convertidos: number;
    descartados: number;
    /** Cuántos prospectos dejó cada expo y cuántos ya son lead (la que más dejó primero). */
    porExpo?: CatalogoExpoConteo[];
}

export interface CatalogoExpoConteo {
    nombreExpo: string;
    total: number;
    convertidos: number;
}

export interface CatalogoProspectosCatalogos {
    origenes: string[];
    unidadesNegocio: string[];
    medios: string[];
    estatus: string[];
    diasEntreSeguimientos: number;
}

export interface CatalogoProspectoGuardar {
    empresa: string;
    nombreContacto: string;
    puesto?: string | null;
    telefono?: string | null;
    email?: string | null;
    origen: string;
    /** Obligatorio si el origen es «Expo». */
    nombreExpo?: string | null;
    /** yyyy-MM-dd */
    fechaPrimerContacto?: string | null;
    unidadNegocioInteres: string;
    asesorUsuarioId: number;
    observaciones?: string | null;
    /** Solo al dar de alta (yyyy-MM-dd); si falta, primer contacto + 30 días. */
    proximoSeguimiento?: string | null;
}

export interface CatalogoSeguimientoGuardar {
    fechaSeguimiento?: string | null;
    medio: string;
    resultado: string;
    acuerdos?: string | null;
    proximoSeguimiento?: string | null;
}

export interface CatalogoConvertirALead {
    necesidadInicial: string;
    sucursalQueRecibe: string;
}

export interface CatalogoConversion {
    leadId: number;
    yaExistia: boolean;
    mensaje: string;
}

export interface CatalogoFiltro {
    texto?: string;
    estatus?: string;
    asesorUsuarioId?: number | null;
    origen?: string;
    nombreExpo?: string;
    unidadNegocio?: string;
    soloVencidos?: boolean;
    page?: number;
    size?: number;
}

@Injectable({ providedIn: 'root' })
export class CatalogoProspectosService {
    private readonly url = `${environment.apiUrl}/CatalogoProspectos`;

    constructor(private http: HttpClient) {}

    catalogos(): Observable<CatalogoProspectosCatalogos> {
        return this.http.get<CatalogoProspectosCatalogos>(`${this.url}/catalogos`);
    }

    listar(filtro: CatalogoFiltro = {}): Observable<CatalogoProspectosPagina> {
        let params = new HttpParams();
        const poner = (k: string, v: unknown) => {
            if (v !== undefined && v !== null && v !== '' && v !== false) params = params.set(k, String(v));
        };
        poner('texto', filtro.texto?.trim());
        poner('estatus', filtro.estatus);
        poner('asesorUsuarioId', filtro.asesorUsuarioId);
        poner('origen', filtro.origen);
        poner('nombreExpo', filtro.nombreExpo);
        poner('unidadNegocio', filtro.unidadNegocio);
        poner('soloVencidos', filtro.soloVencidos);
        poner('page', filtro.page);
        poner('size', filtro.size);
        return this.http.get<CatalogoProspectosPagina>(this.url, { params });
    }

    resumen(asesorUsuarioId?: number | null): Observable<CatalogoProspectosResumen> {
        let params = new HttpParams();
        if (asesorUsuarioId) params = params.set('asesorUsuarioId', String(asesorUsuarioId));
        return this.http.get<CatalogoProspectosResumen>(`${this.url}/resumen`, { params });
    }

    obtener(id: number): Observable<CatalogoProspectoDetalle> {
        return this.http.get<CatalogoProspectoDetalle>(`${this.url}/${id}`);
    }

    crear(dto: CatalogoProspectoGuardar): Observable<CatalogoProspectoDetalle> {
        return this.http.post<CatalogoProspectoDetalle>(this.url, dto);
    }

    actualizar(id: number, dto: CatalogoProspectoGuardar): Observable<CatalogoProspectoDetalle> {
        return this.http.put<CatalogoProspectoDetalle>(`${this.url}/${id}`, dto);
    }

    agregarSeguimiento(id: number, dto: CatalogoSeguimientoGuardar): Observable<CatalogoProspectoDetalle> {
        return this.http.post<CatalogoProspectoDetalle>(`${this.url}/${id}/seguimientos`, dto);
    }

    descartar(id: number, motivo: string): Observable<CatalogoProspectoDetalle> {
        return this.http.post<CatalogoProspectoDetalle>(`${this.url}/${id}/descartar`, { motivo });
    }

    reactivar(id: number): Observable<CatalogoProspectoDetalle> {
        return this.http.post<CatalogoProspectoDetalle>(`${this.url}/${id}/reactivar`, {});
    }

    convertirALead(id: number, dto: CatalogoConvertirALead): Observable<CatalogoConversion> {
        return this.http.post<CatalogoConversion>(`${this.url}/${id}/convertir-a-lead`, dto);
    }
}
