import React, { useState, useRef, useEffect } from 'react';
import { X, Bus, Loader2 } from 'lucide-react';
import { useCreateTransportation } from '../../../../hooks/admin-school/useAdminOps';
import type { CreateTransportationPayload, TransportationStatus } from '../../../../types';
import toast from 'react-hot-toast';
import { isAxiosError } from 'axios';

interface AddRouteModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'inactive', label: 'Inactive', color: 'bg-gray-100 text-gray-500 border-gray-200' },
  { value: 'maintenance', label: 'Maintenance', color: 'bg-amber-50 text-amber-700 border-amber-200' },
] as const;

const initialForm = {
  route_name: '',
  driver_name: '',
  vehicle_number: '',
  capacity: '',
  status: 'active' as TransportationStatus,
};

export default function AddRouteModal({ isOpen, onClose }: AddRouteModalProps) {
  const [form, setForm] = useState(initialForm);
  const createTransportation = useCreateTransportation();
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

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.route_name.trim()) { toast.error('Route name is required'); return; }

    const payload: Partial<CreateTransportationPayload> & Pick<CreateTransportationPayload, 'route_name' | 'status'> = {
      route_name: form.route_name.trim(),
      status: form.status,
    };
    if (form.driver_name.trim()) payload.driver_name = form.driver_name.trim();
    if (form.vehicle_number.trim()) payload.vehicle_number = form.vehicle_number.trim();
    if (form.capacity) payload.capacity = parseInt(form.capacity, 10);

    createTransportation.mutate(payload as CreateTransportationPayload, {
      onSuccess: () => { toast.success('Route added successfully'); onClose(); },
      onError: (err: Error) => { toast.error(isAxiosError(err) ? err.response?.data?.message || 'Failed to add route' : 'Failed to add route'); },
    });
  };

  const inputCls = 'w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all';
  const labelCls = 'block text-xs font-semibold text-gray-600 mb-1.5';

  return (
    <div ref={overlayRef} onClick={handleOverlayClick} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><Bus className="w-5 h-5" /></div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Add Route</h2>
              <p className="text-xs text-gray-500">Register a new transport route</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-5">
            <div>
              <label className={labelCls}>Route Name *</label>
              <input ref={nameRef} type="text" value={form.route_name} onChange={set('route_name')} placeholder="e.g. Route A – Downtown" className={inputCls} required />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Driver Name</label>
                <input type="text" value={form.driver_name} onChange={set('driver_name')} placeholder="e.g. John Smith" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Vehicle Number</label>
                <input type="text" value={form.vehicle_number} onChange={set('vehicle_number')} placeholder="e.g. BUS-042" className={inputCls} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Capacity</label>
                <input type="number" min="0" value={form.capacity} onChange={set('capacity')} placeholder="e.g. 40" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Status</label>
                <div className="flex flex-wrap gap-2 mt-0.5">
                  {STATUS_OPTIONS.map(opt => (
                    <button key={opt.value} type="button" onClick={() => setForm(prev => ({ ...prev, status: opt.value }))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${form.status === opt.value ? `${opt.color} ring-2 ring-offset-1 ring-indigo-300` : 'bg-gray-50 text-gray-400 border-gray-200 hover:border-gray-300'}`}>
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </form>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors">Cancel</button>
          <button onClick={handleSubmit} disabled={createTransportation.isPending} className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50">
            {createTransportation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Add Route
          </button>
        </div>
      </div>
    </div>
  );
}
