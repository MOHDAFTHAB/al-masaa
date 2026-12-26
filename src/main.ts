import { Component, inject, isDevMode, signal } from '@angular/core';
import { bootstrapApplication, DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { HttpClient, HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { bi, newPdf } from './i18n';
import { FormsModule } from '@angular/forms';

const API = isDevMode() ? '/api' : 'https://disciplined-enjoyment-production-561e652f.up.railway.app/api';
const day = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
const aed = (v: any) => 'AED ' + Number(String(v || 0).replace(/,/g, '')).toLocaleString('en-AE', { minimumFractionDigits: 2 });
const time = (v?: string) => v ? v.slice(11, 16) : '-';

const F: Record<string, string> = { date: 'date', dueDate: 'date', total: 'number', paid: 'number' };
// [field, label] for each ledger
const SCHEMA: Record<string, { kind: string; fields: string[][] }> = {
  Debits: { kind: 'DEBIT', fields: [['name', 'Name'], ['party', 'Shop'], ['site', 'Site'], ['category', 'Category'], ['total', 'Total'], ['paid', 'Paid'], ['bal', 'Pending'], ['date', 'Date']] },
  Credits: { kind: 'CREDIT', fields: [['name', 'Name'], ['site', 'Site'], ['total', 'Total'], ['paid', 'Received'], ['bal', 'Balance'], ['date', 'Date']] },
  Cheques: { kind: 'CHEQUE', fields: [['chequeNo', 'Cheque number'], ['name', 'Party name'], ['total', 'Amount'], ['dueDate', 'Due date'], ['category', 'Type'], ['status', 'Status']] },
  Sites: { kind: 'SITE', fields: [['name', 'Site name'], ['party', 'Client'], ['location', 'Location'], ['status', 'Status'], ['total', 'Total'], ['paid', 'Received'], ['bal', 'Balance'], ['date', 'Start date'], ['dueDate', 'Expected completion']] },
  Emails: { kind: 'EMAIL', fields: [['name', 'Alert email address']] },
};
const OPTIONS: Record<string, string[]> = {
  'Debits.category': ['Material', 'Labour', 'Other'], 'Cheques.category': ['Received', 'Issued'],
  'Cheques.status': ['Pending', 'Cleared'], 'Sites.status': ['Upcoming', 'Active', 'Inactive', 'Completed'],
};
const sum = (list: any[], key: string) => list.reduce((t, x) => t + Number(x[key] || 0), 0);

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

  siteNames = signal<string[]>([]);
  cards = signal({ profit: 0, loss: 0 });
  inputType = (k: string) => F[k] ?? 'text';
  get schema() { return SCHEMA[this.tab()]; }
  get tabs() {
    const all = ['Employees', 'Attendance', 'Expenses'];
    if (this.staff) all.push(...Object.keys(SCHEMA).filter(k => k !== 'Emails'));
    if (this.session()?.user.access === 'ADMIN') { all.unshift('Dashboard'); all.push('Emails'); }
    return all;
  }
  choices(k: string) { return k === 'site' ? this.siteNames() : OPTIONS[this.tab() + '.' + k]; }
  view() { return this.table(this.rows()); }
  totals() {
    const by: Record<string, number> = {};
    for (const r of this.rows()) by[r.name] = (by[r.name] ?? 0) + this.net(r.minutes);
    return Object.entries(by).map(([name, m]) => ({ name, hours: (m / 60).toFixed(2) }));
  }
  private net(m: number | null) { return !m ? 0 : m > 300 ? m - 60 : m; } // 1 hour lunch
  add() { this.form.set(this.schema ? { kind: this.schema.kind, date: day(new Date()), category: this.choices('category')?.[0], status: this.tab() === 'Sites' ? 'Active' : this.tab() === 'Cheques' ? 'Pending' : null } : { spentOn: this.to }); }
  edit(e: any) { this.form.set({ ...e }); }
  mail() { this.http.post(API + '/test-mail', {}, this.options).subscribe({ next: () => this.msg.set('Test email sent.'), error: this.fail }); }
  private entries(kind: string) { return this.http.get<any[]>(`${API}/entries?kind=${kind}`, this.options); }

  private dashboard() {
    const get = (path: string) => this.http.get<any[]>(API + path, this.options);
    const today = day(new Date());
    forkJoin([this.entries('SITE'), this.entries('DEBIT'), this.entries('CREDIT'), get('/employees'), get(`/attendance?from=${today}&to=${today}`)]).subscribe({
      next: ([sites, debits, credits, people, attendance]) => {
        const rows = sites.map(s => {
          const own = debits.filter(d => d.site === s.name);
          const cost = (c: string) => sum(own.filter(d => d.category === c), 'total');
          const expense = sum(own, 'total');
          return { ...s, material: cost('Material'), labour: cost('Labour'), other: expense - cost('Material') - cost('Labour'), expense, net: Number(s.total || 0) - expense };
        });
        this.cards.set({ profit: rows.reduce((t, r) => t + Math.max(r.net, 0), 0), loss: rows.reduce((t, r) => t + Math.max(-r.net, 0), 0) });
        this.rows.set(rows);
        const inDates = (x: any) => x.date >= this.from && x.date <= this.to;
        const income = sum(credits.filter(inDates), 'paid'), spent = sum(debits.filter(inDates), 'paid');
        const paid = sum(people, 'paidSalary'), pending = sum(people, 'pending');
        const present = attendance.filter(r => r.status !== 'ABSENT').length, absent = attendance.length - present;
        this.charts.set([
          this.chart('Today attendance', [['Present', present, String(present), '#197a3a'], ['Absent', absent, String(absent), '#b3261e']]),
          this.chart(`Income and expense, ${this.from} to ${this.to}`, [['Income', income, aed(income), '#197a3a'], ['Expense', spent, aed(spent), '#b3261e']]),
          this.chart('Salary', [['Paid', paid, aed(paid), '#197a3a'], ['Pending', pending, aed(pending), '#b3261e']]),
          this.chart('Site due dates (days left)', sites.filter(x => x.dueDate && x.status !== 'Completed').map((x): [string, number, string, string] => {
            const left = Math.round((Date.parse(x.dueDate) - Date.parse(today)) / 864e5);
            return [`${x.name} (${x.status})`, left, left < 0 ? `${-left} days late` : `${left} days`, left < 0 ? '#b3261e' : left <= 60 ? '#9a7532' : '#1f4968'];
          })),
        ]);
      },
      error: this.fail,
    });
  }

  notes = signal<string[]>([]);
  showNotes = signal(false);
  charts = signal<{ title: string; bars: any[] }[]>([]);
  invoice = signal<any>(null);

  constructor() {
    if (this.session()) this.open(this.tabs[0]);
    setInterval(() => this.notify(), 60000);
  }

  notify() {
    if (this.session() && this.staff) this.http.get<string[]>(API + '/notifications', this.options).subscribe({ next: n => this.notes.set(n), error: () => {} });
  }

  private chart(title: string, list: [string, number, string, string][]) {
    const max = Math.max(1, ...list.map(x => Math.abs(x[1])));
    return { title, bars: list.map(([label, value, text, color]) => ({ label, text, color, width: Math.abs(value) / max * 100 })) };
  }

  newInvoice(e: any) {
    this.invoice.set({ name: e.name, role: e.role, month: day(new Date()).slice(0, 7), basic: e.salary, allowance: e.overTime || 0, deduction: 0, paid: e.paidSalary || 0, note: '' });
  }

  async downloadInvoice() {
    const i = this.invoice();
    const n = (v: any) => Number(String(v || 0).replace(/,/g, ''));
    const net = n(i.basic) + n(i.allowance) - n(i.deduction);
    let pdf;
    try { pdf = await newPdf(); } catch (e: any) { this.msg.set(e.message); return; }
    const { doc, table } = pdf;
    doc.setFontSize(18).text('AL MASAA', 14, 16);
    doc.setFontSize(12).text('Salary invoice - ' + i.month, 14, 25).text('فاتورة الراتب', 196, 25, { align: 'right' });
    doc.text(`${i.name} (${i.role})`, 14, 33);
    table({ startY: 39, theme: 'grid', body: ([['Basic salary', aed(i.basic)], ['Allowance / overtime', aed(i.allowance)],
      ['Deduction', aed(i.deduction)], ['Net salary', aed(net)], ['Paid', aed(i.paid)], ['Balance', aed(net - n(i.paid))], ['Note', i.note]] as string[][])
      .map(([label, value]) => [bi(label), value]) });
    this.file.set({ url: this.safe.bypassSecurityTrustUrl(URL.createObjectURL(doc.output('blob'))), name: `Invoice-${i.name}-${i.month}.pdf` });
  }

  get staff() { return this.session()?.user.access !== 'EMPLOYEE' && !!this.session()?.user.access; }
  private get options() { return { headers: { 'X-Token': this.session()?.token ?? '' } }; }

  private fail = (e: HttpErrorResponse) => {
    if (e.status === 401 && this.session()) this.logout();
    this.msg.set(e.error?.detail || `Request failed (error ${e.status}).`);
  };

  signIn() {
    this.http.post(API + '/login', this.login).subscribe({
      next: s => { sessionStorage.setItem('s', JSON.stringify(s)); this.session.set(s); this.login.password = ''; this.open(this.tabs[0]); },
      error: this.fail,
    });
  }
  logout() { sessionStorage.removeItem('s'); this.session.set(null); this.rows.set([]); this.form.set(null); this.file.set(null); }

  open(tab: string) { if (tab === 'Dashboard') { this.to = day(new Date()); this.from = this.to.slice(0, 8) + '01'; } this.invoice.set(null); this.tab.set(tab); this.rows.set([]); this.form.set(null); this.load(); }

  load() {
    this.msg.set(''); this.file.set(null); this.notify();
    if (this.tab() === 'Dashboard') { this.dashboard(); return; }
    if (this.schema) {
      if (this.tab() !== 'Sites') this.entries('SITE').subscribe(s => this.siteNames.set(s.map(x => x.name)));
      this.entries(this.schema.kind).subscribe({ next: list => this.rows.set(list.filter(x => this.inRange(x))), error: this.fail });
      return;
    }
    const path = { Employees: '/employees', Attendance: '/attendance', Expenses: '/expenses' }[this.tab()]!;
    const range = this.tab() === 'Employees' ? '' : `?from=${this.from}&to=${this.to}`;
    this.http.get<any[]>(API + path + range, this.options).subscribe({ next: r => this.rows.set(r), error: this.fail });
  }

  private inRange(x: any) {
    if (this.tab() === 'Emails') return true;
    if (this.tab() === 'Sites') return (!x.date || x.date <= this.to) && (x.status !== 'Completed' || !x.dueDate || x.dueDate >= this.from);
    const d = this.tab() === 'Cheques' ? x.dueDate : x.date;
    return !d || (d >= this.from && d <= this.to);
  }

  period(days: number) { const now = new Date(day(new Date()) + 'T00:00:00Z');
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    const a = new Date(now), b = new Date(now);
    if (days === 7) { a.setUTCDate(now.getUTCDate() - (now.getUTCDay() + 6) % 7); b.setTime(a.getTime() + 6 * 864e5); }
    if (days === 30) { a.setUTCDate(1); b.setUTCMonth(now.getUTCMonth() + 1, 0); }
    this.from = iso(a); this.to = iso(b); this.load(); }

  private send(method: string, path: string, body?: unknown) {
    this.http.request(method, API + path, { ...this.options, body })
      .subscribe({ next: () => { this.form.set(null); this.load(); }, error: this.fail });
  }

  punch(kind: 'checkin' | 'checkout') { this.send('POST', '/attendance/' + kind); }
  save() {
    const f = this.form();
    if (this.schema) { this.send('POST', '/entries', f); return; }
    if (this.tab() === 'Employees') this.send('POST', '/employees', f);
    else if (this.tab() === 'Expenses') this.send('POST', '/expenses', f);
    else this.send('PUT', '/attendance', f);
  }
  remove(e: any) { if (confirm(`Delete ${e.name}?`)) this.send('DELETE', (this.schema ? '/entries/' : '/employees/') + e.id); }
  fix(r: any) {
    this.form.set({ employeeId: r.employeeId, checkIn: r.checkIn?.slice(0, 16) ?? r.date + 'T09:00',
      checkOut: r.checkOut?.slice(0, 16) ?? r.date + 'T18:00' });
  }
  count(status: string) { return this.rows().filter(r => r.status === status).length; }

  private table(rows: any[]): string[][] {
    if (this.schema) {
      const money = ['total', 'paid', 'bal'];
      return [this.schema.fields.map(f => f[1]), ...rows.map(x => this.schema.fields.map(([k]) =>
        k === 'bal' ? aed(Number(x.total || 0) - Number(x.paid || 0)) : money.includes(k) ? aed(x[k]) : x[k] ?? ''))];
    }
    if (this.tab() === 'Dashboard') {
      const keys = ['total', 'paid', 'bal', 'material', 'labour', 'other', 'expense', 'profit', 'loss'];
      const list = rows.map(r => ({ ...r, bal: Number(r.total || 0) - Number(r.paid || 0), profit: Math.max(r.net, 0), loss: Math.max(-r.net, 0) }));
      return [['Site name', 'Total amount', 'Received', 'Balance', 'Material', 'Labour', 'Other', 'Total expense', 'Profit', 'Loss', 'Status'],
        ...list.map(r => [r.name, ...keys.map(k => aed(r[k])), r.net < 0 ? 'Loss' : 'Profit']),
        ['TOTAL', ...keys.map(k => aed(sum(list, k))), '']];
    }
    if (this.tab() === 'Employees') return [['Employee name', 'Role', 'Basic salary', 'Allowance / OT', 'Paid', 'Pending'],
      ...rows.map(e => [e.name, e.role, aed(e.salary), aed(e.overTime), aed(e.paidSalary), aed(e.pending)])];
    if (this.tab() === 'Expenses') return [['Date', 'Employee', 'Details', 'Amount'],
      ...rows.map(x => [x.spentOn, x.employee.name, x.note ?? '', aed(x.amount)])];
    return [['Date', 'Employee', 'Check in', 'Check out', 'Hours', 'Status'],
      ...rows.map(r => [r.date, r.name, time(r.checkIn), time(r.checkOut), r.minutes == null ? '-' : (this.net(r.minutes) / 60).toFixed(2), r.status]),
      ...(this.staff ? this.totals().map(t => ['TOTAL', t.name, '', '', t.hours, '']) : [])];
  }

  // Builds the file, then shows a link to tap. Phones often block automatic downloads.
  async export(type: 'pdf' | 'csv', rows = this.rows()) {
    const [head, ...body] = this.table(rows);
    const title = `Al Masaa - ${this.tab()}`;
    let blob: Blob;
    if (type === 'csv') {
      const cell = (v: string) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const lines = [head.map(v => bi(v, ' / ')), ...body.map(r => r.map(v => bi(v, ' / ')))];
      blob = new Blob(['\ufeff' + lines.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    } else {
      let pdf;
      try { pdf = await newPdf(true); } catch (e: any) { this.msg.set(e.message); return; }
      const { doc, table } = pdf;
      const width = doc.internal.pageSize.getWidth();
      doc.setFontSize(14).text(title, 14, 14);
      const arabic = bi(this.tab(), '|').split('|')[1];
      if (arabic) doc.text(arabic, width - 14, 14, { align: 'right' });
      if (this.tab() !== 'Employees') doc.setFontSize(10).text(`${this.from} - ${this.to}`, 14, 21);
      table({ startY: 26, head: [head.map(v => bi(v))], body: body.map(r => r.map(v => bi(v))) });
      blob = doc.output('blob');
    }
    this.file.set({ url: this.safe.bypassSecurityTrustUrl(URL.createObjectURL(blob)), name: `${title}.${type}` });
  }
}

bootstrapApplication(App, { providers: [provideHttpClient()] }).catch(console.error);
