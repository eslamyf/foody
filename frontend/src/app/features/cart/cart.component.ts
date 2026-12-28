import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { FooterComponent } from '../../shared/components/footer/footer.component';

@Component({selector:'app-cart',standalone:true,imports:[CommonModule,FormsModule,RouterModule,NavbarComponent,FooterComponent],
template:`
<app-navbar></app-navbar>
<main class="cart-page" style="max-width:900px;margin:120px auto 60px;padding:0 16px">
<h1>Your cart</h1>
<p *ngIf="cart.items().length===0">Your cart is empty. <a routerLink="/menu">Browse the menu</a></p>
<div *ngFor="let item of cart.items()" style="display:flex;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid #ddd">
<span>{{item.name}} × {{item.qty}}</span><span>{{item.price*item.qty | number:'1.2-2'}} EGP</span>
<button type="button" (click)="cart.updateQuantity(item.id,'minus')" aria-label="Decrease quantity">−</button>
<button type="button" (click)="cart.updateQuantity(item.id,'plus')" aria-label="Increase quantity">+</button>
<button type="button" (click)="cart.removeItem(item.id)">Remove</button></div>
<ng-container *ngIf="cart.items().length">
<p>Subtotal: {{cart.subTotal() | number:'1.2-2'}} EGP · Tax: {{cart.tax() | number:'1.2-2'}} EGP · Delivery: {{cart.deliveryFee()}} EGP</p>
<p><strong>Total (server confirms final price): {{cart.totalVal() | number:'1.2-2'}} EGP</strong></p>
<label>Street <input [(ngModel)]="address" required autocomplete="street-address" style="display:block;width:100%;padding:10px;margin:8px 0"></label>
<label>City <input [(ngModel)]="city" required autocomplete="address-level2" style="display:block;width:100%;padding:10px;margin:8px 0"></label>
<label>Coupon code (optional) <input [(ngModel)]="couponCode" style="display:block;width:100%;padding:10px;margin:8px 0"></label>
<p role="alert" *ngIf="error" style="color:#b00020">{{error}}</p>
<p role="status" *ngIf="success" style="color:green">{{success}}</p>
<button type="button" [disabled]="placing || !address.trim() || !city.trim()" (click)="placeOrder()">{{placing?'Placing order…':'Place order (cash)'}}</button>
</ng-container></main><app-footer></app-footer>`})
export class CartComponent{
 address=''; city=''; couponCode=''; error=''; success=''; placing=false;
 constructor(public cart:CartService,private orders:OrderService,private router:Router){}
 placeOrder():void{
  const items=this.cart.items(); const restaurantId=items[0]?.restaurantId;
  if(!restaurantId){this.error='Cart items are missing restaurant information. Please re-add them from the live menu.';return;}
  this.placing=true; this.error='';
  this.orders.createOrder({restaurantId,items:items.map(i=>({menuItemId:i.id,quantity:i.qty})),couponCode:this.couponCode.trim()||undefined,deliveryAddress:{street:this.address.trim(),city:this.city.trim()},paymentMethod:'cash'}).subscribe({
   next:()=>{this.placing=false;this.success='Order placed successfully.';this.cart.clearCart();setTimeout(()=>this.router.navigate(['/dashboard/customer']),1200);},
   error:(e)=>{this.placing=false;this.error=e?.error?.message||'Could not place the order. Please try again.';}
  });
 }
}
