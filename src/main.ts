import { Component, inject, isDevMode, signal } from '@angular/core';
import { bootstrapApplication, DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { HttpClient, HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';

const API = isDevMode() ? '/api' : 'https://disciplined-enjoyment-production-561e652f.up.railway.app/api';
const day = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
const aed = (v: any) => 'AED ' + Number(String(v || 0).replace(/,/g, '')).toLocaleString('en-AE', { minimumFractionDigits: 2 });
const time = (v?: string) => v ? v.slice(11, 16) : '-';

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  templateUrl: './app.html',
})
class App {
  private http = inject(HttpClient);
  private safe = inject(DomSanitizer);
  session = signal<any>(JSON.parse(sessionStorage.getItem('s') || 'null'));
  tab = signal('Employees');
  rows = signal<any[]>([]);
  form = signal<any>(null);
  msg = signal('');
  file = signal<{ url: SafeUrl; name: string } | null>(null);
  login = { username: '', password: '' };
  from = day(new Date());
  to = this.from;
  aed = aed; time = time;
  fields = [['name', 'Employee name'], ['role', 'Role'], ['salary', 'Basic salary'], ['overTime', 'Allowance / overtime'],
    ['paidSalary', 'Paid'], ['username', 'Login username'], ['password', 'New password']];

  constructor() { if (this.session()) this.load(); }

  get staff() { return this.session()?.user.access !== 'EMPLOYEE' && !!this.session()?.user.access; }
  private get options() { return { headers: { 'X-Token': this.session()?.token ?? '' } }; }

  private fail = (e: HttpErrorResponse) => {
    if (e.status === 401 && this.session()) this.logout();
    this.msg.set(e.error?.detail || `Request failed (error ${e.status}).`);
  };

  signIn() {
    this.http.post(API + '/login', this.login).subscribe({
      next: s => { sessionStorage.setItem('s', JSON.stringify(s)); this.session.set(s); this.login.password = ''; this.open('Employees'); },
      error: this.fail,
    });
  }
  logout() { sessionStorage.removeItem('s'); this.session.set(null); this.rows.set([]); this.form.set(null); this.file.set(null); }

  open(tab: string) { this.tab.set(tab); this.rows.set([]); this.form.set(null); this.load(); }

  load() {
    this.msg.set(''); this.file.set(null);
    const path = { Employees: '/employees', Attendance: '/attendance', Expenses: '/expenses' }[this.tab()]!;
    const range = this.tab() === 'Employees' ? '' : `?from=${this.from}&to=${this.to}`;
    this.http.get<any[]>(API + path + range, this.options).subscribe({ next: r => this.rows.set(r), error: this.fail });
  }

  period(days: number) { this.to = day(new Date()); this.from = day(new Date(Date.now() - (days - 1) * 864e5)); this.load(); }

  private send(method: string, path: string, body?: unknown) {
    this.http.request(method, API + path, { ...this.options, body })
      .subscribe({ next: () => { this.form.set(null); this.load(); }, error: this.fail });
  }

  punch(kind: 'checkin' | 'checkout') { this.send('POST', '/attendance/' + kind); }
  save() {
    const f = this.form();
    if (this.tab() === 'Employees') this.send('POST', '/employees', f);
    else if (this.tab() === 'Expenses') this.send('POST', '/expenses', f);
    else this.send('PUT', '/attendance', f);
  }
  edit(e: any) { this.form.set({ ...e }); }
  remove(e: any) { if (confirm(`Delete ${e.name}?`)) this.send('DELETE', '/employees/' + e.id); }
  fix(r: any) {
    this.form.set({ employeeId: r.employeeId, checkIn: r.checkIn?.slice(0, 16) ?? r.date + 'T09:00',
      checkOut: r.checkOut?.slice(0, 16) ?? r.date + 'T18:00' });
  }
  count(status: string) { return this.rows().filter(r => r.status === status).length; }

  private table(rows: any[]): string[][] {
    if (this.tab() === 'Employees') return [['Employee name', 'Role', 'Basic salary', 'Allowance / OT', 'Paid', 'Pending'],
      ...rows.map(e => [e.name, e.role, aed(e.salary), aed(e.overTime), aed(e.paidSalary), aed(e.pending)])];
    if (this.tab() === 'Expenses') return [['Date', 'Employee', 'Details', 'Amount'],
      ...rows.map(x => [x.spentOn, x.employee.name, x.note ?? '', aed(x.amount)])];
    return [['Date', 'Employee', 'Check in', 'Check out', 'Hours', 'Status'],
      ...rows.map(r => [r.date, r.name, time(r.checkIn), time(r.checkOut), r.minutes == null ? '-' : (r.minutes / 60).toFixed(2), r.status])];
  }

  // Builds the file, then shows a link to tap. Phones often block automatic downloads.
  async export(type: 'pdf' | 'csv', rows = this.rows()) {
    const [head, ...body] = this.table(rows);
    const title = `Al Masaa - ${this.tab()}`;
    let blob: Blob;
    if (type === 'csv') {
      const cell = (v: string) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      blob = new Blob(['\ufeff' + [head, ...body].map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' });
    } else {
      const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
      const doc = new jsPDF({ orientation: 'landscape' });
      doc.text(title, 14, 14);
      if (this.tab() !== 'Employees') doc.setFontSize(10).text(`${this.from} to ${this.to}`, 14, 21);
      autoTable(doc, { startY: 26, head: [head], body, headStyles: { fillColor: [31, 73, 104] } });
      blob = doc.output('blob');
    }
    this.file.set({ url: this.safe.bypassSecurityTrustUrl(URL.createObjectURL(blob)), name: `${title}.${type}` });
  }
}

bootstrapApplication(App, { providers: [provideHttpClient()] }).catch(console.error);
