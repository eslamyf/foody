import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class CouponService {
  private apiUrl = `${environment.apiUrl}/coupons`;

  constructor(private http: HttpClient) {}

  /**
   * Validate a coupon code on backend
   * @param code - The coupon code to check
   */
  validateCoupon(code: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/validate/${code}`);
  }

  /**
   * Create coupon (Admin only)
   */
  createCoupon(couponData: any): Observable<any> {
    return this.http.post<any>(this.apiUrl, couponData);
  }

  /**
   * List all coupons (Admin only)
   */
  getCoupons(): Observable<any> {
    return this.http.get<any>(this.apiUrl);
  }

  /**
   * Deactivate a coupon (Admin only)
   */
  deleteCoupon(id: string): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${id}`);
  }
}
