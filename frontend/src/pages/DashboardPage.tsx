import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  IndianRupee,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store';
import { fetchDashboardSummary } from '../store/dashboardSlice';
import { StatusBadge } from '../components/StatusBadge';

const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);

export function DashboardPage() {
  const dispatch = useAppDispatch();
  const { summary, loading, error } = useAppSelector(
    (state) => state.dashboard,
  );

  useEffect(() => {
    dispatch(fetchDashboardSummary());
  }, [dispatch]);

  const cards = [
    {
      label: 'Total Patients',
      value: summary?.totalPatients ?? 0,
      icon: Users,
      accent: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Total Bills',
      value: summary?.totalBills ?? 0,
      icon: FileText,
      accent: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Total Paid Amount',
      value: formatINR(summary?.totalPaidAmount ?? 0),
      icon: CheckCircle2,
      accent: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Total Pending Amount',
      value: formatINR(summary?.totalPendingAmount ?? 0),
      icon: Clock,
      accent: 'bg-amber-50 text-amber-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Dashboard</h2>
          <p className="text-sm text-slate-500">
            Overview of patients, billing, and payment collections
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => dispatch(fetchDashboardSummary())}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to="/patients"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700"
          >
            Manage Patients
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/billing"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <IndianRupee className="w-4 h-4" />
            Billing Section
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(({ label, value, icon: Icon, accent }) => (
          <div
            key={label}
            className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex items-center justify-between"
          >
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                {label}
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {loading && !summary ? '...' : value}
              </p>
            </div>
            <div className={`p-3 rounded-xl ${accent}`}>
              <Icon className="w-6 h-6" />
            </div>
          </div>
        ))}
      </div>

      {/* Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recently Added Patients */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">
              Recently Added Patients
            </h3>
            <Link
              to="/patients"
              className="text-xs font-medium text-teal-600 hover:underline"
            >
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Age / Gender</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">Added</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!summary || summary.recentPatients.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-8 text-center text-slate-400"
                    >
                      {loading ? 'Loading patients...' : 'No patients added yet.'}
                    </td>
                  </tr>
                ) : (
                  summary.recentPatients.map((patient) => (
                    <tr key={patient.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium text-slate-900">
                        {patient.name}
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        {patient.age} yrs · {patient.gender}
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        {patient.phone}
                      </td>
                      <td className="px-5 py-3 text-slate-500 text-xs">
                        {new Date(patient.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Bills */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">Recent Bills</h3>
            <Link
              to="/billing"
              className="text-xs font-medium text-teal-600 hover:underline"
            >
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-5 py-3">Patient</th>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3">Total</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!summary || summary.recentBills.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-8 text-center text-slate-400"
                    >
                      {loading ? 'Loading bills...' : 'No bills created yet.'}
                    </td>
                  </tr>
                ) : (
                  summary.recentBills.map((bill) => (
                    <tr key={bill.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium text-slate-900">
                        {bill.patient?.name || `Patient #${bill.patientId}`}
                      </td>
                      <td className="px-5 py-3 text-slate-600 max-w-[180px] truncate">
                        {bill.description}
                      </td>
                      <td className="px-5 py-3 font-medium text-slate-900">
                        {formatINR(bill.totalAmount)}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge status={bill.paymentStatus} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
