import React, { useState, useRef, useEffect } from 'react';
import { X, Flag, Loader2 } from 'lucide-react';
import { useCreateMilestone } from '../../../../hooks/admin-school/useStrategic';
import type { CreateMilestonePayload, MilestoneStatus } from '../../../../types';
import toast from 'react-hot-toast';
import { isAxiosError } from 'axios';
interface CreateMilestoneModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending', color: 'bg-gray-100 text-gray-600 border-gray-200' },
  { value: 'in-progress', label: 'In Progress', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'completed', label: 'Completed', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'cancelled', label: 'Cancelled', color: 'bg-rose-50 text-rose-700 border-rose-200' },
] as const;

const initialForm = {
  title: '',
  description: '',
  due_date: '',
  status: 'pending' as MilestoneStatus,
  objective_id: '',
};

export default function CreateMilestoneModal({ isOpen, onClose }: CreateMilestoneModalProps) {
  const [form, setForm] = useState(initialForm);
  const createMilestone = useCreateMilestone();
  const overlayRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setForm(initialForm);
      setTimeout(() => titleRef.current?.focus(), 100);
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
    if (!form.title.trim()) { toast.error('Title is required'); return; }

    const payload: Partial<CreateMilestonePayload> & Pick<CreateMilestonePayload, 'title' | 'status'> = {
      title: form.title.trim(),
      status: form.status,
    };
    if (form.description.trim()) payload.description = form.description.trim();
    if (form.due_date) payload.due_date = form.due_date;
    if (form.objective_id.trim()) payload.objective_id = form.objective_id.trim();

    createMilestone.mutate(payload as CreateMilestonePayload, {
      onSuccess: () => { toast.success('Milestone created successfully'); onClose(); },
      onError: (err: Error) => { toast.error(isAxiosError(err) ? err.response?.data?.message || 'Failed to create milestone' : 'Failed to create milestone'); },
    });
  };

  const inputCls = 'w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all';
  const labelCls = 'block text-xs font-semibold text-gray-600 mb-1.5';

  return (
    <div ref={overlayRef} onClick={handleOverlayClick} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><Flag className="w-5 h-5" /></div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">New Milestone</h2>
              <p className="text-xs text-gray-500">Track a strategic goal milestone</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-5">
            <div>
              <label className={labelCls}>Title *</label>
              <input ref={titleRef} type="text" value={form.title} onChange={set('title')} placeholder="e.g. Q3 Enrollment Target" className={inputCls} required />
            </div>

            <div>
              <label className={labelCls}>Description</label>
              <textarea value={form.description} onChange={set('description')} placeholder="Describe this milestone..." rows={3} className={`${inputCls} resize-none`} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Due Date</label>
                <input type="date" value={form.due_date} onChange={set('due_date')} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Objective ID</label>
                <input type="text" value={form.objective_id} onChange={set('objective_id')} placeholder="Link to objective UUID" className={inputCls} />
              </div>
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
          <button onClick={handleSubmit} disabled={createMilestone.isPending} className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50">
            {createMilestone.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Create Milestone
          </button>
        </div>
      </div>
    </div>
  );
}
