import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class RestaurantService {
  private apiUrl = `${environment.apiUrl}/restaurants`;

  constructor(private http: HttpClient) {}

  getRestaurants(): Observable<any> {
    return this.http.get<any>(this.apiUrl);
  }

  getRestaurantMenu(id: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/${id}/menu`);
  }

  createRestaurant(data: any): Observable<any> {
    return this.http.post<any>(this.apiUrl, data);
  }

  addMenuItem(restaurantId: string, data: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/${restaurantId}/menu`, data);
  }
}
