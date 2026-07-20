import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, AbstractControl, ValidationErrors } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';

// Custom validator to check that passwords match
export function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password');
  const confirmPassword = control.get('confirmPassword');
  
  if (password && confirmPassword && password.value !== confirmPassword.value) {
    return { passwordMismatch: true };
  }
  return null;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.css']
})
export class RegisterComponent {
  registerForm: FormGroup;
  currentStep = 1;
  hidePassword = true;
  isLoading = false;
  errorMessage: string | null = null;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService
  ) {
    this.registerForm = this.fb.group({
      firstName: ['', Validators.required],
      lastName: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      phone: ['', Validators.required],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', Validators.required],
      role: ['customer', Validators.required],
      city: ['', Validators.required],
      terms: [false, Validators.requiredTrue]
    }, { validators: passwordMatchValidator });
  }

  togglePasswordVisibility(): void {
    this.hidePassword = !this.hidePassword;
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.registerForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  goToNextStep(): void {
    // Validate step 1 fields first
    const step1Fields = ['firstName', 'lastName', 'email', 'phone', 'password', 'confirmPassword'];
    let step1Valid = true;

    step1Fields.forEach(field => {
      const control = this.registerForm.get(field);
      if (control) {
        control.markAsTouched();
        if (control.invalid) {
          step1Valid = false;
        }
      }
    });

    if (this.registerForm.hasError('passwordMismatch')) {
      step1Valid = false;
    }

    if (step1Valid) {
      this.currentStep = 2;
    }
  }

  goToPrevStep(): void {
    this.currentStep = 1;
  }

  onSubmit(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    const formVal = this.registerForm.value;

    const signupData = {
      name: `${formVal.firstName} ${formVal.lastName}`,
      email: formVal.email,
      password: formVal.password,
      phone: formVal.phone,
      role: formVal.role,
      addresses: [{
        label: 'Home',
        street: 'Default Address',
        city: formVal.city
      }]
    };

    this.authService.register(signupData).subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.success) {
          this.currentStep = 3;
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.errorMessage = err.error?.message || 'فشلت عملية التسجيل. يرجى المحاولة مرة أخرى.';
      }
    });
  }
}
