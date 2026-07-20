import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

import { TranslationService } from '../../../core/services/translation.service';
import { inject } from '@angular/core';

@Component({
  selector: 'app-service',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './service.component.html',
  styleUrls: ['./service.component.css']
})
export class ServiceComponent {
  public lang = inject(TranslationService);
}
