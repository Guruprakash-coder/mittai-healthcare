import { FormEvent, useEffect, useState } from 'react';
import {
  CreditCard,
  Eye,
  History,
  Pencil,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store';
import {
  BillPayload,
  clearBillingError,
  createBill,
  deleteBill,
  fetchBills,
  updateBill,
} from '../store/billingSlice';
import { fetchPatients } from '../store/patientsSlice';
import {
  clearPaymentState,
  createRazorpayOrder,
  fetchAllPayments,
  fetchPaymentsByBill,
  recordPaymentFailure,
  setPaymentError,
  verifyRazorpayPayment,
} from '../store/paymentsSlice';
import { fetchDashboardSummary } from '../store/dashboardSlice';
import { Bill, PaymentStatus } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmModal } from '../components/ConfirmModal';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (response: any) => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);

export function BillingPage() {
  const dispatch = useAppDispatch();
  const { items: bills, loading, actionLoading, error } = useAppSelector(
    (state) => state.billing,
  );
  const { items: patients } = useAppSelector((state) => state.patients);
  const {
    history: paymentHistory,
    billPayments,
    loading: paymentLoading,
    historyLoading,
    error: paymentError,
    successMessage: paymentSuccess,
  } = useAppSelector((state) => state.payments);

  const [activeTab, setActiveTab] = useState<'bills' | 'history'>('bills');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [search, setSearch] = useState<string>('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [formData, setFormData] = useState<BillPayload>({
    patientId: 0,
    description: '',
    amount: 500,
    tax: 90,
    paymentStatus: 'Pending',
  });
  const [formError, setFormError] = useState<string | null>(null);

  const [viewBill, setViewBill] = useState<Bill | null>(null);
  const [paymentsModalBill, setPaymentsModalBill] = useState<Bill | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Bill | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    dispatch(fetchPatients());
    dispatch(fetchAllPayments());
  }, [dispatch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      dispatch(fetchBills({ status: statusFilter, search }));
    }, 200);
    return () => clearTimeout(timer);
  }, [dispatch, statusFilter, search]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const openCreateBill = () => {
    setEditingBill(null);
    setFormData({
      patientId: patients[0]?.id ?? 0,
      description: '',
      amount: 500,
      tax: 90,
      paymentStatus: 'Pending',
    });
    setFormError(null);
    dispatch(clearBillingError());
    setFormOpen(true);
  };

  const openEditBill = (bill: Bill) => {
    setEditingBill(bill);
    setFormData({
      patientId: bill.patientId,
      description: bill.description,
      amount: bill.amount,
      tax: bill.tax,
      paymentStatus: bill.paymentStatus,
    });
    setFormError(null);
    dispatch(clearBillingError());
    setFormOpen(true);
  };

  const handleSaveBill = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    dispatch(clearBillingError());

    if (!formData.patientId || formData.patientId <= 0) {
      setFormError('Please select a patient.');
      return;
    }
    if (!formData.description.trim()) {
      setFormError('Service description is required.');
      return;
    }
    if (Number.isNaN(formData.amount) || formData.amount <= 0) {
      setFormError('Amount must be greater than 0.');
      return;
    }
    if (Number.isNaN(formData.tax) || formData.tax < 0) {
      setFormError('Tax cannot be negative.');
      return;
    }

    const payload: BillPayload = {
      patientId: Number(formData.patientId),
      description: formData.description.trim(),
      amount: Number(formData.amount),
      tax: Number(formData.tax),
      paymentStatus: formData.paymentStatus ?? 'Pending',
    };

    if (editingBill) {
      const res = await dispatch(updateBill({ id: editingBill.id, data: payload }));
      if (updateBill.fulfilled.match(res)) {
        setFormOpen(false);
        showToast(`Bill #${res.payload.id} updated.`);
        dispatch(fetchDashboardSummary());
      }
    } else {
      const res = await dispatch(createBill(payload));
      if (createBill.fulfilled.match(res)) {
        setFormOpen(false);
        showToast(`Bill #${res.payload.id} created.`);
        dispatch(fetchDashboardSummary());
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await dispatch(deleteBill(deleteTarget.id));
    if (deleteBill.fulfilled.match(res)) {
      showToast(`Bill #${deleteTarget.id} deleted.`);
      setDeleteTarget(null);
      dispatch(fetchAllPayments());
      dispatch(fetchDashboardSummary());
    }
  };

  const openPaymentDetails = async (bill: Bill) => {
    setPaymentsModalBill(bill);
    await dispatch(fetchPaymentsByBill(bill.id));
  };

  const handlePayBill = async (bill: Bill) => {
    dispatch(clearPaymentState());

    const scriptLoaded = await loadRazorpayScript();
    if (!scriptLoaded || !window.Razorpay) {
      dispatch(
        setPaymentError(
          'Unable to load Razorpay Checkout SDK. Please check your internet connection.',
        ),
      );
      return;
    }

    const orderResult = await dispatch(
      createRazorpayOrder({ billId: bill.id, amount: bill.totalAmount }),
    );
    if (!createRazorpayOrder.fulfilled.match(orderResult)) {
      return;
    }

    const order = orderResult.payload;

    const rzp = new window.Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: 'Mittai Healthcare',
      description: `Bill #${bill.id} — ${bill.description}`,
      order_id: order.orderId,
      prefill: {
        name: bill.patient?.name || '',
        email: bill.patient?.email || '',
        contact: bill.patient?.phone || '',
      },
      theme: {
        color: '#0d9488',
      },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        const verifyRes = await dispatch(
          verifyRazorpayPayment({
            billId: bill.id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          }),
        );
        if (verifyRazorpayPayment.fulfilled.match(verifyRes)) {
          dispatch(fetchBills({ status: statusFilter, search }));
          dispatch(fetchAllPayments());
          dispatch(fetchDashboardSummary());
        }
      },
      modal: {
        ondismiss: () => {
          dispatch(
            setPaymentError(
              'Razorpay checkout was closed before completing payment.',
            ),
          );
        },
      },
    });

    rzp.on('payment.failed', async (failResponse: any) => {
      const description =
        failResponse?.error?.description || 'Payment failed in Razorpay';
      await dispatch(
        recordPaymentFailure({
          billId: bill.id,
          razorpay_order_id: order.orderId,
          razorpay_payment_id: failResponse?.error?.metadata?.payment_id,
          reason: description,
        }),
      );
      dispatch(setPaymentError(`Payment failed: ${description}`));
      dispatch(fetchBills({ status: statusFilter, search }));
      dispatch(fetchAllPayments());
    });

    rzp.open();
  };

  const previewTotal = Number(
    ((Number(formData.amount) || 0) + (Number(formData.tax) || 0)).toFixed(2),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 no-print">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Billing & Payments
          </h2>
          <p className="text-sm text-slate-500">
            Create patient bills, manage invoices, and process Razorpay payments
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateBill}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Create Bill
        </button>
      </div>

      {/* Feedback Banners */}
      {(toast || paymentSuccess) && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center justify-between no-print">
          <span>{paymentSuccess || toast}</span>
          {paymentSuccess && (
            <button
              type="button"
              onClick={() => dispatch(clearPaymentState())}
              className="text-emerald-700 hover:text-emerald-900"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {(error || paymentError) && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center justify-between no-print">
          <span>{paymentError || error}</span>
          {paymentError && (
            <button
              type="button"
              onClick={() => dispatch(clearPaymentState())}
              className="text-rose-600 hover:text-rose-800"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 no-print">
        <button
          type="button"
          onClick={() => setActiveTab('bills')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'bills'
              ? 'border-teal-600 text-teal-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Receipt className="w-4 h-4" />
          Bills ({bills.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('history');
            dispatch(fetchAllPayments());
          }}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'history'
              ? 'border-teal-600 text-teal-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <History className="w-4 h-4" />
          Payment History ({paymentHistory.length})
        </button>
      </div>

      {activeTab === 'bills' ? (
        <>
          {/* Filter Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3 no-print">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by patient name or service description..."
                className="w-full pl-10 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by Payment Status"
              className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Paid">Paid</option>
              <option value="Failed">Failed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          {/* Bills Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden no-print">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Bill ID</th>
                    <th className="px-4 py-3">Patient Name</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Tax</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Created Date</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                        Loading bills...
                      </td>
                    </tr>
                  ) : bills.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                        No bills found. Click "Create Bill" to add one.
                      </td>
                    </tr>
                  ) : (
                    bills.map((bill) => {
                      const canPay =
                        bill.paymentStatus === 'Pending' ||
                        bill.paymentStatus === 'Failed';
                      return (
                        <tr key={bill.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono text-xs text-slate-500">
                            #{bill.id}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {bill.patient?.name || `Patient #${bill.patientId}`}
                          </td>
                          <td className="px-4 py-3 text-slate-600 max-w-[200px] truncate">
                            {bill.description}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {formatINR(bill.amount)}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {formatINR(bill.tax)}
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {formatINR(bill.totalAmount)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={bill.paymentStatus} />
                          </td>
                          <td className="px-4 py-3 text-slate-500 text-xs">
                            {new Date(bill.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              {canPay && (
                                <button
                                  type="button"
                                  disabled={paymentLoading}
                                  onClick={() => handlePayBill(bill)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 cursor-pointer"
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  {paymentLoading ? 'Opening...' : 'Pay Bill'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setViewBill(bill)}
                                title="View Bill & Invoice"
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-teal-700"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openPaymentDetails(bill)}
                                title="View Payment Details"
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-indigo-600"
                              >
                                <History className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditBill(bill)}
                                title="Edit Bill"
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-blue-600"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(bill)}
                                title="Delete Bill"
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Payment History Tab */
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden no-print">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Payment ID</th>
                  <th className="px-4 py-3">Bill / Patient</th>
                  <th className="px-4 py-3">Razorpay Order ID</th>
                  <th className="px-4 py-3">Razorpay Payment ID</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyLoading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                      Loading payment history...
                    </td>
                  </tr>
                ) : paymentHistory.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                      No payment transactions recorded yet.
                    </td>
                  </tr>
                ) : (
                  paymentHistory.map((payment) => (
                    <tr key={payment.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">
                        #{payment.id}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          Bill #{payment.billId}
                        </p>
                        <p className="text-xs text-slate-500">
                          {payment.bill?.patient?.name || ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {payment.razorpayOrderId}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {payment.razorpayPaymentId || '—'}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {formatINR(payment.amount)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={payment.paymentStatus} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {new Date(payment.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Bill Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingBill ? `Edit Bill #${editingBill.id}` : 'Create New Bill'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(formError || error) && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                {formError || error}
              </div>
            )}

            <form onSubmit={handleSaveBill} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Patient *
                </label>
                <select
                  value={formData.patientId}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      patientId: Number(e.target.value),
                    })
                  }
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option value={0}>Select a patient...</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.id} — {p.name} ({p.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Service / Description *
                </label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="e.g. Cardiology Consultation & ECG"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Amount (INR) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={formData.amount}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        amount: Number(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Tax (INR) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.tax}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        tax: Number(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Payment Status
                  </label>
                  <select
                    value={formData.paymentStatus}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        paymentStatus: e.target.value as PaymentStatus,
                      })
                    }
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Paid">Paid</option>
                    <option value="Failed">Failed</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <p className="text-xs text-slate-500">Total Amount</p>
                  <p className="text-lg font-bold text-slate-900">
                    {formatINR(previewTotal)}
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:opacity-60"
                >
                  {actionLoading
                    ? 'Saving...'
                    : editingBill
                      ? 'Update Bill'
                      : 'Create Bill'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bill Details & Printable Invoice Modal */}
      {viewBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 border border-slate-200">
            <div className="flex items-center justify-between mb-4 no-print">
              <h3 className="text-lg font-semibold text-slate-900">
                Bill & Invoice Details
              </h3>
              <button
                type="button"
                onClick={() => setViewBill(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="text-base font-bold text-slate-900">
                    Mittai Healthcare
                  </p>
                  <p className="text-xs text-slate-500">
                    Invoice #{viewBill.id} ·{' '}
                    {new Date(viewBill.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <StatusBadge status={viewBill.paymentStatus} />
              </div>

              <div className="text-sm space-y-1">
                <p className="text-xs uppercase text-slate-500 font-semibold">
                  Billed To
                </p>
                <p className="font-semibold text-slate-900">
                  {viewBill.patient?.name || `Patient #${viewBill.patientId}`}
                </p>
                {viewBill.patient && (
                  <p className="text-xs text-slate-600">
                    {viewBill.patient.phone} · {viewBill.patient.email}
                  </p>
                )}
              </div>

              <div className="border-t border-b border-slate-100 py-3 text-sm space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-600">{viewBill.description}</span>
                  <span className="font-medium">
                    {formatINR(viewBill.amount)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Tax</span>
                  <span>{formatINR(viewBill.tax)}</span>
                </div>
              </div>

              <div className="flex justify-between items-center text-base font-bold text-slate-900">
                <span>Total Amount</span>
                <span>{formatINR(viewBill.totalAmount)}</span>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2.5 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                <Printer className="w-4 h-4" />
                Print / Download PDF
              </button>
              <button
                type="button"
                onClick={() => setViewBill(null)}
                className="px-4 py-2 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Details Modal for Specific Bill */}
      {paymentsModalBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print">
          <div className="bg-white rounded-xl shadow-xl max-w-xl w-full p-6 border border-slate-200 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900">
                Payment Details — Bill #{paymentsModalBill.id}
              </h3>
              <button
                type="button"
                onClick={() => setPaymentsModalBill(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {historyLoading ? (
              <p className="py-8 text-center text-slate-400 text-sm">
                Loading payment transactions...
              </p>
            ) : billPayments.length === 0 ? (
              <p className="py-8 text-center text-slate-500 text-sm">
                No Razorpay payment attempts found for this bill yet.
              </p>
            ) : (
              <div className="space-y-3">
                {billPayments.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-800">
                        Payment #{p.id} · {formatINR(p.amount)}
                      </span>
                      <StatusBadge status={p.paymentStatus} />
                    </div>
                    <p className="text-slate-600">
                      <span className="font-medium">Order ID:</span>{' '}
                      <span className="font-mono">{p.razorpayOrderId}</span>
                    </p>
                    <p className="text-slate-600">
                      <span className="font-medium">Payment ID:</span>{' '}
                      <span className="font-mono">
                        {p.razorpayPaymentId || 'Not completed'}
                      </span>
                    </p>
                    <p className="text-slate-500">
                      {new Date(p.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Bill Confirmation */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Bill"
        message={`Are you sure you want to delete Bill #${deleteTarget?.id} (${deleteTarget?.description})?`}
        loading={actionLoading}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
