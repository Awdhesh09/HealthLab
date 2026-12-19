import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';
import { ApiService } from '../../core/api.service';
import { CreatePatientRequest, Patient } from '../../core/models';

@Component({
  selector: 'app-patients',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './patients.component.html',
  styleUrl: './patients.component.css',
})
export class PatientsComponent {
  private readonly api = inject(ApiService);
  protected readonly patients = signal<Patient[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected search = '';
  protected showForm = false;
  protected form: CreatePatientRequest = {
    branchId: 1,
    medicalRecordNumber: '',
    firstName: '',
    middleName: '',
    lastName: '',
    dateOfBirth: '',
    gender: '',
    phone: '',
    email: '',
  };

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.searchPatients(1, this.search).subscribe({
      next: response => {
        this.patients.set(response.items ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Unable to load patients. Verify the API and database.');
        this.loading.set(false);
      },
    });
  }

  protected create(): void {
    if (!this.form.medicalRecordNumber || !this.form.firstName || !this.form.lastName || !this.form.dateOfBirth) {
      void Swal.fire({
        icon: 'warning',
        title: 'Required information missing',
        text: 'MRN, first name, last name, and date of birth are required.',
        confirmButtonColor: '#3478e5',
      });
      return;
    }

    this.api.createPatient(this.form).subscribe({
      next: patient => {
        this.patients.update(items => [patient, ...items]);
        this.showForm = false;
        this.resetForm();
        this.error.set('');
        void Swal.fire({
          icon: 'success',
          title: 'Patient registered',
          text: 'The patient record was created successfully.',
          timer: 2200,
          showConfirmButton: false,
        });
      },
      error: () => {
        void Swal.fire({
          icon: 'error',
          title: 'Unable to save patient',
          text: 'Please verify the API and try again.',
          confirmButtonColor: '#3478e5',
        });
      },
    });
  }

  protected resetForm(): void {
    this.form = {
      branchId: 1,
      medicalRecordNumber: '',
      firstName: '',
      middleName: '',
      lastName: '',
      dateOfBirth: '',
      gender: '',
      phone: '',
      email: '',
    };
  }
}
