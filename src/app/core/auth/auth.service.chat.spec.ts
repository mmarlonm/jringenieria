import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ChatStore } from 'app/modules/admin/chat/chat.store';
import { PresenceService } from 'app/presence.service';
import { SignalRService } from 'app/signalr.service';
import { AuthService } from './auth.service';

describe('AuthService.signOut y el chat', () => {
    it('vacía el estado del chat para que el siguiente usuario no vea el del anterior', () => {
        const chat = jasmine.createSpyObj<ChatStore>('ChatStore', ['reiniciar']);
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(), provideHttpClientTesting(),
                { provide: ChatStore, useValue: chat },
                { provide: PresenceService, useValue: jasmine.createSpyObj('PresenceService', ['stopConnection']) },
                { provide: SignalRService, useValue: jasmine.createSpyObj('SignalRService', ['stopConnection']) }
            ]
        });
        TestBed.inject(AuthService).signOut().subscribe();
        expect(chat.reiniciar).toHaveBeenCalledTimes(1);
    });
});
