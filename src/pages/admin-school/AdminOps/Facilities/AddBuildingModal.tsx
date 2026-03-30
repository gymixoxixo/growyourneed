import React, { useState, useRef, useEffect } from 'react';
import { X, Building, Loader2 } from 'lucide-react';
import { useCreateBuilding } from '../../../../hooks/admin-school/useAdminOps';
import type { CreateBuildingPayload, BuildingType, BuildingStatus } from '../../../../types';
import toast from 'react-hot-toast';
import { isAxiosError } from 'axios';

interface AddBuildingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const BUILDING_TYPES = [
  { value: 'academic', label: 'Academic' },
  { value: 'administrative', label: 'Administrative' },
  { value: 'residential', label: 'Residential' },
  { value: 'sports', label: 'Sports' },
  { value: 'library', label: 'Library' },
  { value: 'laboratory', label: 'Laboratory' },
  { value: 'auditorium', label: 'Auditorium' },
  { value: 'cafeteria', label: 'Cafeteria' },
  { value: 'other', label: 'Other' },
] as const;

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'under_construction', label: 'Under Construction', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'renovation', label: 'Renovation', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'decommissioned', label: 'Decommissioned', color: 'bg-gray-100 text-gray-500 border-gray-200' },
] as const;

const initialForm = {
  name: '',
  code: '',
  address: '',
  floors: '',
  year_built: '',
  area_sqft: '',
  building_type: 'academic' as BuildingType,
  status: 'active' as BuildingStatus,
  contact_name: '',
  contact_phone: '',
  contact_email: '',
  description: '',
};

export default function AddBuildingModal({ isOpen, onClose }: AddBuildingModalProps) {
  const [form, setForm] = useState(initialForm);
  const createBuilding = useCreateBuilding();
  const overlayRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setForm(initialForm);
      setTimeout(() => nameRef.current?.focus(), 100);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === overlayRef.current) onClose();
  };

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Building name is required');
      return;
    }
    const payload: Partial<CreateBuildingPayload> & Pick<CreateBuildingPayload, 'name' | 'building_type' | 'status'> = {
      name: form.name.trim(),
      building_type: form.building_type,
      status: form.status,
    };
    if (form.code.trim()) payload.code = form.code.trim();
    if (form.address.trim()) payload.address = form.address.trim();
    if (form.floors) payload.floors = parseInt(form.floors, 10);
    if (form.year_built) payload.year_built = parseInt(form.year_built, 10);
    if (form.area_sqft) payload.area_sqft = parseFloat(form.area_sqft);
    if (form.contact_name.trim()) payload.contact_name = form.contact_name.trim();
    if (form.contact_phone.trim()) payload.contact_phone = form.contact_phone.trim();
    if (form.contact_email.trim()) payload.contact_email = form.contact_email.trim();
    if (form.description.trim()) payload.description = form.description.trim();

    createBuilding.mutate(payload as CreateBuildingPayload, {
      onSuccess: () => {
        toast.success('Building added successfully');
        onClose();
      },
      onError: (err: Error) => {
        toast.error(isAxiosError(err) ? err.response?.data?.message || 'Failed to add building' : 'Failed to add building');
      },
    });
  };

  const inputCls = 'w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all';
  const labelCls = 'block text-xs font-semibold text-gray-600 mb-1.5';

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Add Building</h2>
              <p className="text-xs text-gray-500">Register a new campus building</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-5">
            {/* Name + Code */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className={labelCls}>Building Name *</label>
                <input
                  ref={nameRef}
                  type="text"
                  value={form.name}
                  onChange={set('name')}
                  placeholder="e.g. Science Block A"
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>Code</label>
                <input
                  type="text"
                  value={form.code}
                  onChange={set('code')}
                  placeholder="e.g. SBA"
                  className={inputCls}
                />
              </div>
            </div>

            {/* Address (full width) */}
            <div>
              <label className={labelCls}>Address</label>
              <input
                type="text"
                value={form.address}
                onChange={set('address')}
                placeholder="Full street address"
                className={inputCls}
              />
            </div>

            {/* Type + Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Building Type</label>
                <select value={form.building_type} onChange={set('building_type')} className={inputCls}>
                  {BUILDING_TYPES.map(t => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Status</label>
                <div className="flex flex-wrap gap-2 mt-0.5">
                  {STATUS_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setForm(prev => ({ ...prev, status: opt.value }))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                        form.status === opt.value
                          ? `${opt.color} ring-2 ring-offset-1 ring-indigo-300`
                          : 'bg-gray-50 text-gray-400 border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Floors + Year Built + Area */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>Floors</label>
                <input
                  type="number"
                  min="1"
                  max="200"
                  value={form.floors}
                  onChange={set('floors')}
                  placeholder="e.g. 3"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Year Built</label>
                <input
                  type="number"
                  min="1800"
                  max={new Date().getFullYear() + 5}
                  value={form.year_built}
                  onChange={set('year_built')}
                  placeholder="e.g. 2015"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Area (sq ft)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.area_sqft}
                  onChange={set('area_sqft')}
                  placeholder="e.g. 25000"
                  className={inputCls}
                />
              </div>
            </div>

            {/* Contact section */}
            <div className="pt-1">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Building Contact</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Name</label>
                  <input
                    type="text"
                    value={form.contact_name}
                    onChange={set('contact_name')}
                    placeholder="Manager name"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Phone</label>
                  <input
                    type="tel"
                    value={form.contact_phone}
                    onChange={set('contact_phone')}
                    placeholder="+1 555-1234"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Email</label>
                  <input
                    type="email"
                    value={form.contact_email}
                    onChange={set('contact_email')}
                    placeholder="manager@school.edu"
                    className={inputCls}
                  />
                </div>
              </div>
            </div>

            {/* Description */}
            <div>
              <label className={labelCls}>Description</label>
              <textarea
                value={form.description}
                onChange={set('description')}
                rows={3}
                placeholder="Additional notes about this building..."
                className={`${inputCls} resize-none`}
                maxLength={500}
              />
              <p className="text-xs text-gray-400 text-end mt-1">{form.description.length}/500</p>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 shrink-0 bg-gray-50/50">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createBuilding.isPending || !form.name.trim()}
              className="px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              {createBuilding.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Adding...
                </>
              ) : (
                'Add Building'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
