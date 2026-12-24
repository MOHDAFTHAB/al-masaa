import { Employee, FIELDS, show } from './employee';

// Libraries load only when a download is clicked, keeping the first page small.
async function create(title: string) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF();
  doc.setFillColor(31, 73, 104).rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255).setFontSize(20).text('AL MASAA', 14, 13);
  doc.setFontSize(10).text('Architecture and interior design', 14, 21);
  doc.setTextColor(27, 42, 51).setFontSize(14).text(title, 14, 40);
  doc.setFontSize(9).text(`Date: ${new Date().toLocaleDateString('en-GB')}`, 196, 40, { align: 'right' });
  return { doc, autoTable };
}

export async function downloadAll(list: Employee[]) {
  const { doc, autoTable } = await create('Final employee report');
  autoTable(doc, {
    startY: 46,
    head: [FIELDS.map(f => f.label)],
    body: list.map(e => FIELDS.map(f => show(e, f.key))),
    headStyles: { fillColor: [31, 73, 104] },
  });
  doc.save('al-masaa-final-report.pdf');
}

export async function downloadOne(e: Employee) {
  const { doc, autoTable } = await create('Employee report');
  autoTable(doc, {
    startY: 46,
    theme: 'grid',
    body: FIELDS.map(f => [f.label, show(e, f.key)]),
    columnStyles: { 0: { cellWidth: 50, fontStyle: 'bold' } },
  });
  doc.save(`al-masaa-${e.name.replace(/\W+/g, '-') || e.id}.pdf`);
}
