import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { combineLatest, Subscription } from 'rxjs';
import { ChatAvatarComponent } from '../avatar/chat-avatar.component';
import { ChatStore } from '../chat.store';
import { ChatConversacion, ChatMensaje } from '../chat.types';
import { ConversacionComponent } from '../conversacion/conversacion.component';
import { abrirMarcarPendiente } from '../dialogs/marcar-pendiente-dialog/marcar-pendiente-dialog.component';
import { PanelDetalleComponent } from '../panel-detalle/panel-detalle.component';
import { ListaConversacionesComponent } from '../lista-conversaciones/lista-conversaciones.component';

/** Página `/chat`: lista · conversación · (panel de pendientes, miembros y archivos). */
@Component({
    selector: 'app-chat-page',
    standalone: true,
    imports: [MatButtonModule, MatIconModule, ChatAvatarComponent, ConversacionComponent, ListaConversacionesComponent, PanelDetalleComponent],
    templateUrl: './chat-page.component.html'
})
export class ChatPageComponent implements OnInit, OnDestroy {
    chatId?: number;
    pestana: 'pendientes' | 'miembros' | 'archivos' = 'pendientes';
    /** En pantallas angostas el panel nace cerrado y se abre sobre la conversación. */
    panelAbierto = window.innerWidth >= 1024;
    @ViewChild(ConversacionComponent) conversacionVista?: ConversacionComponent;
    conversacion?: ChatConversacion;
    private _sub?: Subscription;

    constructor(
        private _store: ChatStore,
        private _dialog: MatDialog,
        private _route: ActivatedRoute,
        private _router: Router
    ) {}

    ngOnInit(): void {
        this._sub = combineLatest([this._route.queryParamMap, this._store.conversaciones$]).subscribe(([q, lista]) => {
            const c = Number(q.get('c'));
            this.chatId = c > 0 ? c : undefined;
            if (q.get('p') === '1') {
                this.pestana = 'pendientes';
                this.panelAbierto = true;
            }
            this.conversacion = lista.find((x) => x.id === this.chatId);
        });
    }

    ngOnDestroy(): void {
        this._sub?.unsubscribe();
    }

    marcar(m: ChatMensaje): void {
        if (this.chatId) abrirMarcarPendiente(this._dialog, this._store, this.chatId, m);
    }

    irAMensaje(id: number): void {
        this.conversacionVista?.irA(id);
    }

    elegir(id: number): void {
        this._router.navigate([], { queryParams: { c: id, p: null }, queryParamsHandling: 'merge' });
    }

    volver(): void {
        this._router.navigate([], { queryParams: { c: null, p: null }, queryParamsHandling: 'merge' });
    }
}
