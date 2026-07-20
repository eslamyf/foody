import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

import { TranslationService } from '../../../core/services/translation.service';
import { inject } from '@angular/core';

@Component({
  selector: 'app-reviews',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './reviews.component.html',
  styleUrls: ['./reviews.component.css']
})
export class ReviewsComponent {
  public lang = inject(TranslationService);
}
