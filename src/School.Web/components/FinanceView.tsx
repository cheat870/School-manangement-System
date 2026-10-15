'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { StudentInvoice, Payment } from '@/lib/types';
import { CircleDollarSign, Plus, CheckCircle2, Printer, X, CreditCard, ShieldCheck } from 'lucide-react';

export default function FinanceView() {
  const { t, locale } = useLanguage();
  const [invoices, setInvoices] = useState<StudentInvoice[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<StudentInvoice | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'ABA' | 'Cash' | 'BankTransfer'>('ABA');
  const [receiptData, setReceiptData] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);

  const loadInvoices = async () => {
    setLoading(true);
    const res = await api.getInvoices();
    if (res.success && res.data) {
      setInvoices(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadInvoices();
  }, []);

  const handleOpenPayment = (inv: StudentInvoice) => {
    setSelectedInvoice(inv);
    setPaymentAmount(inv.remainingAmount);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice || paymentAmount <= 0) return;

    const res = await api.recordPayment(selectedInvoice.id, paymentAmount, paymentMethod, `${paymentMethod}-REF-${Date.now().toString().slice(-6)}`);
    if (res.success && res.data) {
      setReceiptData(res.data);
      setSelectedInvoice(null);
      loadInvoices();
    }
  };

  return (
    <div className="space-y-6">
      {/* Financial KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t.totalRevenue}</span>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            ${invoices.reduce((sum, i) => sum + i.paidAmount, 0).toLocaleString()}
          </div>
          <span className="text-xs text-emerald-600 font-semibold mt-1 inline-block">100% Verified</span>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t.outstandingBalance}</span>
          <div className="mt-2 text-2xl font-bold text-amber-600">
            ${invoices.reduce((sum, i) => sum + i.remainingAmount, 0).toLocaleString()}
          </div>
          <span className="text-xs text-slate-400 font-medium mt-1 inline-block">Pending Collection</span>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Invoices</span>
          <div className="mt-2 text-2xl font-bold text-blue-600">
            {invoices.length} Issued
          </div>
          <span className="text-xs text-blue-500 font-medium mt-1 inline-block">Academic Year 2025-2026</span>
        </div>
      </div>

      {/* Invoices Data Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">{t.financialManagement}</h3>
          <span className="text-xs font-medium text-slate-400">All student invoices</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">{t.invoiceNumber}</th>
                <th className="px-6 py-4">{t.khmerName}</th>
                <th className="px-6 py-4">{t.feeCategory}</th>
                <th className="px-6 py-4">{t.totalAmount}</th>
                <th className="px-6 py-4">{t.paidAmount}</th>
                <th className="px-6 py-4">{t.remainingAmount}</th>
                <th className="px-6 py-4">{t.status}</th>
                <th className="px-6 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4 font-mono font-bold text-blue-600 text-xs">
                    {inv.invoiceNumber}
                  </td>
                  <td className="px-6 py-4">
                    <div className="font-bold text-slate-900">{inv.studentNameKhmer}</div>
                    <div className="text-xs text-slate-400 font-mono">{inv.admissionNumber}</div>
                  </td>
                  <td className="px-6 py-4 text-slate-700 text-xs font-medium">
                    {inv.feeCategoryName}
                  </td>
                  <td className="px-6 py-4 font-bold text-slate-900">
                    ${inv.totalAmount.toFixed(2)}
                  </td>
                  <td className="px-6 py-4 font-semibold text-emerald-600">
                    ${inv.paidAmount.toFixed(2)}
                  </td>
                  <td className="px-6 py-4 font-bold text-amber-600">
                    ${inv.remainingAmount.toFixed(2)}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      inv.status === 'Paid'
                        ? 'bg-emerald-50 text-emerald-700'
                        : inv.status === 'PartiallyPaid'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-red-50 text-red-700'
                    }`}>
                      {inv.status === 'Paid' ? t.paidStatus : inv.status === 'PartiallyPaid' ? t.partialStatus : t.unpaidStatus}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    {inv.status !== 'Paid' ? (
                      <button
                        onClick={() => handleOpenPayment(inv)}
                        className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 active:scale-95"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        <span>{t.recordPayment}</span>
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400 font-semibold">Completed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* RECORD PAYMENT MODAL */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">{t.recordPayment}</h3>
              <button onClick={() => setSelectedInvoice(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="mt-4 space-y-4">
              <div className="rounded-xl bg-slate-50 p-3.5 text-xs space-y-1.5 border border-slate-100">
                <div className="flex justify-between">
                  <span className="text-slate-500">{t.invoiceNumber}:</span>
                  <span className="font-mono font-bold text-blue-600">{selectedInvoice.invoiceNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t.khmerName}:</span>
                  <span className="font-bold text-slate-800">{selectedInvoice.studentNameKhmer}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t.remainingAmount}:</span>
                  <span className="font-bold text-amber-600 text-sm">${selectedInvoice.remainingAmount.toFixed(2)}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Payment Amount (USD) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  max={selectedInvoice.remainingAmount}
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(parseFloat(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-lg font-black text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">{t.paymentMethod}</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('ABA')}
                    className={`rounded-xl border p-2.5 text-center text-xs font-bold transition-all ${
                      paymentMethod === 'ABA' ? 'border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-600/30' : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    💳 {t.abaPay}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Cash')}
                    className={`rounded-xl border p-2.5 text-center text-xs font-bold transition-all ${
                      paymentMethod === 'Cash' ? 'border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-600/30' : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    💵 {t.cash}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('BankTransfer')}
                    className={`rounded-xl border p-2.5 text-center text-xs font-bold transition-all ${
                      paymentMethod === 'BankTransfer' ? 'border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-600/30' : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    🏦 {t.bankTransfer}
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedInvoice(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700"
                >
                  Confirm & Print Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE OFFICIAL RECEIPT MODAL */}
      {receiptData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-xl rounded-2xl bg-white p-8 shadow-2xl border-4 border-double border-slate-300">
            <button
              onClick={() => setReceiptData(null)}
              className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Official National Header */}
            <div className="text-center pb-4 border-b border-slate-200">
              <div className="font-bold text-slate-900 text-sm">ព្រះរាជាណាចក្រកម្ពុជា</div>
              <div className="font-medium text-slate-700 text-xs">ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
              <div className="mt-2 text-lg font-black text-blue-900 tracking-wide">វិទ្យាល័យ ព្រះស៊ីសុវត្ថិ</div>
              <div className="text-xs text-slate-500">មហាវិថីព្រះនរោត្តម រាជធានីភ្នំពេញ • ទូរស័ព្ទ៖ 023 723 115</div>
              <div className="mt-3 inline-block rounded-md bg-slate-900 px-4 py-1 text-xs font-bold text-white tracking-widest uppercase">
                {t.officialReceipt}
              </div>
            </div>

            {/* Receipt Meta */}
            <div className="mt-4 flex justify-between text-xs text-slate-600">
              <div>
                <span className="text-slate-400">លេខបង្កាន់ដៃ (Receipt No): </span>
                <span className="font-mono font-bold text-slate-900">{receiptData.receiptNumber}</span>
              </div>
              <div>
                <span className="text-slate-400">កាលបរិច្ឆេទ (Date): </span>
                <span className="font-semibold text-slate-900">{new Date(receiptData.paidAtUtc).toLocaleDateString()}</span>
              </div>
            </div>

            {/* Student & Invoice details */}
            <div className="mt-4 rounded-xl bg-slate-50 p-4 border border-slate-200/80 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">ឈ្មោះសិស្ស (Student Name):</span>
                <span className="font-bold text-slate-900 text-sm">{receiptData.studentNameKhmer} ({receiptData.studentNameEnglish || ''})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">អត្តលេខសិស្ស (Admission No):</span>
                <span className="font-mono font-bold text-blue-600">{receiptData.admissionNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">វិក្កយបត្រយោង (Invoice Ref):</span>
                <span className="font-mono font-semibold text-slate-800">{receiptData.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">វិធីសាស្ត្រទូទាត់ (Method):</span>
                <span className="font-bold text-slate-800">{receiptData.paymentMethod} ({receiptData.referenceCode || 'Cash'})</span>
              </div>
            </div>

            {/* Total Paid Amount Highlight */}
            <div className="mt-4 rounded-xl bg-emerald-50 p-4 border border-emerald-200 text-center">
              <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">ទឹកប្រាក់បានទូទាត់សរុប (Amount Received)</span>
              <div className="text-3xl font-black text-emerald-900 mt-1">
                ${receiptData.amount.toFixed(2)} USD
              </div>
              <div className="text-xs font-medium text-emerald-700 mt-0.5">
                ≈ {(receiptData.amount * 4100).toLocaleString()} រៀល (KHR)
              </div>
            </div>

            {/* Signatures & School Stamp Area */}
            <div className="mt-8 grid grid-cols-2 text-center text-xs pt-4">
              <div>
                <div className="font-bold text-slate-800">ហត្ថលេខាអ្នកបង់ប្រាក់</div>
                <div className="text-slate-400 mt-0.5">Payer's Signature</div>
                <div className="h-16" />
                <div className="text-slate-500">............................................</div>
              </div>
              <div>
                <div className="font-bold text-slate-800">បេឡាធិការ / គណនេយ្យករ</div>
                <div className="text-slate-400 mt-0.5">Cashier Stamp & Signature</div>
                <div className="h-16 flex items-center justify-center">
                  <div className="h-14 w-14 rounded-full border-2 border-red-500 text-red-500 flex items-center justify-center font-bold text-[9px] rotate-[-12deg] opacity-80">
                    PAID / បានបង់
                  </div>
                </div>
                <div className="text-slate-900 font-bold">{receiptData.recordedByName || 'Finance Dept'}</div>
              </div>
            </div>

            {/* Print Action */}
            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700"
              >
                <Printer className="h-4 w-4" />
                <span>{t.print} (Print Receipt)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
