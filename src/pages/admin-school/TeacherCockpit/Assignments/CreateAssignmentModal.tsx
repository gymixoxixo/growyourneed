import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X, FileText, Loader2, Sparkles, BookOpen, Hash,
  AlignLeft, Calendar, Award, Tag, CheckCircle2,
  Clock, ChevronRight, Layers, GripVertical,
  AlertTriangle, Zap, Send, PenTool
} from 'lucide-react';
import { useCreateAssignment } from '../../../../hooks/admin-school/useAssignments';
import type { CreateAssignmentPayload, AssignmentStatus } from '../../../../types';
import toast from 'react-hot-toast';
import { isAxiosError } from 'axios';

interface CreateAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STATUS_OPTIONS = [
  {
    value: 'active',
    label: 'Active',
    icon: Zap,
    desc: 'Visible to students',
    material: 'linear-gradient(145deg, #d1fae5, #ecfdf5, #a7f3d0)',
    accent: '#059669',
    border: '#6ee7b7',
    ring: 'rgba(16,185,129,.15)',
    iconBg: 'linear-gradient(135deg, #10b981, #059669)',
  },
  {
    value: 'draft',
    label: 'Draft',
    icon: PenTool,
    desc: 'Only you can see',
    material: 'linear-gradient(145deg, #f1f5f9, #f8fafc, #e2e8f0)',
    accent: '#475569',
    border: '#cbd5e1',
    ring: 'rgba(100,116,139,.15)',
    iconBg: 'linear-gradient(135deg, #64748b, #475569)',
  },
  {
    value: 'closed',
    label: 'Closed',
    icon: Clock,
    desc: 'No more submissions',
    material: 'linear-gradient(145deg, #ffe4e6, #fff1f2, #fecdd3)',
    accent: '#e11d48',
    border: '#fda4af',
    ring: 'rgba(225,29,72,.15)',
    iconBg: 'linear-gradient(135deg, #f43f5e, #e11d48)',
  },
] as const;

const initialForm = {
  title: '',
  course_id: '',
  description: '',
  due_date: '',
  max_score: '',
  status: 'active' as AssignmentStatus,
};

function useTilt(ref: React.RefObject<HTMLDivElement | null>, intensity = 3) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const onMove = useCallback(
    (e: React.MouseEvent) => {
      if (!ref.current) return;
      const r = ref.current.getBoundingClientRect();
      setPos({
        x: (e.clientX - r.left) / r.width - 0.5,
        y: (e.clientY - r.top) / r.height - 0.5,
      });
      setActive(true);
    },
    [ref]
  );
  const onLeave = useCallback(() => {
    setPos({ x: 0, y: 0 });
    setActive(false);
  }, []);
  const style: React.CSSProperties = {
    transform: `perspective(1400px) rotateY(${pos.x * intensity}deg) rotateX(${-pos.y * intensity}deg)`,
    transition: active ? 'transform .05s ease-out' : 'transform .6s cubic-bezier(.3,0,.2,1)',
    transformStyle: 'preserve-3d' as const,
  };
  return { style, onMove, onLeave };
}

export default function CreateAssignmentModal({ isOpen, onClose }: CreateAssignmentModalProps) {
  const [form, setForm] = useState(initialForm);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [closing, setClosing] = useState(false);
  const createAssignment = useCreateAssignment();
  const overlayRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const tilt = useTilt(modalRef, 2);

  useEffect(() => {
    if (isOpen) {
      setForm(initialForm);
      setStep(0);
      setClosing(false);
      setTimeout(() => titleRef.current?.focus(), 200);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen]);

  const handleClose = () => {
    setClosing(true);
    setTimeout(() => {
      setClosing(false);
      onClose();
    }, 280);
  };

  if (!isOpen) return null;

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === overlayRef.current) handleClose();
  };

  const set =
    (field: string) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Title is required', toastStyle);
      return;
    }
    if (!form.course_id.trim()) {
      toast.error('Course ID is required', toastStyle);
      return;
    }

    const payload: Partial<CreateAssignmentPayload> &
      Pick<CreateAssignmentPayload, 'title' | 'course_id' | 'status'> = {
      title: form.title.trim(),
      course_id: form.course_id.trim(),
      status: form.status,
    };
    if (form.description.trim()) payload.description = form.description.trim();
    if (form.due_date) payload.due_date = form.due_date;
    if (form.max_score) payload.max_score = parseFloat(form.max_score);

    createAssignment.mutate(payload as CreateAssignmentPayload, {
      onSuccess: () => {
        toast.success('Assignment created successfully', {
          style: {
            background: '#fff',
            color: '#059669',
            borderRadius: '1rem',
            border: '1px solid #a7f3d0',
            boxShadow: '0 20px 60px rgba(0,0,0,.08)',
            fontWeight: 600,
            fontSize: '0.82rem',
          },
          iconTheme: { primary: '#10b981', secondary: '#fff' },
        });
        handleClose();
      },
      onError: (err: Error) => {
        toast.error(
          isAxiosError(err)
            ? err.response?.data?.message || 'Failed to create assignment'
            : 'Failed to create assignment',
          toastStyle
        );
      },
    });
  };

  const filledFields = [
    form.title, form.course_id, form.description, form.due_date, form.max_score,
  ].filter((f) => f.trim?.() || f).length;
  const progress = Math.round((filledFields / 5) * 100);

  return (
    <>
      <style>{modalStyles}</style>

      {/* OVERLAY */}
      <div
        ref={overlayRef}
        onClick={handleOverlayClick}
        className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 ${
          closing ? 'cm-overlay-exit' : 'cm-overlay-enter'
        }`}
        style={{
          background: 'radial-gradient(ellipse at center, rgba(0,0,0,.25), rgba(0,0,0,.45))',
          backdropFilter: 'blur(8px) saturate(140%)',
          WebkitBackdropFilter: 'blur(8px) saturate(140%)',
        }}
      >
        {/* MODAL */}
        <div
          ref={modalRef}
          onMouseMove={tilt.onMove}
          onMouseLeave={tilt.onLeave}
          style={tilt.style}
          className={`cm-modal ${closing ? 'cm-modal-exit' : 'cm-modal-enter'}`}
        >
          {/* Top specular highlight */}
          <div
            className="absolute top-0 inset-x-[8%] h-px z-20"
            style={{
              background:
                'linear-gradient(90deg, transparent, rgba(255,255,255,.95), transparent)',
            }}
          />

          {/* Subtle texture */}
          <div
            className="absolute inset-0 rounded-[inherit] pointer-events-none opacity-[0.015] z-1"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
            }}
          />

          {/* ═══════ HEADER — BRUSHED SILVER ═══════ */}
          <div className="cm-header relative z-10">
            {/* Brushed texture */}
            <div
              className="absolute inset-0 rounded-t-[inherit] pointer-events-none opacity-[0.018]"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(90deg, transparent, transparent 2px, rgba(0,0,0,.12) 2px, rgba(0,0,0,.12) 3px)',
              }}
            />
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-3 sm:gap-3.5">
                {/* Icon badge */}
                <div className="cm-header-icon">
                  <div className="cm-header-icon-inner">
                    <FileText className="w-5 h-5 sm:w-[1.35rem] sm:h-[1.35rem] text-white" />
                  </div>
                  {/* Shine */}
                  <div
                    className="absolute inset-0 rounded-[inherit] pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(145deg, rgba(255,255,255,.25) 0%, transparent 50%, rgba(0,0,0,.05) 100%)',
                    }}
                  />
                </div>

                <div>
                  <h2 className="text-base sm:text-lg font-black text-slate-800 tracking-tight leading-tight">
                    Create Assignment
                  </h2>
                  <p className="text-[0.62rem] sm:text-[0.68rem] text-slate-400 mt-0.5">
                    Design a new task for your students
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                {/* Progress pill */}
                <div className="hidden sm:flex cm-progress-pill">
                  <div className="cm-progress-bar-track">
                    <div
                      className="cm-progress-bar-fill"
                      style={{
                        width: `${progress}%`,
                        background:
                          progress === 100
                            ? 'linear-gradient(90deg, #10b981, #059669)'
                            : 'linear-gradient(90deg, #6366f1, #4f46e5)',
                      }}
                    />
                  </div>
                  <span
                    className="text-[0.55rem] font-bold tabular-nums"
                    style={{
                      color: progress === 100 ? '#059669' : '#6366f1',
                    }}
                  >
                    {progress}%
                  </span>
                </div>

                {/* Close button */}
                <button
                  type="button"
                  onClick={handleClose}
                  className="cm-close-btn group/close"
                >
                  <X className="w-4 h-4 sm:w-[1.1rem] sm:h-[1.1rem] text-slate-400 group-hover/close:text-slate-600 transition-colors" />
                </button>
              </div>
            </div>

            {/* Step indicator */}
            <div className="flex items-center gap-1.5 mt-4">
              <GripVertical className="w-3.5 h-3.5 text-slate-300 shrink-0 hidden sm:block" />
              {['Details', 'Content', 'Settings'].map((s, i) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStep(i)}
                  className="cm-step-btn"
                  style={{
                    background:
                      step === i
                        ? 'linear-gradient(145deg, #eef2ff, #e0e7ff)'
                        : 'linear-gradient(145deg, #f8fafc, #f1f5f9)',
                    borderColor: step === i ? '#c7d2fe' : '#e2e8f0',
                    color: step === i ? '#4f46e5' : '#94a3b8',
                    boxShadow:
                      step === i
                        ? '0 2px 8px rgba(99,102,241,.06), inset 0 1px 0 rgba(255,255,255,.7)'
                        : '0 1px 2px rgba(0,0,0,.02), inset 0 1px 0 rgba(255,255,255,.7)',
                  }}
                >
                  <span className="cm-step-num" style={{
                    background: step === i ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : '#cbd5e1',
                    color: step === i ? '#fff' : '#f8fafc',
                  }}>
                    {i + 1}
                  </span>
                  <span className="hidden sm:inline">{s}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ═══════ BODY ═══════ */}
          <form onSubmit={handleSubmit} className="cm-body relative z-10">
            {progress < 100 && (
              <div className="mx-5 sm:mx-7 mt-4 flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50/60 border border-amber-200/60">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="text-[0.62rem] text-amber-600 font-medium">Fill all required fields to submit</span>
              </div>
            )}
            <div className="px-5 sm:px-7 py-5 sm:py-6 space-y-5">

              {/* ── STEP 0: DETAILS ── */}
              {step === 0 && (
                <div className="space-y-4 sm:space-y-5" style={{ animation: 'cmSlideIn .4s ease-out' }}>
                  {/* Section label */}
                  <div className="flex items-center gap-2 mb-1">
                    <div className="cm-section-icon-indigo">
                      <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
                    </div>
                    <span className="text-[0.62rem] sm:text-[0.68rem] font-bold text-slate-400 uppercase tracking-[0.15em]">
                      Assignment Details
                    </span>
                    <div className="flex-1 h-px bg-linear-to-r from-slate-100 to-transparent" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                    {/* Title */}
                    <div className="cm-field-card-blue" style={{ animation: 'cmSlideIn .4s ease-out .05s both' }}>
                      <div className="absolute inset-0 rounded-[inherit] pointer-events-none" style={{
                        background: 'linear-gradient(145deg, rgba(255,255,255,.5) 0%, transparent 40%, rgba(0,0,0,.01) 100%)',
                      }} />
                      <div className="relative z-10">
                        <label className="cm-label">
                          <FileText className="w-3 h-3 text-blue-400" />
                          Title <span className="text-rose-400">*</span>
                        </label>
                        <div className="relative">
                          <div className="cm-focus-ring" style={{
                            opacity: focusedField === 'title' ? 1 : 0,
                            boxShadow: '0 0 0 3px rgba(59,130,246,.1), 0 6px 20px rgba(59,130,246,.05)',
                          }} />
                          <input
                            ref={titleRef}
                            type="text"
                            value={form.title}
                            onChange={set('title')}
                            onFocus={() => setFocusedField('title')}
                            onBlur={() => setFocusedField(null)}
                            placeholder="e.g. Midterm Research Essay"
                            className="cm-input"
                            required
                          />
                        </div>
                      </div>
                    </div>

                    {/* Course ID */}
                    <div className="cm-field-card-violet" style={{ animation: 'cmSlideIn .4s ease-out .1s both' }}>
                      <div className="absolute inset-0 rounded-[inherit] pointer-events-none" style={{
                        background: 'linear-gradient(145deg, rgba(255,255,255,.5) 0%, transparent 40%, rgba(0,0,0,.01) 100%)',
                      }} />
                      <div className="relative z-10">
                        <label className="cm-label">
                          <Hash className="w-3 h-3 text-violet-400" />
                          Course ID <span className="text-rose-400">*</span>
                        </label>
                        <div className="relative">
                          <div className="cm-focus-ring" style={{
                            opacity: focusedField === 'course_id' ? 1 : 0,
                            boxShadow: '0 0 0 3px rgba(139,92,246,.1), 0 6px 20px rgba(139,92,246,.05)',
                          }} />
                          <input
                            type="text"
                            value={form.course_id}
                            onChange={set('course_id')}
                            onFocus={() => setFocusedField('course_id')}
                            onBlur={() => setFocusedField(null)}
                            placeholder="Enter course UUID"
                            className="cm-input"
                            required
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ── STEP 1: CONTENT ── */}
              {step === 1 && (
                <div className="space-y-4 sm:space-y-5" style={{ animation: 'cmSlideIn .4s ease-out' }}>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="cm-section-icon-emerald">
                      <AlignLeft className="w-3.5 h-3.5 text-emerald-500" />
                    </div>
                    <span className="text-[0.62rem] sm:text-[0.68rem] font-bold text-slate-400 uppercase tracking-[0.15em]">
                      Content & Instructions
                    </span>
                    <div className="flex-1 h-px bg-linear-to-r from-slate-100 to-transparent" />
                  </div>

                  {/* Description */}
                  <div className="cm-field-card-emerald" style={{ animation: 'cmSlideIn .4s ease-out .05s both' }}>
                    <div className="absolute inset-0 rounded-[inherit] pointer-events-none" style={{
                      background: 'linear-gradient(145deg, rgba(255,255,255,.5) 0%, transparent 40%, rgba(0,0,0,.01) 100%)',
                    }} />
                    <div className="relative z-10">
                      <label className="cm-label">
                        <AlignLeft className="w-3 h-3 text-emerald-400" />
                        Description & Instructions
                      </label>
                      <div className="relative">
                        <div className="cm-focus-ring" style={{
                          opacity: focusedField === 'description' ? 1 : 0,
                          boxShadow: '0 0 0 3px rgba(16,185,129,.1), 0 6px 20px rgba(16,185,129,.05)',
                        }} />
                        <textarea
                          value={form.description}
                          onChange={set('description')}
                          onFocus={() => setFocusedField('description')}
                          onBlur={() => setFocusedField(null)}
                          placeholder="Provide detailed instructions, rubric criteria, and any resources students should reference..."
                          rows={5}
                          className="cm-input cm-textarea"
                        />
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-[0.55rem] text-slate-300">Supports markdown formatting</span>
                        <span className="text-[0.55rem] font-mono text-slate-300">
                          {form.description.length} chars
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ── STEP 2: SETTINGS ── */}
              {step === 2 && (
                <div className="space-y-4 sm:space-y-5" style={{ animation: 'cmSlideIn .4s ease-out' }}>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="cm-section-icon-amber">
                      <Layers className="w-3.5 h-3.5 text-amber-500" />
                    </div>
                    <span className="text-[0.62rem] sm:text-[0.68rem] font-bold text-slate-400 uppercase tracking-[0.15em]">
                      Configuration
                    </span>
                    <div className="flex-1 h-px bg-linear-to-r from-slate-100 to-transparent" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                    {/* Due Date */}
                    <div className="cm-field-card-amber" style={{ animation: 'cmSlideIn .4s ease-out .05s both' }}>
                      <div className="absolute inset-0 rounded-[inherit] pointer-events-none" style={{
                        background: 'linear-gradient(145deg, rgba(255,255,255,.5) 0%, transparent 40%, rgba(0,0,0,.01) 100%)',
                      }} />
                      <div className="relative z-10">
                        <label className="cm-label">
                          <Calendar className="w-3 h-3 text-amber-400" />
                          Due Date
                        </label>
                        <div className="relative">
                          <div className="cm-focus-ring" style={{
                            opacity: focusedField === 'due_date' ? 1 : 0,
                            boxShadow: '0 0 0 3px rgba(245,158,11,.1), 0 6px 20px rgba(245,158,11,.05)',
                          }} />
                          <input
                            type="date"
                            value={form.due_date}
                            onChange={set('due_date')}
                            onFocus={() => setFocusedField('due_date')}
                            onBlur={() => setFocusedField(null)}
                            className="cm-input"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Max Score */}
                    <div className="cm-field-card-rose" style={{ animation: 'cmSlideIn .4s ease-out .1s both' }}>
                      <div className="absolute inset-0 rounded-[inherit] pointer-events-none" style={{
                        background: 'linear-gradient(145deg, rgba(255,255,255,.5) 0%, transparent 40%, rgba(0,0,0,.01) 100%)',
                      }} />
                      <div className="relative z-10">
                        <label className="cm-label">
                          <Award className="w-3 h-3 text-rose-400" />
                          Max Score
                        </label>
                        <div className="relative">
                          <div className="cm-focus-ring" style={{
                            opacity: focusedField === 'max_score' ? 1 : 0,
                            boxShadow: '0 0 0 3px rgba(244,63,94,.1), 0 6px 20px rgba(244,63,94,.05)',
                          }} />
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={form.max_score}
                            onChange={set('max_score')}
                            onFocus={() => setFocusedField('max_score')}
                            onBlur={() => setFocusedField(null)}
                            placeholder="e.g. 100"
                            className="cm-input"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Status */}
                  <div style={{ animation: 'cmSlideIn .4s ease-out .15s both' }}>
                    <label className="cm-label mb-2.5 ms-0.5">
                      <Tag className="w-3 h-3 text-slate-400" />
                      Status
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                      {STATUS_OPTIONS.map((opt) => {
                        const selected = form.status === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({ ...prev, status: opt.value }))
                            }
                            className="cm-status-card group/sc"
                            style={{
                              background: selected ? opt.material : 'linear-gradient(145deg, #f8fafc, #fff, #f8fafc)',
                              borderColor: selected ? opt.border : '#e2e8f0',
                              boxShadow: selected
                                ? `0 6px 20px ${opt.ring}, 0 1px 3px rgba(0,0,0,.03), inset 0 2px 0 rgba(255,255,255,.6), inset 0 -1px 0 rgba(0,0,0,.02)`
                                : '0 1px 3px rgba(0,0,0,.03), inset 0 1px 0 rgba(255,255,255,.7)',
                              transform: selected ? 'translateY(-2px) scale(1.02)' : 'translateY(0) scale(1)',
                            }}
                          >
                            {/* Shine */}
                            <div className="absolute inset-0 rounded-[inherit] pointer-events-none" style={{
                              background: 'linear-gradient(145deg, rgba(255,255,255,.4) 0%, transparent 45%)',
                            }} />

                            <div className="relative z-10 flex items-center gap-2.5 sm:flex-col sm:gap-1.5 sm:text-center">
                              <div
                                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300"
                                style={{
                                  background: selected ? opt.iconBg : '#e2e8f0',
                                  boxShadow: selected
                                    ? `0 4px 12px ${opt.ring}, inset 0 1px 0 rgba(255,255,255,.2)`
                                    : 'inset 0 1px 0 rgba(255,255,255,.5)',
                                }}
                              >
                                <opt.icon
                                  className="w-4 h-4 transition-colors duration-300"
                                  style={{ color: selected ? '#fff' : '#94a3b8' }}
                                />
                              </div>
                              <div>
                                <div
                                  className="text-[0.7rem] sm:text-[0.72rem] font-bold transition-colors duration-300"
                                  style={{ color: selected ? opt.accent : '#64748b' }}
                                >
                                  {opt.label}
                                </div>
                                <div className="text-[0.52rem] sm:text-[0.55rem] text-slate-400 mt-0.5">
                                  {opt.desc}
                                </div>
                              </div>
                            </div>

                            {/* Check mark */}
                            {selected && (
                              <div
                                className="absolute top-1.5 end-1.5 sm:top-2 sm:end-2 w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center"
                                style={{
                                  background: opt.iconBg,
                                  boxShadow: `0 2px 6px ${opt.ring}`,
                                  animation: 'cmPop .3s ease-out',
                                }}
                              >
                                <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </form>

          {/* ═══════ FOOTER — BRUSHED ALUMINUM ═══════ */}
          <div className="cm-footer relative z-10">
            {/* Top edge */}
            <div className="absolute top-0 inset-x-0 h-px" style={{
              background: 'linear-gradient(90deg, transparent 5%, #e2e8f0 30%, #e2e8f0 70%, transparent 95%)',
            }} />
            <div className="absolute top-px inset-x-0 h-px" style={{
              background: 'linear-gradient(90deg, transparent 10%, rgba(255,255,255,.6) 30%, rgba(255,255,255,.6) 70%, transparent 90%)',
            }} />

            <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              {/* Step navigation */}
              <div className="flex items-center gap-2">
                {step > 0 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s - 1)}
                    className="cm-btn-ghost"
                    style={{ animation: 'cmSlideIn .25s ease-out' }}
                  >
                    <ChevronRight className="w-3.5 h-3.5 rotate-180" />
                    <span>Previous</span>
                  </button>
                )}
                {step < 2 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s + 1)}
                    className="cm-btn-outline"
                    style={{ animation: 'cmSlideIn .25s ease-out' }}
                  >
                    <span>Next Step</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleClose}
                  className="cm-btn-cancel"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={createAssignment.isPending}
                  className="cm-btn-primary group/submit"
                >
                  {/* 3D shine face */}
                  <div
                    className="absolute inset-x-0 top-0 h-[45%] rounded-t-[inherit] pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(to bottom, rgba(255,255,255,.18), transparent)',
                    }}
                  />
                  <div className="relative z-10 flex items-center justify-center gap-2">
                    {createAssignment.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Creating…</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4 transition-transform group-hover/submit:translate-x-0.5 group-hover/submit:-translate-y-0.5" />
                        <span>Create Assignment</span>
                        <Sparkles className="w-3.5 h-3.5 opacity-50" />
                      </>
                    )}
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

const toastStyle = {
  style: {
    background: '#fff',
    color: '#ef4444',
    borderRadius: '1rem',
    border: '1px solid #fecaca',
    boxShadow: '0 20px 60px rgba(0,0,0,.08)',
    fontWeight: 600,
    fontSize: '0.82rem',
  } as React.CSSProperties,
};

const modalStyles = `
  @keyframes cmSlideIn {
    from { opacity: 0; transform: translateY(14px) scale(.98); }
    to   { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes cmPop {
    0%   { transform: scale(0); }
    60%  { transform: scale(1.2); }
    100% { transform: scale(1); }
  }
  @keyframes cmOverlayIn {
    from { opacity: 0; }
    to   { opacity: 1; }
  }
  @keyframes cmOverlayOut {
    from { opacity: 1; }
    to   { opacity: 0; }
  }
  @keyframes cmModalIn {
    from { opacity: 0; transform: translateY(30px) scale(.92) perspective(1400px) rotateX(4deg); }
    to   { opacity: 1; transform: translateY(0) scale(1) perspective(1400px) rotateX(0deg); }
  }
  @keyframes cmModalOut {
    from { opacity: 1; transform: translateY(0) scale(1); }
    to   { opacity: 0; transform: translateY(20px) scale(.95); }
  }

  .cm-overlay-enter { animation: cmOverlayIn .3s ease-out both; }
  .cm-overlay-exit  { animation: cmOverlayOut .28s ease-in both; }

  .cm-modal {
    width: 100%;
    max-width: 44rem;
    max-height: 92vh;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    position: relative;
    border-radius: 1.4rem;
    background: linear-gradient(165deg, #ffffff 0%, #fefefe 30%, #faf8ff 55%, #f8fafc 100%);
    border: 1px solid rgba(0,0,0,.06);
    box-shadow:
      0 50px 120px rgba(0,0,0,.12),
      0 20px 50px rgba(0,0,0,.06),
      0 4px 12px rgba(0,0,0,.04),
      inset 0 2px 0 rgba(255,255,255,.85),
      inset 0 -2px 4px rgba(0,0,0,.01);
  }
  .cm-modal-enter { animation: cmModalIn .4s cubic-bezier(.16,1,.3,1) both; }
  .cm-modal-exit  { animation: cmModalOut .28s ease-in both; }

  @media (min-width: 640px) {
    .cm-modal { border-radius: 1.6rem; }
  }

  /* ── HEADER ── */
  .cm-header {
    padding: 1.25rem 1.25rem 1rem;
    border-bottom: 1px solid #f1f5f9;
    background: linear-gradient(180deg, #f8fafc 0%, #ffffff 100%);
    shrink: 0;
  }
  @media (min-width: 640px) {
    .cm-header { padding: 1.5rem 1.75rem 1.15rem; }
  }

  .cm-header-icon {
    position: relative;
    width: 2.5rem; height: 2.5rem;
    border-radius: .9rem;
    overflow: hidden;
    shrink: 0;
  }
  @media (min-width: 640px) {
    .cm-header-icon { width: 2.75rem; height: 2.75rem; border-radius: 1rem; }
  }
  .cm-header-icon-inner {
    width: 100%; height: 100%;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #6366f1, #4f46e5, #4338ca);
    box-shadow: 0 4px 14px rgba(79,70,229,.2), inset 0 1px 0 rgba(255,255,255,.15), inset 0 -1px 0 rgba(0,0,0,.1);
  }

  /* ── STEP BUTTONS ── */
  .cm-step-btn {
    flex: 1;
    display: flex; align-items: center; justify-content: center; gap: .4rem;
    padding: .45rem .6rem;
    border-radius: .65rem;
    border: 1px solid;
    font-size: .62rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: .1em;
    cursor: pointer;
    transition: all .3s ease;
  }
  @media (min-width: 640px) {
    .cm-step-btn { font-size: .65rem; padding: .5rem .75rem; border-radius: .75rem; }
  }
  .cm-step-num {
    width: 1.15rem; height: 1.15rem;
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: .5rem; font-weight: 800;
    line-height: 1;
  }

  /* ── PROGRESS ── */
  .cm-progress-pill {
    align-items: center; gap: .5rem;
    padding: .35rem .65rem;
    border-radius: .55rem;
    background: linear-gradient(145deg, #f8fafc, #fff);
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 2px rgba(0,0,0,.02), inset 0 1px 0 #fff;
  }
  .cm-progress-bar-track {
    width: 3.5rem; height: .3rem;
    border-radius: 9px;
    background: #e2e8f0;
    overflow: hidden;
  }
  .cm-progress-bar-fill {
    height: 100%;
    border-radius: 9px;
    transition: width .5s ease, background .5s ease;
  }

  /* ── CLOSE BTN ── */
  .cm-close-btn {
    width: 2rem; height: 2rem;
    border-radius: .6rem;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(145deg, #fff, #f8fafc);
    border: 1px solid #e2e8f0;
    cursor: pointer;
    transition: all .25s ease;
    box-shadow: 0 1px 3px rgba(0,0,0,.03), inset 0 1px 0 #fff;
  }
  @media (min-width: 640px) {
    .cm-close-btn { width: 2.2rem; height: 2.2rem; border-radius: .7rem; }
  }
  .cm-close-btn:hover {
    background: linear-gradient(145deg, #fef2f2, #fff5f5);
    border-color: #fecaca;
    box-shadow: 0 3px 10px rgba(239,68,68,.06);
  }

  /* ── BODY ── */
  .cm-body {
    flex: 1;
    overflow-y: auto;
  }
  .cm-body::-webkit-scrollbar { width: 5px; }
  .cm-body::-webkit-scrollbar-track { background: transparent; }
  .cm-body::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 9px; }
  .cm-body::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }

  /* ── SECTION ICONS ── */
  .cm-section-icon-indigo {
    width: 1.5rem; height: 1.5rem; border-radius: .45rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #eef2ff, #e0e7ff);
    border: 1px solid #c7d2fe;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.6);
  }
  .cm-section-icon-emerald {
    width: 1.5rem; height: 1.5rem; border-radius: .45rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #ecfdf5, #d1fae5);
    border: 1px solid #a7f3d0;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.5);
  }
  .cm-section-icon-amber {
    width: 1.5rem; height: 1.5rem; border-radius: .45rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #fffbeb, #fef3c7);
    border: 1px solid #fde68a;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.5);
  }

  /* ── FIELD CARDS (material colors) ── */
  .cm-field-card-blue {
    position: relative; padding: 1rem; border-radius: 1rem; overflow: hidden;
    background: linear-gradient(145deg, #eff6ff, #dbeafe, #eff6ff);
    border: 1px solid #bfdbfe;
    box-shadow: 0 4px 14px rgba(59,130,246,.04), 0 1px 2px rgba(0,0,0,.02),
      inset 0 2px 0 rgba(255,255,255,.55), inset 0 -1px 0 rgba(0,0,0,.015);
  }
  @media (min-width: 640px) { .cm-field-card-blue { padding: 1.15rem; border-radius: 1.15rem; } }

  .cm-field-card-violet {
    position: relative; padding: 1rem; border-radius: 1rem; overflow: hidden;
    background: linear-gradient(145deg, #f5f3ff, #ede9fe, #f5f3ff);
    border: 1px solid #ddd6fe;
    box-shadow: 0 4px 14px rgba(139,92,246,.04), 0 1px 2px rgba(0,0,0,.02),
      inset 0 2px 0 rgba(255,255,255,.55), inset 0 -1px 0 rgba(0,0,0,.015);
  }
  @media (min-width: 640px) { .cm-field-card-violet { padding: 1.15rem; border-radius: 1.15rem; } }

  .cm-field-card-emerald {
    position: relative; padding: 1rem; border-radius: 1rem; overflow: hidden;
    background: linear-gradient(145deg, #ecfdf5, #d1fae5, #ecfdf5);
    border: 1px solid #a7f3d0;
    box-shadow: 0 4px 14px rgba(16,185,129,.04), 0 1px 2px rgba(0,0,0,.02),
      inset 0 2px 0 rgba(255,255,255,.5), inset 0 -1px 0 rgba(0,0,0,.015);
  }
  @media (min-width: 640px) { .cm-field-card-emerald { padding: 1.15rem; border-radius: 1.15rem; } }

  .cm-field-card-amber {
    position: relative; padding: 1rem; border-radius: 1rem; overflow: hidden;
    background: linear-gradient(145deg, #fffbeb, #fef3c7, #fffbeb);
    border: 1px solid #fde68a;
    box-shadow: 0 4px 14px rgba(245,158,11,.04), 0 1px 2px rgba(0,0,0,.02),
      inset 0 2px 0 rgba(255,255,255,.5), inset 0 -1px 0 rgba(0,0,0,.015);
  }
  @media (min-width: 640px) { .cm-field-card-amber { padding: 1.15rem; border-radius: 1.15rem; } }

  .cm-field-card-rose {
    position: relative; padding: 1rem; border-radius: 1rem; overflow: hidden;
    background: linear-gradient(145deg, #fff1f2, #ffe4e6, #fff1f2);
    border: 1px solid #fecdd3;
    box-shadow: 0 4px 14px rgba(244,63,94,.04), 0 1px 2px rgba(0,0,0,.02),
      inset 0 2px 0 rgba(255,255,255,.5), inset 0 -1px 0 rgba(0,0,0,.015);
  }
  @media (min-width: 640px) { .cm-field-card-rose { padding: 1.15rem; border-radius: 1.15rem; } }

  /* ── LABELS ── */
  .cm-label {
    display: flex; align-items: center; gap: .35rem;
    font-size: .62rem; font-weight: 700;
    color: #64748b;
    margin-bottom: .45rem;
    text-transform: uppercase;
    letter-spacing: .12em;
  }
  @media (min-width: 640px) { .cm-label { font-size: .65rem; margin-bottom: .5rem; } }

  /* ── INPUTS ── */
  .cm-input {
    position: relative; z-index: 1;
    width: 100%;
    padding: .65rem .85rem;
    border-radius: .75rem;
    font-size: .8rem;
    color: #1e293b;
    background: linear-gradient(145deg, rgba(255,255,255,.85), rgba(255,255,255,.95));
    border: 1.5px solid rgba(0,0,0,.06);
    outline: none;
    transition: all .3s ease;
    box-shadow: inset 0 2px 4px rgba(0,0,0,.02), 0 1px 2px rgba(0,0,0,.02);
  }
  @media (min-width: 640px) {
    .cm-input { padding: .7rem .95rem; font-size: .84rem; border-radius: .85rem; }
  }
  .cm-input:focus {
    background: #fff;
    border-color: rgba(99,102,241,.25);
    box-shadow: inset 0 1px 2px rgba(0,0,0,.01);
  }
  .cm-input::placeholder { color: #cbd5e1; }
  .cm-textarea { resize: none; line-height: 1.65; }

  .cm-focus-ring {
    position: absolute; inset: -3px;
    border-radius: calc(.75rem + 3px);
    pointer-events: none;
    transition: opacity .35s ease, box-shadow .35s ease;
  }
  @media (min-width: 640px) {
    .cm-focus-ring { border-radius: calc(.85rem + 3px); }
  }

  /* ── STATUS CARDS ── */
  .cm-status-card {
    position: relative;
    padding: .75rem;
    border-radius: .85rem;
    border: 1.5px solid;
    cursor: pointer;
    overflow: hidden;
    transition: all .35s cubic-bezier(.4,0,.2,1);
    text-align: left;
  }
  @media (min-width: 640px) {
    .cm-status-card { padding: 1rem; border-radius: 1rem; }
  }
  .cm-status-card:hover {
    transform: translateY(-2px) scale(1.01) !important;
  }

  /* ── FOOTER ── */
  .cm-footer {
    padding: 1rem 1.25rem;
    background: linear-gradient(0deg, #f8fafc, #fff);
    shrink: 0;
    position: relative;
  }
  @media (min-width: 640px) {
    .cm-footer { padding: 1.15rem 1.75rem; }
  }

  /* ── BUTTONS ── */
  .cm-btn-primary {
    position: relative;
    padding: .65rem 1.25rem;
    border-radius: .85rem;
    font-size: .78rem;
    font-weight: 800;
    color: #fff;
    background: linear-gradient(145deg, #6366f1, #4f46e5, #4338ca);
    border: none;
    cursor: pointer;
    overflow: hidden;
    transition: all .35s cubic-bezier(.4,0,.2,1);
    box-shadow:
      0 6px 20px rgba(79,70,229,.2),
      0 2px 4px rgba(0,0,0,.06),
      inset 0 1px 0 rgba(255,255,255,.15),
      inset 0 -2px 0 rgba(0,0,0,.12);
  }
  @media (min-width: 640px) {
    .cm-btn-primary { padding: .7rem 1.5rem; font-size: .82rem; border-radius: .95rem; }
  }
  .cm-btn-primary:hover:not(:disabled) {
    transform: translateY(-2px) scale(1.02);
    box-shadow:
      0 12px 32px rgba(79,70,229,.25),
      0 4px 8px rgba(0,0,0,.08),
      inset 0 1px 0 rgba(255,255,255,.2),
      inset 0 -2px 0 rgba(0,0,0,.15);
  }
  .cm-btn-primary:active:not(:disabled) {
    transform: translateY(1px) scale(.98);
    box-shadow:
      0 2px 8px rgba(79,70,229,.15),
      0 1px 2px rgba(0,0,0,.04),
      inset 0 2px 4px rgba(0,0,0,.12);
  }
  .cm-btn-primary:disabled {
    opacity: .45;
    cursor: not-allowed;
  }

  .cm-btn-cancel {
    padding: .65rem 1rem;
    border-radius: .85rem;
    font-size: .78rem;
    font-weight: 600;
    color: #64748b;
    background: linear-gradient(145deg, #fff, #f8fafc);
    border: 1px solid #e2e8f0;
    cursor: pointer;
    transition: all .25s ease;
    box-shadow: 0 1px 3px rgba(0,0,0,.02), inset 0 1px 0 #fff;
  }
  @media (min-width: 640px) {
    .cm-btn-cancel { padding: .7rem 1.25rem; font-size: .82rem; border-radius: .95rem; }
  }
  .cm-btn-cancel:hover {
    background: linear-gradient(145deg, #f8fafc, #f1f5f9);
    border-color: #cbd5e1;
    color: #475569;
  }

  .cm-btn-ghost {
    display: flex; align-items: center; gap: .3rem;
    padding: .5rem .75rem;
    border-radius: .7rem;
    font-size: .7rem;
    font-weight: 600;
    color: #94a3b8;
    background: transparent;
    border: 1px solid transparent;
    cursor: pointer;
    transition: all .25s ease;
  }
  .cm-btn-ghost:hover {
    color: #64748b;
    background: #f1f5f9;
    border-color: #e2e8f0;
  }

  .cm-btn-outline {
    display: flex; align-items: center; gap: .3rem;
    padding: .5rem .85rem;
    border-radius: .7rem;
    font-size: .7rem;
    font-weight: 700;
    color: #4f46e5;
    background: linear-gradient(145deg, #eef2ff, #e0e7ff);
    border: 1px solid #c7d2fe;
    cursor: pointer;
    transition: all .25s ease;
    box-shadow: 0 1px 3px rgba(99,102,241,.04), inset 0 1px 0 rgba(255,255,255,.5);
  }
  .cm-btn-outline:hover {
    background: linear-gradient(145deg, #e0e7ff, #c7d2fe);
    box-shadow: 0 4px 12px rgba(99,102,241,.08);
    transform: translateY(-1px);
  }
`;