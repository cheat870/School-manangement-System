'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { FileSpreadsheet, Download, Printer, Users, DollarSign, CalendarCheck } from 'lucide-react';

export default function ReportsView() {
  const { t, locale } = useLanguage();

  const handleDownloadStudentCsv = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      'AdmissionNumber,KhmerName,EnglishName,Gender,Class,Status\n' +
      'STU-2025-0001,"សេង តារា","Seng Dara",Male,10A,Active\n' +
      'STU-2025-0002,"រ័ត្ន ធីតា","Roth Thida",Female,10A,Active\n' +
      'STU-2025-0003,"ម៉ៅ វីរៈ","Mao Virak",Male,10A,Active\n' +
      'STU-2025-0004,"ហេង ចិន្តា","Heng Chenda",Female,10B,Active\n' +
      'STU-2025-0005,"ស៊ុន សុភា","Sun Sophear",Female,11A,Active\n' +
      'STU-2025-0006,"ជា សុភ័ក្ត្រ","Chea Sopheak",Male,12A,Active\n';

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `students_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadFinanceCsv = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      'InvoiceNumber,AdmissionNumber,StudentName,FeeCategory,TotalAmount,PaidAmount,RemainingAmount,Status\n' +
      'INV-2025-0001,STU-2025-0001,"សេង តារា","Tuition Fee S1",350.00,350.00,0.00,Paid\n' +
      'INV-2025-0002,STU-2025-0002,"រ័ត្ន ធីតា","Tuition Fee S1",350.00,200.00,150.00,PartiallyPaid\n' +
      'INV-2025-0003,STU-2025-0003,"ម៉ៅ វីរៈ","Tuition Fee S1",350.00,0.00,350.00,Unpaid\n';

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `finance_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900">{t.reports}</h2>
        <p className="text-xs text-slate-500">
          {locale === 'km' ? 'ទាញយក និងបោះពុម្ពរបាយការណ៍សាលារៀនផ្លូវការ' : 'Download and print institutional reports'}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {/* Student Enrollment Report */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-4">
            <Users className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {locale === 'km' ? 'របាយការណ៍បញ្ជីរាយនាមសិស្ស' : 'Student Enrollment Roster'}
          </h3>
          <p className="mt-2 text-xs text-slate-500 leading-relaxed">
            {locale === 'km'
              ? 'ទិន្នន័យសិស្សទាំងអស់តាមថ្នាក់ អត្តលេខ ភេទ ថ្ងៃខែឆ្នាំកំណើត និងអាណាព្យាបាល។'
              : 'Complete roster of active enrolled students categorized by grade level and section.'}
          </p>
          <div className="mt-6 flex items-center gap-3">
            <button
              onClick={handleDownloadStudentCsv}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 active:scale-95"
            >
              <Download className="h-4 w-4" />
              <span>{t.exportCsv}</span>
            </button>
            <button
              onClick={() => window.print()}
              className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
              title="Print"
            >
              <Printer className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Finance Revenue Report */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 mb-4">
            <DollarSign className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {locale === 'km' ? 'របាយការណ៍ចំណូល & បំណុល' : 'Tuition & Payment Statement'}
          </h3>
          <p className="mt-2 text-xs text-slate-500 leading-relaxed">
            {locale === 'km'
              ? 'សង្ខេបវិក្កយបត្រ ទឹកប្រាក់បានបង់ ទឹកប្រាក់នៅខ្វះ និងស្ថានភាពទូទាត់ប្រាក់។'
              : 'Financial reconciliation statement with payment allocations, balances, and collection status.'}
          </p>
          <div className="mt-6 flex items-center gap-3">
            <button
              onClick={handleDownloadFinanceCsv}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-95"
            >
              <Download className="h-4 w-4" />
              <span>{t.exportCsv}</span>
            </button>
            <button
              onClick={() => window.print()}
              className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
              title="Print"
            >
              <Printer className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Attendance Summary Report */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 mb-4">
            <CalendarCheck className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {locale === 'km' ? 'របាយការណ៍ស្ថិតិវត្តមាន' : 'Attendance Analytics Report'}
          </h3>
          <p className="mt-2 text-xs text-slate-500 leading-relaxed">
            {locale === 'km'
              ? 'សង្ខេបវត្តមានសិស្សប្រចាំខែ អត្រាវត្តមានមធ្យមភាគ និងចំនួនអវត្តមានគ្មានច្បាប់។'
              : 'Statistical monthly attendance breakdown with excused and unexcused absence metrics.'}
          </p>
          <div className="mt-6 flex items-center gap-3">
            <button
              onClick={() => window.print()}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-slate-800 active:scale-95"
            >
              <Printer className="h-4 w-4" />
              <span>{t.print} Report</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
