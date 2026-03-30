import React, { useState, useRef, useEffect } from 'react';
import { X, FileBadge, Loader2 } from 'lucide-react';
import { useIssueCertificate } from '../../../../hooks/admin-school/useCertificates';
import type { CreateCertificatePayload, CertificateStatus } from '../../../../types';
import toast from 'react-hot-toast';
import { isAxiosError } from 'axios';
interface IssueCertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'revoked', label: 'Revoked', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  { value: 'expired', label: 'Expired', color: 'bg-gray-100 text-gray-500 border-gray-200' },
] as const;

const initialForm = {
  student_id: '',
  title: '',
  type: '',
  issue_date: new Date().toISOString().split('T')[0],
  expiry_date: '',
  status: 'active' as CertificateStatus,
};

export default function IssueCertificateModal({ isOpen, onClose }: IssueCertificateModalProps) {
  const [form, setForm] = useState(initialForm);
  const issueCertificate = useIssueCertificate();
  const overlayRef = useRef<HTMLDivElement>(null);
  const studentRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setForm(initialForm);
      setTimeout(() => studentRef.current?.focus(), 100);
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
    if (!form.student_id.trim()) { toast.error('Student ID is required'); return; }
    if (!form.title.trim()) { toast.error('Title is required'); return; }
    if (!form.issue_date) { toast.error('Issue date is required'); return; }

    const payload: Partial<CreateCertificatePayload> & Pick<CreateCertificatePayload, 'student_id' | 'title' | 'issue_date' | 'status'> = {
      student_id: form.student_id.trim(),
      title: form.title.trim(),
      issue_date: form.issue_date,
      status: form.status,
    };
    if (form.type.trim()) payload.type = form.type.trim();
    if (form.expiry_date) payload.expiry_date = form.expiry_date;

    issueCertificate.mutate(payload as CreateCertificatePayload, {
      onSuccess: () => { toast.success('Certificate issued successfully'); onClose(); },
      onError: (err: Error) => { toast.error(isAxiosError(err) ? err.response?.data?.message || 'Failed to issue certificate' : 'Failed to issue certificate'); },
    });
  };

  const inputCls = 'w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all';
  const labelCls = 'block text-xs font-semibold text-gray-600 mb-1.5';

  return (
    <div ref={overlayRef} onClick={handleOverlayClick} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><FileBadge className="w-5 h-5" /></div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Issue Certificate</h2>
              <p className="text-xs text-gray-500">Issue a new student certificate</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-5">
            <div>
              <label className={labelCls}>Student ID *</label>
              <input ref={studentRef} type="text" value={form.student_id} onChange={set('student_id')} placeholder="Enter student UUID" className={inputCls} required />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Title *</label>
                <input type="text" value={form.title} onChange={set('title')} placeholder="e.g. Honor Roll Certificate" className={inputCls} required />
              </div>
              <div>
                <label className={labelCls}>Type</label>
                <input type="text" value={form.type} onChange={set('type')} placeholder="e.g. Academic, Sports" className={inputCls} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Issue Date *</label>
                <input type="date" value={form.issue_date} onChange={set('issue_date')} className={inputCls} required />
              </div>
              <div>
                <label className={labelCls}>Expiry Date</label>
                <input type="date" value={form.expiry_date} onChange={set('expiry_date')} className={inputCls} />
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
          <button onClick={handleSubmit} disabled={issueCertificate.isPending} className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50">
            {issueCertificate.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Issue Certificate
          </button>
        </div>
      </div>
    </div>
  );
}
