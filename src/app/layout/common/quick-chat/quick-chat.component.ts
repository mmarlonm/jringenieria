import { ScrollStrategy, ScrollStrategyOptions } from '@angular/cdk/overlay';
import { AsyncPipe, DOCUMENT, NgClass } from '@angular/common';
import { AfterViewInit, Component, ElementRef, HostBinding, Inject, OnDestroy, OnInit, Renderer2, ViewEncapsulation } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { ChatIaService } from 'app/core/services/chat-ia.service';
import { ChatAvatarComponent } from 'app/modules/admin/chat/avatar/chat-avatar.component';
import { ChatStore } from 'app/modules/admin/chat/chat.store';
import { ChatConversacion, ChatMensaje } from 'app/modules/admin/chat/chat.types';
import { ConversacionComponent } from 'app/modules/admin/chat/conversacion/conversacion.component';
import { abrirMarcarPendiente } from 'app/modules/admin/chat/dialogs/marcar-pendiente-dialog/marcar-pendiente-dialog.component';
import { NuevaConversacionDialogComponent } from 'app/modules/admin/chat/dialogs/nueva-conversacion-dialog/nueva-conversacion-dialog.component';
import { Subscription } from 'rxjs';

/** Panel lateral del chat de equipo: responder rápido sin salir de la pantalla en la que estás. */
@Component({
    selector: 'quick-chat',
    templateUrl: './quick-chat.component.html',
    styleUrls: ['./quick-chat.component.scss'],
    encapsulation: ViewEncapsulation.None,
    exportAs: 'quickChat',
    standalone: true,
    imports: [AsyncPipe, NgClass, MatIconModule, MatButtonModule, MatTooltipModule, ChatAvatarComponent, ConversacionComponent]
})
export class QuickChatComponent implements OnInit, AfterViewInit, OnDestroy {
    chatId?: number;
    conversaciones: ChatConversacion[] = [];
    private _mutationObserver?: MutationObserver;
    private _scrollStrategy: ScrollStrategy = this._scrollStrategyOptions.block();
    private _overlay?: HTMLElement | null;
    private _opened = false;
    private _sub?: Subscription;

    get opened(): boolean {
        return this._opened;
    }

    get conversacion(): ChatConversacion | undefined {
        return this.conversaciones.find((c) => c.id === this.chatId);
    }

    constructor(
        @Inject(DOCUMENT) private _document: Document,
        private _elementRef: ElementRef,
        private _renderer2: Renderer2,
        private _scrollStrategyOptions: ScrollStrategyOptions,
        private _dialog: MatDialog,
        private _router: Router,
        private _chatIaService: ChatIaService,
        public store: ChatStore
    ) {}

    @HostBinding('class') get classList(): any {
        return { 'quick-chat-opened': this.opened };
    }

    ngOnInit(): void {
        this._sub = this.store.conversaciones$.subscribe((l) => (this.conversaciones = l));
    }

    ngAfterViewInit(): void {
        this._mutationObserver = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                const mutationTarget = mutation.target as HTMLElement;
                if (mutation.attributeName === 'class') {
                    if (mutationTarget.classList.contains('cdk-global-scrollblock')) {
                        const top = parseInt(mutationTarget.style.top, 10);
                        this._renderer2.setStyle(this._elementRef.nativeElement, 'margin-top', `${Math.abs(top)}px`);
                    } else {
                        this._renderer2.setStyle(this._elementRef.nativeElement, 'margin-top', null);
                    }
                }
            });
        });
        this._mutationObserver.observe(this._document.documentElement, { attributes: true, attributeFilter: ['class'] });
    }

    ngOnDestroy(): void {
        this._mutationObserver?.disconnect();
        this._sub?.unsubscribe();
        this._hideOverlay();
    }

    open(): void {
        if (this.opened) return;
        this._toggleOpened(true);
    }

    close(): void {
        if (!this.opened) return;
        this._toggleOpened(false);
    }

    toggle(): void {
        this.opened ? this.close() : this.open();
    }

    elegir(id: number): void {
        this.chatId = id;
        this.open();
    }

    pantallaCompleta(): void {
        this._router.navigate(['/chat'], this.chatId ? { queryParams: { c: this.chatId } } : {});
        this.close();
    }

    nuevoChat(): void {
        this._dialog
            .open(NuevaConversacionDialogComponent, { data: { modo: 'directo' }, autoFocus: false })
            .afterClosed()
            .subscribe((r?: { usuarioId: number }) => {
                if (r) this.store.directo(r.usuarioId).subscribe((c) => this.elegir(c.id));
            });
    }

    marcar(m: ChatMensaje): void {
        if (this.chatId) abrirMarcarPendiente(this._dialog, this.store, this.chatId, m);
    }

    openRayitoIa(): void {
        this._chatIaService.openChat();
    }

    private _showOverlay(): void {
        this._hideOverlay();
        this._overlay = this._renderer2.createElement('div');
        if (!this._overlay) return;
        this._overlay.classList.add('quick-chat-overlay');
        this._renderer2.appendChild(this._elementRef.nativeElement.parentElement, this._overlay);
        this._scrollStrategy.enable();
        this._overlay.addEventListener('click', () => this.close());
    }

    private _hideOverlay(): void {
        if (!this._overlay) return;
        this._overlay.parentNode?.removeChild(this._overlay);
        this._overlay = null;
        this._scrollStrategy.disable();
    }

    private _toggleOpened(open: boolean): void {
        this._opened = open;
        open ? this._showOverlay() : this._hideOverlay();
    }
}
