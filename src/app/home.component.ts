import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { Employee, EmployeeService, FIELDS, show } from './employee';
import { downloadAll, downloadOne } from './pdf';

const blank = (): Employee => ({ name: '', role: '', salary: '', paidSalary: '', pending: '', overTime: '' });

@Component({
  selector: 'app-home',
  imports: [FormsModule],
  template: `
    <header>
      <div><span class="brand">Al Masaa</span> <small>Architecture and interiors</small></div>
      <button class="out" (click)="logout()">Sign out</button>
    </header>
    <main>
      <div class="bar">
        <h1>Employees</h1>
        <div>
          <button class="ghost" (click)="open()">Add employee</button>
          <button (click)="all()" [disabled]="!employees().length">Download final report</button>
        </div>
      </div>

      @if (message()) { <p class="error" role="alert">{{ message() }}</p> }

      @if (form(); as f) {
        <form (ngSubmit)="save()">
          <h2>{{ f.id ? 'Edit employee' : 'Add employee' }}</h2>
          @for (field of fields; track field.key) {
            <label>{{ field.label }}
              <input [name]="field.key" [(ngModel)]="f[field.key]"
                     [required]="field.key === 'name' || field.key === 'role' || field.key === 'salary'">
            </label>
          }
          <div class="actions">
            <button type="submit" [disabled]="saving()">Save employee</button>
            <button type="button" class="ghost" (click)="form.set(null)">Cancel</button>
          </div>
        </form>
      }

      <div class="scroll">
        <table>
          <thead><tr>
            @for (field of fields; track field.key) { <th>{{ field.label }}</th> }
            <th></th>
          </tr></thead>
          <tbody>
            @for (e of employees(); track e.id) {
              <tr>
                @for (field of fields; track field.key) { <td>{{ show(e, field.key) }}</td> }
                <td class="row">
                  <button class="ghost" (click)="open(e)">Edit</button>
                  <button class="ghost" (click)="one(e)">PDF</button>
                </td>
              </tr>
            } @empty {
              <tr><td [attr.colspan]="fields.length + 1">{{ loading() ? 'Loading employees…' : 'No employees to show.' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    </main>`,
  styles: `
    header { display:flex; justify-content:space-between; align-items:center; padding:14px 4%; background:var(--blue); color:#fff; }
    .brand { font-size:1.6rem; margin-right:12px; }
    .out { border-color:#fff8; background:transparent; }
    main { padding:28px 4%; max-width:1200px; margin:auto; }
    .bar { display:flex; flex-wrap:wrap; gap:12px; justify-content:space-between; align-items:center;
      border-bottom:2px solid var(--ink); padding-bottom:12px; margin-bottom:20px; }
    .bar div, .row { display:flex; gap:8px; }
    form { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:12px; padding:20px;
      margin-bottom:20px; background:#fff; border:1px solid var(--ink); }
    form h2, .actions { grid-column:1/-1; } .actions { display:flex; gap:8px; }
    .scroll { overflow-x:auto; }
    table { width:100%; border-collapse:collapse; background:#fff; }
    th,td { text-align:left; padding:10px 12px; border:1px solid var(--line); white-space:nowrap; }
    th { font-weight:500; border-bottom:2px solid var(--brass); }
  `,
})
export class HomeComponent {
  private api = inject(EmployeeService);
  private router = inject(Router);
  show = show;
  fields = FIELDS;
  employees = signal<Employee[]>([]);
  form = signal<Employee | null>(null);
  loading = signal(true);
  saving = signal(false);
  message = signal('');

  constructor() { this.load(); }

  load() {
    this.api.list().subscribe({
      next: list => { this.employees.set(list); this.loading.set(false); },
      error: () => { this.loading.set(false); this.message.set('Could not load employees. Check that the server is running, then refresh.'); },
    });
  }

  open(e?: Employee) { this.message.set(''); this.form.set(e ? { ...e } : blank()); }

  save() {
    const e = this.form();
    if (!e) return;
    if (!e.name?.trim() || !e.role?.trim() || !e.salary?.trim()) {
      this.message.set('Enter name, role and salary.');
      return;
    }
    this.saving.set(true);
    this.message.set('');
    (e.id ? this.api.update(e) : this.api.add(e)).subscribe({
      next: () => { this.saving.set(false); this.form.set(null); this.load(); },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.message.set(e.id && (err.status === 404 || err.status === 405)
          ? 'The server cannot edit yet. Add the PUT method from the backend folder and redeploy.'
          : `Could not save (error ${err.status}). Try again.`);
      },
    });
  }

  all() { downloadAll(this.employees()).catch(() => this.message.set('Could not create the PDF.')); }
  one(e: Employee) { downloadOne(e).catch(() => this.message.set('Could not create the PDF.')); }

  logout() { sessionStorage.removeItem('user'); this.router.navigate(['/login']); }
}
