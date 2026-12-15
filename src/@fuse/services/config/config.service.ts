import { inject, Injectable } from '@angular/core';
import { FUSE_CONFIG } from '@fuse/services/config/config.constants';
import { merge } from 'lodash-es';
import { BehaviorSubject, Observable } from 'rxjs';

/** Clave donde se recuerda el modo (claro/oscuro) que eligió la persona en este navegador. */
const CLAVE_SCHEME = 'jr.scheme';

function leerSchemeGuardado(): 'light' | 'dark' | null {
    try {
        const v = localStorage.getItem(CLAVE_SCHEME);
        return v === 'light' || v === 'dark' ? v : null;
    } catch {
        return null;
    }
}

function guardarScheme(scheme: unknown): void {
    if (scheme !== 'light' && scheme !== 'dark') {
        return;
    }
    try {
        localStorage.setItem(CLAVE_SCHEME, scheme);
    } catch {
        // sin almacenamiento disponible (modo privado): el modo vale solo para esta sesión
    }
}

@Injectable({ providedIn: 'root' })
export class FuseConfigService {
    private _config = new BehaviorSubject(this._configInicial());

    private _configInicial(): any {
        const base = inject(FUSE_CONFIG);
        const guardado = leerSchemeGuardado();
        return guardado ? { ...base, scheme: guardado } : base;
    }

    // -----------------------------------------------------------------------------------------------------
    // @ Accessors
    // -----------------------------------------------------------------------------------------------------

    /**
     * Setter & getter for config
     */
    set config(value: any) {
        // Merge the new config over to the current config
        const config = merge({}, this._config.getValue(), value);

        // Recordar el modo elegido para la próxima vez que se abra la app
        guardarScheme(value?.scheme);

        // Execute the observable
        this._config.next(config);
    }

    // eslint-disable-next-line @typescript-eslint/member-ordering
    get config$(): Observable<any> {
        return this._config.asObservable();
    }

    // -----------------------------------------------------------------------------------------------------
    // @ Public methods
    // -----------------------------------------------------------------------------------------------------

    /**
     * Resets the config to the default
     */
    reset(): void {
        // Set the config
        this._config.next(this.config);
    }
}
