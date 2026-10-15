'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { StudentInvoice, Payment } from '@/lib/types';
import {
  CircleDollarSign,
  Plus,
  CheckCircle2,
  Printer,
  X,
  CreditCard,
  ShieldCheck,
  QrCode,
  Smartphone,
  Building,
  Sparkles,
  ArrowRight
} from 'lucide-react';

export default function FinanceView() {
  const { t, locale } = useLanguage();
  const [invoices, setInvoices] = useState<StudentInvoice[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<StudentInvoice | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'ABA' | 'Cash' | 'BankTransfer'>('ABA');
  const [receiptData, setReceiptData] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [isProcessingQr, setIsProcessingQr] = useState(false);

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

  const handleRecordPayment = async (methodOverride?: 'ABA' | 'Cash' | 'BankTransfer') => {
    if (!selectedInvoice || paymentAmount <= 0) return;
    const method = methodOverride || paymentMethod;

    setIsProcessingQr(true);
    const refCode = `${method}-KHQR-${Date.now().toString().slice(-6)}`;
    const res = await api.recordPayment(selectedInvoice.id, paymentAmount, method, refCode);
    setIsProcessingQr(false);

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
          <div className="mt-2 text-2xl font-black text-slate-900">
            ${invoices.reduce((sum, i) => sum + i.paidAmount, 0).toLocaleString()}
          </div>
          <span className="text-xs text-emerald-600 font-semibold mt-1 inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5" /> 100% Bursar Verified
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t.outstandingBalance}</span>
          <div className="mt-2 text-2xl font-black text-amber-600">
            ${invoices.reduce((sum, i) => sum + i.remainingAmount, 0).toLocaleString()}
          </div>
          <span className="text-xs text-slate-400 font-medium mt-1 inline-block">Credit Tuition Receivable</span>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Semester Invoices</span>
          <div className="mt-2 text-2xl font-black text-blue-600">
            {invoices.length} Issued
          </div>
          <span className="text-xs text-blue-500 font-medium mt-1 inline-block">RUPP Academic Year 2025-2026</span>
        </div>
      </div>

      {/* Invoices Data Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">{t.financialManagement}</h3>
            <p className="text-xs text-slate-400">RUPP Student Bursar Invoices & Credit Fees</p>
          </div>
          <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-3 py-1 rounded-xl">
            Rate: 1 USD = 4,100 KHR
          </span>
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
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 active:scale-95 transition-all"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        <span>{locale === 'km' ? 'បង់ប្រាក់ KHQR' : 'Pay KHQR'}</span>
                      </button>
                    ) : (
                      <span className="text-xs text-emerald-600 font-bold inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Settled
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* INTERACTIVE ABA KHQR PAYMENT MODAL */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 sm:p-8 shadow-2xl overflow-hidden">
            <button
              onClick={() => setSelectedInvoice(null)}
              className="absolute right-4 top-4 rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Modal Header */}
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-cyan-600 to-blue-600 text-white font-black text-lg shadow-md">
                🇰🇭
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  {locale === 'km' ? 'ទូទាត់ថ្លៃសិក្សាជាមួយ KHQR' : 'Bursar Payment with KHQR'}
                </h3>
                <p className="text-xs text-slate-500">Royal University of Phnom Penh (RUPP)</p>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="mt-4 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('ABA')}
                className={`flex flex-col items-center justify-center rounded-2xl border p-3 text-xs font-bold transition-all ${
                  paymentMethod === 'ABA'
                    ? 'border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-600/20 shadow-sm'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <div className="text-base mb-1 font-black text-red-600">ABA / KHQR</div>
                <span>Bakong Pay</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('Cash')}
                className={`flex flex-col items-center justify-center rounded-2xl border p-3 text-xs font-bold transition-all ${
                  paymentMethod === 'Cash'
                    ? 'border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-600/20 shadow-sm'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <div className="text-base mb-1 font-black text-emerald-600">💵 {t.cash}</div>
                <span>Bursar Counter</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('BankTransfer')}
                className={`flex flex-col items-center justify-center rounded-2xl border p-3 text-xs font-bold transition-all ${
                  paymentMethod === 'BankTransfer'
                    ? 'border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-600/20 shadow-sm'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <div className="text-base mb-1 font-black text-indigo-600">🏦 {t.bankTransfer}</div>
                <span>Wire Transfer</span>
              </button>
            </div>

            {/* If ABA KHQR is selected -> Display Authentic Bakong / ABA Card */}
            {paymentMethod === 'ABA' ? (
              <div className="mt-5 rounded-3xl bg-gradient-to-b from-[#003B5C] to-[#012235] p-6 text-white shadow-xl relative overflow-hidden">
                {/* Bakong & ABA header bar */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-red-600 px-2 py-0.5 text-[10px] font-black tracking-wider text-white">
                      KHQR
                    </span>
                    <span className="text-xs font-black tracking-widest text-slate-200">BAKONG</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-sky-400">ABA Bank Merchant</span>
                  </div>
                </div>

                {/* Amount Display in USD & KHR */}
                <div className="mt-4 text-center">
                  <div className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                    RUPP Credit Tuition Fee
                  </div>
                  <div className="mt-1 text-3xl font-black text-white">
                    ${paymentAmount.toFixed(2)} USD
                  </div>
                  <div className="text-xs font-semibold text-sky-300 mt-0.5">
                    ≈ {(paymentAmount * 4100).toLocaleString()} KHR
                  </div>
                </div>

                {/* Simulated KHQR Visual Display */}
                <div className="mt-5 flex flex-col items-center justify-center">
                  <div className="rounded-2xl bg-white p-4 shadow-lg flex flex-col items-center border-4 border-red-600">
                    <div className="relative flex items-center justify-center">
                      <QrCode className="h-44 w-44 text-slate-900" />
                      <div className="absolute flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white font-black text-xs shadow-md">
                        🇰🇭
                      </div>
                    </div>
                    <span className="mt-2 text-[10px] font-mono font-bold text-slate-600 tracking-wider">
                      RUPP-BURSAR-KHQR-{selectedInvoice.admissionNumber}
                    </span>
                  </div>
                  <p className="mt-3 text-xs text-slate-300 font-medium text-center">
                    {locale === 'km' ? 'ស្កេនជាមួយ ABA Mobile ឬកម្មវិធីធនាគារណាមួយដែលមាន KHQR' : 'Scan with ABA Mobile or any Bakong banking app'}
                  </p>
                </div>

                {/* Simulate Instant Payment Button */}
                <button
                  type="button"
                  disabled={isProcessingQr}
                  onClick={() => handleRecordPayment('ABA')}
                  className="mt-5 w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 py-3 text-xs font-black text-white shadow-lg shadow-red-600/30 hover:brightness-110 active:scale-98 transition-all"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {isProcessingQr
                      ? 'កំពុងបញ្ជាក់ការទូទាត់...'
                      : locale === 'km'
                      ? 'ក្លែងធ្វើការស្កេន & ទូទាត់ភ្លាមៗ (Simulate Scan & Pay)'
                      : 'Simulate KHQR Instant Scan & Pay'}
                  </span>
                </button>
              </div>
            ) : (
              /* Cash / Bank Transfer Form */
              <div className="mt-5 space-y-4">
                <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100 text-xs space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">{t.invoiceNumber}:</span>
                    <span className="font-mono font-bold text-blue-600">{selectedInvoice.invoiceNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{t.khmerName}:</span>
                    <span className="font-bold text-slate-900">{selectedInvoice.studentNameKhmer} ({selectedInvoice.admissionNumber})</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{t.remainingAmount}:</span>
                    <span className="font-black text-amber-600 text-base">${selectedInvoice.remainingAmount.toFixed(2)}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {locale === 'km' ? 'ចំនួនទឹកប្រាក់បង់ (USD)' : 'Payment Amount (USD)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    max={selectedInvoice.remainingAmount}
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(parseFloat(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xl font-black text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleRecordPayment()}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-blue-600 py-3 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-98"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{locale === 'km' ? 'បញ្ជាក់ការបង់ប្រាក់ & ចេញបង្កាន់ដៃ' : 'Confirm & Generate Receipt'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PRINTABLE OFFICIAL RUPP BURSAR RECEIPT MODAL */}
      {receiptData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-xl rounded-2xl bg-white p-8 shadow-2xl border-4 border-double border-slate-300">
            <button
              onClick={() => setReceiptData(null)}
              className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Official National & University Header */}
            <div className="text-center pb-4 border-b border-slate-200">
              <div className="font-bold text-slate-900 text-sm">ព្រះរាជាណាចក្រកម្ពុជា</div>
              <div className="font-medium text-slate-700 text-xs">ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
              <div className="mt-2 text-xl font-black text-blue-950 tracking-wide uppercase">
                សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ
              </div>
              <div className="text-xs text-slate-500">
                Royal University of Phnom Penh (RUPP) • មហាវិថីសហព័ន្ធរុស្ស៊ី រាជធានីភ្នំពេញ
              </div>
              <div className="mt-3 inline-block rounded-md bg-blue-950 px-4 py-1 text-xs font-bold text-white tracking-widest uppercase">
                {t.officialReceipt} • BURSAR PAYMENT RECEIPT
              </div>
            </div>

            {/* Receipt Meta */}
            <div className="mt-4 flex justify-between text-xs text-slate-600">
              <div>
                <span className="text-slate-400">លេខបង្កាន់ដៃ (Receipt No): </span>
                <span className="font-mono font-bold text-blue-700">{receiptData.receiptNumber}</span>
              </div>
              <div>
                <span className="text-slate-400">កាលបរិច្ឆេទ (Date): </span>
                <span className="font-semibold text-slate-900">{new Date(receiptData.paidAtUtc).toLocaleDateString()}</span>
              </div>
            </div>

            {/* Student & Invoice details */}
            <div className="mt-4 rounded-xl bg-slate-50 p-4 border border-slate-200/80 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">ឈ្មោះនិស្សិត (Student Name):</span>
                <span className="font-bold text-slate-900 text-sm">{receiptData.studentNameKhmer} ({receiptData.studentNameEnglish || ''})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">អត្តលេខនិស្សិត (Student ID):</span>
                <span className="font-mono font-bold text-blue-600">{receiptData.admissionNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">វិក្កយបត្រយោង (Invoice Ref):</span>
                <span className="font-mono font-semibold text-slate-800">{receiptData.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">វិធីសាស្ត្រទូទាត់ (Payment Method):</span>
                <span className="font-bold text-slate-800">{receiptData.paymentMethod} ({receiptData.referenceCode || 'KHQR-VERIFIED'})</span>
              </div>
            </div>

            {/* Total Paid Amount Highlight */}
            <div className="mt-4 rounded-xl bg-emerald-50 p-4 border border-emerald-200 text-center">
              <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
                ទឹកប្រាក់បានទូទាត់សរុប (Amount Received)
              </span>
              <div className="text-3xl font-black text-emerald-900 mt-1">
                ${receiptData.amount.toFixed(2)} USD
              </div>
              <div className="text-xs font-semibold text-emerald-700 mt-0.5">
                ≈ {(receiptData.amount * 4100).toLocaleString()} រៀល (KHR)
              </div>
            </div>

            {/* Signatures & University Stamp Area */}
            <div className="mt-8 grid grid-cols-2 text-center text-xs pt-4">
              <div>
                <div className="font-bold text-slate-800">ហត្ថលេខាអ្នកបង់ប្រាក់</div>
                <div className="text-slate-400 mt-0.5">Student / Payer Signature</div>
                <div className="h-16" />
                <div className="text-slate-500">............................................</div>
              </div>
              <div>
                <div className="font-bold text-slate-800">ការិយាល័យគណនេយ្យ និងបេឡា</div>
                <div className="text-slate-400 mt-0.5">RUPP Bursar & Cashier Stamp</div>
                <div className="h-16 flex items-center justify-center">
                  <div className="h-14 w-14 rounded-full border-2 border-red-500 text-red-500 flex flex-col items-center justify-center font-bold text-[8px] rotate-[-12deg] opacity-80">
                    <span>RUPP BURSAR</span>
                    <span className="font-black text-[9px]">PAID</span>
                    <span>បានបង់</span>
                  </div>
                </div>
                <div className="text-slate-900 font-bold">{receiptData.recordedByName || 'Finance Dept'}</div>
              </div>
            </div>

            {/* Print Action */}
            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 active:scale-95 transition-all"
              >
                <Printer className="h-4 w-4" />
                <span>{locale === 'km' ? 'បោះពុម្ពបង្កាន់ដៃ (Print Receipt)' : 'Print Receipt'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
