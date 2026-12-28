import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { io, Socket } from 'socket.io-client';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class SocketService {
  private socket!: Socket;
  private authService = inject(AuthService);

  connect(): void {
    const token = this.authService.getToken();
    if (!token) return;

    // Connect to backend websocket server with token authorization
    this.socket = io(environment.socketUrl || undefined as any, {
      auth: { token }
    });

    this.socket.on('connect', () => {
      console.log('Successfully connected to secure WebSocket server.');
      const user = this.authService.getCurrentUser();
      if (user) {
        // Automatically join the user room matching user ID
        this.socket.emit('joinRoom', {
          userId: user.id,
          role: user.role
        });
      }
    });

    this.socket.on('connect_error', (err) => {
      console.error('Socket Connection Error:', err.message);
    });
  }

  joinRestaurantRoom(restaurantId: string): void {
    const user = this.authService.getCurrentUser();
    if (user && this.socket) {
      this.socket.emit('joinRoom', {
        userId: user.id,
        role: user.role,
        restaurantId
      });
      console.log(`Requested join socket room for Restaurant: ${restaurantId}`);
    }
  }

  onEvent<T>(eventName: string): Observable<T> {
    return new Observable<T>((observer) => {
      if (!this.socket) {
        console.warn('Socket connection not initialized.');
        return;
      }
      this.socket.on(eventName, (data: T) => {
        observer.next(data);
      });
      
      // Cleanup callback when unsubscribed
      return () => {
        this.socket.off(eventName);
      };
    });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      console.log('WebSocket disconnected.');
    }
  }
}
