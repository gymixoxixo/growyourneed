import React, { useState, useRef, useEffect } from 'react';
import { X, Award, Loader2 } from 'lucide-react';
import { useCreateBadge } from '../../../../hooks/admin-school/useBadges';
import type { CreateBadgePayload } from '../../../../types';
import toast from 'react-hot-toast';
import { isAxiosError } from 'axios';
interface CreateBadgeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const initialForm = {
  name: '',
  description: '',
  icon: '',
  criteria: '',
};

export default function CreateBadgeModal({ isOpen, onClose }: CreateBadgeModalProps) {
  const [form, setForm] = useState(initialForm);
  const createBadge = useCreateBadge();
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

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Badge name is required'); return; }

    const payload: Partial<CreateBadgePayload> & Pick<CreateBadgePayload, 'name'> = { name: form.name.trim() };
    if (form.description.trim()) payload.description = form.description.trim();
    if (form.icon.trim()) payload.icon = form.icon.trim();
    if (form.criteria.trim()) payload.criteria = form.criteria.trim();

    createBadge.mutate(payload as CreateBadgePayload, {
      onSuccess: () => { toast.success('Badge created successfully'); onClose(); },
      onError: (err: Error) => { toast.error(isAxiosError(err) ? err.response?.data?.message || 'Failed to create badge' : 'Failed to create badge'); },
    });
  };

  const inputCls = 'w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all';
  const labelCls = 'block text-xs font-semibold text-gray-600 mb-1.5';

  return (
    <div ref={overlayRef} onClick={handleOverlayClick} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><Award className="w-5 h-5" /></div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Create Badge</h2>
              <p className="text-xs text-gray-500">Design a new digital badge</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Badge Name *</label>
                <input ref={nameRef} type="text" value={form.name} onChange={set('name')} placeholder="e.g. Perfect Attendance" className={inputCls} required />
              </div>
              <div>
                <label className={labelCls}>Icon</label>
                <input type="text" value={form.icon} onChange={set('icon')} placeholder="e.g. star, trophy" className={inputCls} />
              </div>
            </div>

            <div>
              <label className={labelCls}>Description</label>
              <textarea value={form.description} onChange={set('description')} placeholder="Describe what this badge represents..." rows={3} className={`${inputCls} resize-none`} />
            </div>

            <div>
              <label className={labelCls}>Criteria</label>
              <textarea value={form.criteria} onChange={set('criteria')} placeholder="How can this badge be earned?" rows={3} className={`${inputCls} resize-none`} />
            </div>
          </div>
        </form>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors">Cancel</button>
          <button onClick={handleSubmit} disabled={createBadge.isPending} className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50">
            {createBadge.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Create Badge
          </button>
        </div>
      </div>
    </div>
  );
}
