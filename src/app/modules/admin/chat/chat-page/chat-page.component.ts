import { Component } from '@angular/core';

/** Página `/chat` (el contenido llega en las tareas siguientes). */
@Component({
    selector: 'app-chat-page',
    standalone: true,
    template: `<div class="p-6 text-xl font-medium" data-testid="chat-page">Chat</div>`
})
export class ChatPageComponent {}
