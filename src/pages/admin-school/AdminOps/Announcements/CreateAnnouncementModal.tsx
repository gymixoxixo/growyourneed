import React, { useState, useRef, useEffect } from 'react';
import { X, Megaphone, Loader2 } from 'lucide-react';
import { useCreateAnnouncement } from '../../../../hooks/admin-school/useAdminOps';
import type { CreateAnnouncementPayload, AnnouncementAudience, AnnouncementPriority } from '../../../../types';
import toast from 'react-hot-toast';
import { isAxiosError } from 'axios';

interface CreateAnnouncementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const AUDIENCE_OPTIONS = [
  { value: 'all', label: 'All', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { value: 'teachers', label: 'Teachers', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'parents', label: 'Parents', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  { value: 'students', label: 'Students', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'staff', label: 'Staff', color: 'bg-amber-50 text-amber-700 border-amber-200' },
] as const;

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low', color: 'bg-gray-50 text-gray-600 border-gray-200' },
  { value: 'normal', label: 'Normal', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'high', label: 'High', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'urgent', label: 'Urgent', color: 'bg-rose-50 text-rose-700 border-rose-200' },
] as const;

const initialForm = {
  title: '',
  content: '',
  target_audience: 'all' as AnnouncementAudience,
  priority: 'normal' as AnnouncementPriority,
  expires_at: '',
};

export default function CreateAnnouncementModal({ isOpen, onClose }: CreateAnnouncementModalProps) {
  const [form, setForm] = useState(initialForm);
  const createAnnouncement = useCreateAnnouncement();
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
    if (!form.content.trim()) { toast.error('Content is required'); return; }

    const payload: Partial<CreateAnnouncementPayload> & Pick<CreateAnnouncementPayload, 'title' | 'content' | 'target_audience' | 'priority'> = {
      title: form.title.trim(),
      content: form.content.trim(),
      target_audience: form.target_audience,
      priority: form.priority,
    };
    if (form.expires_at) payload.expires_at = form.expires_at;

    createAnnouncement.mutate(payload as CreateAnnouncementPayload, {
      onSuccess: () => { toast.success('Announcement created successfully'); onClose(); },
      onError: (err: Error) => { toast.error(isAxiosError(err) ? err.response?.data?.message || 'Failed to create announcement' : 'Failed to create announcement'); },
    });
  };

  const inputCls = 'w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all';
  const labelCls = 'block text-xs font-semibold text-gray-600 mb-1.5';

  return (
    <div ref={overlayRef} onClick={handleOverlayClick} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><Megaphone className="w-5 h-5" /></div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Create Announcement</h2>
              <p className="text-xs text-gray-500">Broadcast a new notification</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-5">
            <div>
              <label className={labelCls}>Title *</label>
              <input ref={titleRef} type="text" value={form.title} onChange={set('title')} placeholder="e.g. Parent-Teacher Conference" className={inputCls} required />
            </div>

            <div>
              <label className={labelCls}>Content *</label>
              <textarea value={form.content} onChange={set('content')} placeholder="Write your announcement message..." rows={4} className={`${inputCls} resize-none`} required />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Target Audience</label>
                <div className="flex flex-wrap gap-2 mt-0.5">
                  {AUDIENCE_OPTIONS.map(opt => (
                    <button key={opt.value} type="button" onClick={() => setForm(prev => ({ ...prev, target_audience: opt.value }))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${form.target_audience === opt.value ? `${opt.color} ring-2 ring-offset-1 ring-indigo-300` : 'bg-gray-50 text-gray-400 border-gray-200 hover:border-gray-300'}`}>
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className={labelCls}>Priority</label>
                <div className="flex flex-wrap gap-2 mt-0.5">
                  {PRIORITY_OPTIONS.map(opt => (
                    <button key={opt.value} type="button" onClick={() => setForm(prev => ({ ...prev, priority: opt.value }))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${form.priority === opt.value ? `${opt.color} ring-2 ring-offset-1 ring-indigo-300` : 'bg-gray-50 text-gray-400 border-gray-200 hover:border-gray-300'}`}>
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="sm:w-1/2">
              <label className={labelCls}>Expires At</label>
              <input type="date" value={form.expires_at} onChange={set('expires_at')} className={inputCls} />
            </div>
          </div>
        </form>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors">Cancel</button>
          <button onClick={handleSubmit} disabled={createAnnouncement.isPending} className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50">
            {createAnnouncement.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Create Announcement
          </button>
        </div>
      </div>
    </div>
  );
}
