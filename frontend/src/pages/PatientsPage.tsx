import { FormEvent, useEffect, useState } from 'react';
import {
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store';
import {
  clearPatientError,
  clearSelectedPatient,
  createPatient,
  deletePatient,
  fetchPatientById,
  fetchPatients,
  PatientPayload,
  setGenderFilter,
  setSearch,
  setSort,
  updatePatient,
} from '../store/patientsSlice';
import { Gender, Patient } from '../types';
import { ConfirmModal } from '../components/ConfirmModal';
import { StatusBadge } from '../components/StatusBadge';

const emptyForm: PatientPayload = {
  name: '',
  age: 25,
  gender: 'Male',
  phone: '',
  email: '',
  address: '',
};

export function PatientsPage() {
  const dispatch = useAppDispatch();
  const {
    items: patients,
    selectedPatient,
    loading,
    actionLoading,
    error,
    search,
    genderFilter,
    sortBy,
    sortOrder,
  } = useAppSelector((state) => state.patients);

  const [formOpen, setFormOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [formData, setFormData] = useState<PatientPayload>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);

  const [viewOpen, setViewOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Patient | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      dispatch(
        fetchPatients({
          search,
          gender: genderFilter,
          sortBy,
          sortOrder,
        }),
      );
    }, 250);
    return () => clearTimeout(timer);
  }, [dispatch, search, genderFilter, sortBy, sortOrder]);

  const showSuccess = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const openAddModal = () => {
    setEditingPatient(null);
    setFormData(emptyForm);
    setFormError(null);
    dispatch(clearPatientError());
    setFormOpen(true);
  };

  const openEditModal = (patient: Patient) => {
    setEditingPatient(patient);
    setFormData({
      name: patient.name,
      age: patient.age,
      gender: patient.gender,
      phone: patient.phone,
      email: patient.email,
      address: patient.address,
    });
    setFormError(null);
    dispatch(clearPatientError());
    setFormOpen(true);
  };

  const openViewModal = async (patientId: number) => {
    setViewOpen(true);
    await dispatch(fetchPatientById(patientId));
  };

  const validateForm = (): string | null => {
    if (!formData.name.trim()) return 'Patient name is required.';
    if (
      Number.isNaN(Number(formData.age)) ||
      formData.age < 0 ||
      formData.age > 150 ||
      !Number.isInteger(Number(formData.age))
    ) {
      return 'Age must be a whole number between 0 and 150.';
    }
    if (!['Male', 'Female', 'Other'].includes(formData.gender)) {
      return 'Please select a valid gender.';
    }
    const phoneRegex = /^[0-9+\-\s()]{7,20}$/;
    if (!formData.phone.trim() || !phoneRegex.test(formData.phone.trim())) {
      return 'Please enter a valid phone number (7-20 digits).';
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim() || !emailRegex.test(formData.email.trim())) {
      return 'Please enter a valid email address.';
    }
    if (!formData.address.trim()) return 'Address is required.';
    return null;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    dispatch(clearPatientError());

    const validationMsg = validateForm();
    if (validationMsg) {
      setFormError(validationMsg);
      return;
    }

    const payload: PatientPayload = {
      name: formData.name.trim(),
      age: Number(formData.age),
      gender: formData.gender,
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      address: formData.address.trim(),
    };

    if (editingPatient) {
      const res = await dispatch(
        updatePatient({ id: editingPatient.id, data: payload }),
      );
      if (updatePatient.fulfilled.match(res)) {
        setFormOpen(false);
        showSuccess(`Patient "${res.payload.name}" updated successfully.`);
        dispatch(fetchPatients({ search, gender: genderFilter, sortBy, sortOrder }));
      }
    } else {
      const res = await dispatch(createPatient(payload));
      if (createPatient.fulfilled.match(res)) {
        setFormOpen(false);
        showSuccess(`Patient "${res.payload.name}" added successfully.`);
        dispatch(fetchPatients({ search, gender: genderFilter, sortBy, sortOrder }));
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await dispatch(deletePatient(deleteTarget.id));
    if (deletePatient.fulfilled.match(res)) {
      showSuccess(`Patient "${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Patient Management
          </h2>
          <p className="text-sm text-slate-500">
            Register, search, filter, and manage clinic patients
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Patient
        </button>
      </div>

      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
          {toast}
        </div>
      )}

      {error && !formOpen && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => dispatch(setSearch(e.target.value))}
            placeholder="Search by patient name..."
            className="w-full pl-10 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <select
          value={genderFilter}
          onChange={(e) => dispatch(setGenderFilter(e.target.value))}
          aria-label="Filter by Gender"
          className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          <option value="All">All Genders</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
          <option value="Other">Other</option>
        </select>

        <select
          value={`${sortBy}:${sortOrder}`}
          onChange={(e) => {
            const [sb, so] = e.target.value.split(':') as [
              'createdAt' | 'name' | 'age',
              'asc' | 'desc',
            ];
            dispatch(setSort({ sortBy: sb, sortOrder: so }));
          }}
          aria-label="Sort Patients"
          className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          <option value="createdAt:desc">Newest First</option>
          <option value="name:asc">Name (A-Z)</option>
          <option value="age:asc">Age (Low-High)</option>
          <option value="age:desc">Age (High-Low)</option>
        </select>
      </div>

      {/* Patients Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Age</th>
                <th className="px-4 py-3">Gender</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Created Date</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                    Loading patients...
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                    No patients found. Click "Add Patient" to create one.
                  </td>
                </tr>
              ) : (
                patients.map((patient) => (
                  <tr key={patient.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      #{patient.id}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {patient.name}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{patient.age}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                        {patient.gender}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{patient.phone}</td>
                    <td className="px-4 py-3 text-slate-600">{patient.email}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">
                      {new Date(patient.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openViewModal(patient.id)}
                          title="View Details"
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-teal-700"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(patient)}
                          title="Edit Patient"
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-blue-600"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(patient)}
                          title="Delete Patient"
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Patient Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingPatient ? 'Edit Patient' : 'Add New Patient'}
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

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Patient Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="e.g. Aarav Sharma"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Age *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={150}
                    value={formData.age}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        age: Number(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Gender *
                  </label>
                  <select
                    value={formData.gender}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        gender: e.target.value as Gender,
                      })
                    }
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    placeholder="+91 9876543210"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Email *
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    placeholder="patient@example.com"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Address *
                </label>
                <textarea
                  rows={2}
                  value={formData.address}
                  onChange={(e) =>
                    setFormData({ ...formData, address: e.target.value })
                  }
                  placeholder="Full residential address"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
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
                    : editingPatient
                      ? 'Update Patient'
                      : 'Create Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Patient Details Modal */}
      {viewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900">
                Patient Details
              </h3>
              <button
                type="button"
                onClick={() => {
                  setViewOpen(false);
                  dispatch(clearSelectedPatient());
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionLoading && !selectedPatient ? (
              <p className="py-8 text-center text-slate-400 text-sm">
                Loading patient details...
              </p>
            ) : selectedPatient ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Patient ID</p>
                    <p className="font-semibold text-slate-900">
                      #{selectedPatient.id}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Full Name</p>
                    <p className="font-semibold text-slate-900">
                      {selectedPatient.name}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Age & Gender</p>
                    <p className="font-medium text-slate-800">
                      {selectedPatient.age} years · {selectedPatient.gender}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Phone</p>
                    <p className="font-medium text-slate-800">
                      {selectedPatient.phone}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Email</p>
                    <p className="font-medium text-slate-800">
                      {selectedPatient.email}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Registered On</p>
                    <p className="font-medium text-slate-800">
                      {new Date(selectedPatient.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-xs text-slate-500">Address</p>
                    <p className="font-medium text-slate-800">
                      {selectedPatient.address}
                    </p>
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold text-slate-900 text-sm mb-2">
                    Patient Bills ({selectedPatient.bills?.length ?? 0})
                  </h4>
                  {selectedPatient.bills && selectedPatient.bills.length > 0 ? (
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 text-slate-500 uppercase">
                          <tr>
                            <th className="px-3 py-2">Bill ID</th>
                            <th className="px-3 py-2">Description</th>
                            <th className="px-3 py-2">Total</th>
                            <th className="px-3 py-2">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selectedPatient.bills.map((bill) => (
                            <tr key={bill.id}>
                              <td className="px-3 py-2 font-mono">#{bill.id}</td>
                              <td className="px-3 py-2">{bill.description}</td>
                              <td className="px-3 py-2 font-medium">
                                ₹{bill.totalAmount.toFixed(2)}
                              </td>
                              <td className="px-3 py-2">
                                <StatusBadge status={bill.paymentStatus} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      No bills recorded for this patient yet.
                    </p>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Patient"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? All associated bills and payments will also be removed.`}
        loading={actionLoading}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
