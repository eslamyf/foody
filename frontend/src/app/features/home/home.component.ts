import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { FooterComponent } from '../../shared/components/footer/footer.component';
import { ServiceComponent } from '../../shared/components/service/service.component';
import { ReviewsComponent } from '../../shared/components/reviews/reviews.component';
import { MenuComponent } from '../menu/menu.component';
import { TranslationService } from '../../core/services/translation.service';
import { inject } from '@angular/core';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule, 
    RouterModule,
    NavbarComponent,
    FooterComponent,
    ServiceComponent,
    ReviewsComponent,
    MenuComponent
  ],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent {
  public lang = inject(TranslationService);
}
