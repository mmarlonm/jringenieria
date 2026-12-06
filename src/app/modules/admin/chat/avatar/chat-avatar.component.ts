import { Component, Input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Foto, iniciales o ícono de grupo de una persona o conversación. */
@Component({
    selector: 'app-chat-avatar',
    standalone: true,
    imports: [MatIconModule],
    template: `
        <span
            class="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-100 font-semibold text-primary-800"
            [style.width.px]="tamano"
            [style.height.px]="tamano"
            [style.font-size.px]="tamano * 0.38"
        >
            @if (foto) {
                <img class="h-full w-full object-cover" [src]="foto" alt="" />
            } @else if (grupo) {
                <mat-icon class="text-current" [style.width.px]="tamano * 0.55" [style.height.px]="tamano * 0.55" [svgIcon]="'heroicons_outline:user-group'"></mat-icon>
            } @else {
                {{ iniciales }}
            }
        </span>
    `
})
export class ChatAvatarComponent {
    @Input() nombre = '';
    @Input() foto?: string | null;
    @Input() grupo = false;
    @Input() tamano = 40;

    get iniciales(): string {
        const p = (this.nombre || '?').trim().split(/\s+/);
        return ((p[0]?.[0] ?? '?') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
    }
}
