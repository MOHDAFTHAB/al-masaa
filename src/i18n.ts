const AR: Record<string, string> = {
  'Employee name': 'اسم الموظف', 'Employee': 'الموظف', 'Role': 'الوظيفة', 'Basic salary': 'الراتب الأساسي',
  'Allowance / OT': 'البدلات / العمل الإضافي', 'Allowance / overtime': 'البدلات / العمل الإضافي', 'Paid': 'المدفوع', 'Pending': 'المعلق',
  'Date': 'التاريخ', 'Details': 'التفاصيل', 'Amount': 'المبلغ', 'Check in': 'وقت الحضور', 'Check out': 'وقت الانصراف', 'Hours': 'الساعات', 'Status': 'الحالة',
  'Name': 'الاسم', 'Shop': 'المتجر', 'Site': 'الموقع', 'Category': 'الفئة', 'Total': 'الإجمالي', 'Received': 'المستلم', 'Balance': 'الرصيد',
  'Cheque number': 'رقم الشيك', 'Party name': 'اسم الطرف', 'Due date': 'تاريخ الاستحقاق', 'Type': 'النوع',
  'Site name': 'اسم الموقع', 'Client': 'العميل', 'Location': 'المكان', 'Start date': 'تاريخ البدء', 'Expected completion': 'تاريخ الإنجاز المتوقع',
  'Total amount': 'المبلغ الإجمالي', 'Material': 'المواد', 'Labour': 'العمالة', 'Other': 'أخرى', 'Total expense': 'إجمالي المصروفات',
  'Profit': 'الربح', 'Loss': 'الخسارة', 'TOTAL': 'المجموع', 'Alert email address': 'بريد التنبيهات',
  'ABSENT': 'غائب', 'WORKING': 'في العمل', 'NO CHECKOUT': 'لم يسجل الانصراف', 'APPROVED': 'معتمد', 'NEEDS APPROVAL': 'بانتظار الاعتماد',
  'SHORT': 'ساعات ناقصة', 'PRESENT': 'حاضر', 'Cleared': 'تم الصرف', 'Issued': 'صادر', 'Upcoming': 'قادم', 'Active': 'نشط', 'Inactive': 'غير نشط', 'Completed': 'مكتمل',
  'Employees': 'الموظفون', 'Attendance': 'الحضور', 'Expenses': 'المصروفات', 'Debits': 'المدين', 'Credits': 'الدائن', 'Cheques': 'الشيكات',
  'Sites': 'المواقع', 'Dashboard': 'لوحة التحكم', 'Emails': 'البريد الإلكتروني',
  'Salary invoice': 'فاتورة الراتب', 'Deduction': 'الخصم', 'Net salary': 'صافي الراتب', 'Note': 'ملاحظة',
};

export const bi = (text: string, separator = '\n') => AR[text] ? text + separator + AR[text] : text;

let font = '';

// PDF with a font that has both Arabic and English letters
export async function newPdf(landscape = false) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  if (!font) {
    const bytes = new Uint8Array(await (await fetch('Amiri-Regular.ttf')).arrayBuffer());
    if (bytes[0] !== 0 || bytes[1] !== 1) throw new Error('Arabic font missing: add public/Amiri-Regular.ttf');
    let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 8192)));
    font = btoa(binary);
  }
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait' });
  doc.addFileToVFS('Amiri.ttf', font);
  doc.addFont('Amiri.ttf', 'Amiri', 'normal');
  doc.setFont('Amiri');
  const table = (options: any) => autoTable(doc, {
    ...options,
    styles: { font: 'Amiri', fontStyle: 'normal', halign: 'center' },
    headStyles: { font: 'Amiri', fontStyle: 'normal', fillColor: [31, 73, 104] },
  });
  return { doc, table };
}
