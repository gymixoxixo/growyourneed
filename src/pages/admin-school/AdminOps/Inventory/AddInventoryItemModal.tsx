import React, { useState, useRef, useEffect } from 'react';
import { X, Package, Loader2 } from 'lucide-react';
import { useCreateInventory } from '../../../../hooks/admin-school/useAdminOps';
import type { CreateInventoryPayload, InventoryStatus } from '../../../../types';
import toast from 'react-hot-toast';
import { isAxiosError } from 'axios';

interface AddInventoryItemModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STATUS_OPTIONS = [
  { value: 'in-stock', label: 'In Stock', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'low-stock', label: 'Low Stock', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'out-of-stock', label: 'Out of Stock', color: 'bg-rose-50 text-rose-700 border-rose-200' },
] as const;

const initialForm = {
  item_name: '',
  category: '',
  quantity: '',
  minimum_quantity: '',
  unit: '',
  location: '',
  status: 'in-stock' as InventoryStatus,
};

export default function AddInventoryItemModal({ isOpen, onClose }: AddInventoryItemModalProps) {
  const [form, setForm] = useState(initialForm);
  const createInventory = useCreateInventory();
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
    if (!form.item_name.trim()) { toast.error('Item name is required'); return; }

    const payload: Partial<CreateInventoryPayload> & Pick<CreateInventoryPayload, 'item_name' | 'status'> = {
      item_name: form.item_name.trim(),
      status: form.status,
    };
    if (form.category.trim()) payload.category = form.category.trim();
    if (form.quantity) payload.quantity = parseInt(form.quantity, 10);
    if (form.minimum_quantity) payload.minimum_quantity = parseInt(form.minimum_quantity, 10);
    if (form.unit.trim()) payload.unit = form.unit.trim();
    if (form.location.trim()) payload.location = form.location.trim();

    createInventory.mutate(payload as CreateInventoryPayload, {
      onSuccess: () => { toast.success('Item added successfully'); onClose(); },
      onError: (err: Error) => { toast.error(isAxiosError(err) ? err.response?.data?.message || 'Failed to add item' : 'Failed to add item'); },
    });
  };

  const inputCls = 'w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all';
  const labelCls = 'block text-xs font-semibold text-gray-600 mb-1.5';

  return (
    <div ref={overlayRef} onClick={handleOverlayClick} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><Package className="w-5 h-5" /></div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Add Inventory Item</h2>
              <p className="text-xs text-gray-500">Register a new asset or supply</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Item Name *</label>
                <input ref={nameRef} type="text" value={form.item_name} onChange={set('item_name')} placeholder="e.g. Whiteboard Marker" className={inputCls} required />
              </div>
              <div>
                <label className={labelCls}>Category</label>
                <input type="text" value={form.category} onChange={set('category')} placeholder="e.g. Office Supplies" className={inputCls} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>Quantity</label>
                <input type="number" min="0" value={form.quantity} onChange={set('quantity')} placeholder="e.g. 100" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Min. Quantity</label>
                <input type="number" min="0" value={form.minimum_quantity} onChange={set('minimum_quantity')} placeholder="e.g. 20" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Unit</label>
                <input type="text" value={form.unit} onChange={set('unit')} placeholder="e.g. pcs, boxes" className={inputCls} />
              </div>
            </div>

            <div>
              <label className={labelCls}>Location</label>
              <input type="text" value={form.location} onChange={set('location')} placeholder="e.g. Warehouse B, Shelf 3" className={inputCls} />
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
        </form>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors">Cancel</button>
          <button onClick={handleSubmit} disabled={createInventory.isPending} className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50">
            {createInventory.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Add Item
          </button>
        </div>
      </div>
    </div>
  );
}
