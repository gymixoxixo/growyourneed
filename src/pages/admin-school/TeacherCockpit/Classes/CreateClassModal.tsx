import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X, MonitorPlay, Loader2, Sparkles, Hash, MapPin,
  Users, Clock, CheckCircle2, ChevronRight, Layers,
  AlertTriangle, Send, Building2, CalendarRange,
  GraduationCap, DoorOpen, BarChart3, Wifi
} from 'lucide-react';
import { useCreateClass } from '../../../../hooks/admin-school/useClasses';
import type { CreateClassPayload } from '../../../../types';
import toast from 'react-hot-toast';
import { isAxiosError } from 'axios';

interface CreateClassModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DAY_OPTIONS = [
  { value: 'Mon', label: 'M', full: 'Monday', color: '#3b82f6' },
  { value: 'Tue', label: 'T', full: 'Tuesday', color: '#8b5cf6' },
  { value: 'Wed', label: 'W', full: 'Wednesday', color: '#10b981' },
  { value: 'Thu', label: 'T', full: 'Thursday', color: '#f59e0b' },
  { value: 'Fri', label: 'F', full: 'Friday', color: '#ef4444' },
  { value: 'Sat', label: 'S', full: 'Saturday', color: '#ec4899' },
  { value: 'Sun', label: 'S', full: 'Sunday', color: '#64748b' },
];

const QUICK_CAPACITY = [
  { value: 20, label: 'Small', desc: 'Seminar', icon: Users, color: '#10b981', bg: 'linear-gradient(145deg,#d1fae5,#ecfdf5)', border: '#a7f3d0' },
  { value: 35, label: 'Medium', desc: 'Standard', icon: Building2, color: '#3b82f6', bg: 'linear-gradient(145deg,#dbeafe,#eff6ff)', border: '#bfdbfe' },
  { value: 60, label: 'Large', desc: 'Lecture', icon: GraduationCap, color: '#8b5cf6', bg: 'linear-gradient(145deg,#ede9fe,#f5f3ff)', border: '#ddd6fe' },
  { value: 120, label: 'Hall', desc: 'Auditorium', icon: BarChart3, color: '#f59e0b', bg: 'linear-gradient(145deg,#fef3c7,#fffbeb)', border: '#fde68a' },
];

const initialForm = {
  course_id: '',
  room: '',
  schedule: '',
  capacity: '',
  start_time: '',
  end_time: '',
  selectedDays: [] as string[],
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

export default function CreateClassModal({ isOpen, onClose }: CreateClassModalProps) {
  const [form, setForm] = useState(initialForm);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [closing, setClosing] = useState(false);
  const [selectedCapPreset, setSelectedCapPreset] = useState<number | null>(null);
  const createClass = useCreateClass();
  const overlayRef = useRef<HTMLDivElement>(null);
  const courseRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const tilt = useTilt(modalRef, 2);

  useEffect(() => {
    if (isOpen) {
      setForm(initialForm);
      setStep(0);
      setClosing(false);
      setSelectedCapPreset(null);
      setTimeout(() => courseRef.current?.focus(), 200);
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

  const toggleDay = (day: string) => {
    setForm((prev) => ({
      ...prev,
      selectedDays: prev.selectedDays.includes(day)
        ? prev.selectedDays.filter((d) => d !== day)
        : [...prev.selectedDays, day],
    }));
  };

  const buildScheduleString = (): string => {
    if (form.schedule.trim()) return form.schedule.trim();
    if (form.selectedDays.length === 0) return '';
    const days = form.selectedDays.join('');
    const time =
      form.start_time && form.end_time
        ? ` ${form.start_time}–${form.end_time}`
        : '';
    return `${days}${time}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.course_id.trim()) {
      toast.error('Course ID is required', toastErrorStyle);
      return;
    }

    const payload: Partial<CreateClassPayload> &
      Pick<CreateClassPayload, 'course_id'> = {
      course_id: form.course_id.trim(),
    };

    if (form.room.trim()) payload.room = form.room.trim();

    const scheduleStr = buildScheduleString();
    if (scheduleStr) payload.schedule = scheduleStr;

    if (form.capacity) payload.capacity = parseInt(form.capacity, 10);

    createClass.mutate(payload as CreateClassPayload, {
      onSuccess: () => {
        toast.success('Class created successfully', {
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
            ? err.response?.data?.message || 'Failed to create class'
            : 'Failed to create class',
          toastErrorStyle
        );
      },
    });
  };

  const filledFields = [
    form.course_id,
    form.room,
    buildScheduleString(),
    form.capacity,
  ].filter((f) => f && f.toString().trim()).length;
  const progress = Math.round((filledFields / 4) * 100);

  return (
    <>
      <style>{modalStyles}</style>

      {/* OVERLAY */}
      <div
        ref={overlayRef}
        onClick={handleOverlayClick}
        className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 ${
          closing ? 'cc-overlay-exit' : 'cc-overlay-enter'
        }`}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(0,0,0,.22), rgba(0,0,0,.42))',
          backdropFilter: 'blur(10px) saturate(150%)',
          WebkitBackdropFilter: 'blur(10px) saturate(150%)',
        }}
      >
        {/* MODAL */}
        <div
          ref={modalRef}
          onMouseMove={tilt.onMove}
          onMouseLeave={tilt.onLeave}
          style={tilt.style}
          className={`cc-modal ${closing ? 'cc-modal-exit' : 'cc-modal-enter'}`}
        >
          {/* Top specular highlight */}
          <div
            className="absolute top-0 inset-x-[8%] h-px z-20"
            style={{
              background:
                'linear-gradient(90deg, transparent, rgba(255,255,255,.95), transparent)',
            }}
          />

          {/* Noise texture */}
          <div
            className="absolute inset-0 rounded-[inherit] pointer-events-none opacity-[0.012] z-1"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
            }}
          />

          {/* ═══════ HEADER ═══════ */}
          <div className="cc-header relative z-10">
            {/* Brushed texture */}
            <div
              className="absolute inset-0 rounded-t-[inherit] pointer-events-none opacity-[0.016]"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(90deg, transparent, transparent 2px, rgba(0,0,0,.1) 2px, rgba(0,0,0,.1) 3px)',
              }}
            />
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-3 sm:gap-3.5">
                {/* Icon badge */}
                <div className="cc-header-icon">
                  <div className="cc-header-icon-inner">
                    <MonitorPlay className="w-5 h-5 sm:w-[1.35rem] sm:h-[1.35rem] text-white" />
                  </div>
                  <div
                    className="absolute inset-0 rounded-[inherit] pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(145deg, rgba(255,255,255,.28) 0%, transparent 50%, rgba(0,0,0,.06) 100%)',
                    }}
                  />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-slate-800 tracking-tight leading-tight">
                    New Class
                  </h2>
                  <p className="text-[0.6rem] sm:text-[0.68rem] text-slate-400 mt-0.5">
                    Schedule a new class section
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                {/* Progress pill */}
                <div className="hidden sm:flex cc-progress-pill">
                  <div className="cc-progress-track">
                    <div
                      className="cc-progress-fill"
                      style={{
                        width: `${progress}%`,
                        background:
                          progress === 100
                            ? 'linear-gradient(90deg, #10b981, #059669)'
                            : 'linear-gradient(90deg, #8b5cf6, #7c3aed)',
                      }}
                    />
                  </div>
                  <span
                    className="text-[0.55rem] font-bold tabular-nums"
                    style={{
                      color: progress === 100 ? '#059669' : '#8b5cf6',
                    }}
                  >
                    {progress}%
                  </span>
                </div>

                {/* Close */}
                <button
                  type="button"
                  onClick={handleClose}
                  className="cc-close-btn group/close"
                >
                  <X className="w-4 h-4 sm:w-[1.1rem] sm:h-[1.1rem] text-slate-400 group-hover/close:text-slate-600 transition-colors" />
                </button>
              </div>
            </div>

            {/* Steps */}
            <div className="flex gap-1.5 mt-4">
              {['Course', 'Location', 'Schedule'].map((s, i) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStep(i)}
                  className="cc-step-btn"
                  style={{
                    background:
                      step === i
                        ? 'linear-gradient(145deg, #f3e8ff, #ede9fe)'
                        : 'linear-gradient(145deg, #f8fafc, #f1f5f9)',
                    borderColor: step === i ? '#d8b4fe' : '#e2e8f0',
                    color: step === i ? '#7c3aed' : '#94a3b8',
                    boxShadow:
                      step === i
                        ? '0 2px 8px rgba(139,92,246,.06), inset 0 1px 0 rgba(255,255,255,.7)'
                        : '0 1px 2px rgba(0,0,0,.02), inset 0 1px 0 rgba(255,255,255,.7)',
                  }}
                >
                  <span
                    className="cc-step-num"
                    style={{
                      background:
                        step === i
                          ? 'linear-gradient(135deg, #8b5cf6, #7c3aed)'
                          : '#cbd5e1',
                      color: step === i ? '#fff' : '#f8fafc',
                    }}
                  >
                    {i + 1}
                  </span>
                  <span className="hidden sm:inline">{s}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ═══════ BODY ═══════ */}
          <form onSubmit={handleSubmit} className="cc-body relative z-10">
            {progress < 100 && (
              <div className="mx-5 sm:mx-7 mt-4 flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50/60 border border-amber-200/60">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="text-[0.62rem] text-amber-600 font-medium">Complete all fields for best results</span>
              </div>
            )}
            <div className="px-5 sm:px-7 py-5 sm:py-6 space-y-5">
              {/* ── STEP 0: COURSE ── */}
              {step === 0 && (
                <div
                  className="space-y-4 sm:space-y-5"
                  style={{ animation: 'ccSlideIn .4s ease-out' }}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <div className="cc-section-icon-violet">
                      <GraduationCap className="w-3.5 h-3.5 text-violet-500" />
                    </div>
                    <span className="text-[0.62rem] sm:text-[0.68rem] font-bold text-slate-400 uppercase tracking-[0.15em]">
                      Course Information
                    </span>
                    <div className="flex-1 h-px bg-linear-to-r from-slate-100 to-transparent" />
                  </div>

                  {/* Course ID */}
                  <div
                    className="cc-field-card-violet"
                    style={{ animation: 'ccSlideIn .4s ease-out .05s both' }}
                  >
                    <div className="absolute inset-0 rounded-[inherit] pointer-events-none cc-shine" />
                    <div className="relative z-10">
                      <label className="cc-label">
                        <Hash className="w-3 h-3 text-violet-400" />
                        Course ID <span className="text-rose-400">*</span>
                      </label>
                      <div className="relative">
                        <div
                          className="cc-focus-ring"
                          style={{
                            opacity: focusedField === 'course_id' ? 1 : 0,
                            boxShadow:
                              '0 0 0 3px rgba(139,92,246,.1), 0 6px 20px rgba(139,92,246,.05)',
                          }}
                        />
                        <input
                          ref={courseRef}
                          type="text"
                          value={form.course_id}
                          onChange={set('course_id')}
                          onFocus={() => setFocusedField('course_id')}
                          onBlur={() => setFocusedField(null)}
                          placeholder="Enter course UUID"
                          className="cc-input"
                          required
                        />
                      </div>
                      <p className="text-[0.55rem] text-slate-300 mt-1.5 ms-0.5">
                        The unique identifier for the course this class belongs to
                      </p>
                    </div>
                  </div>

                  {/* Course info tip */}
                  <div
                    className="cc-tip-card"
                    style={{ animation: 'ccSlideIn .4s ease-out .12s both' }}
                  >
                    <div className="cc-tip-icon">
                      <Wifi className="w-3.5 h-3.5 text-blue-500" />
                    </div>
                    <div>
                      <p className="text-[0.65rem] sm:text-[0.7rem] font-semibold text-slate-500">
                        Quick tip
                      </p>
                      <p className="text-[0.58rem] sm:text-[0.62rem] text-slate-400 mt-0.5 leading-relaxed">
                        You can find the Course ID in your course dashboard.
                        Each class section is linked to exactly one course.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* ── STEP 1: LOCATION ── */}
              {step === 1 && (
                <div
                  className="space-y-4 sm:space-y-5"
                  style={{ animation: 'ccSlideIn .4s ease-out' }}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <div className="cc-section-icon-blue">
                      <Building2 className="w-3.5 h-3.5 text-blue-500" />
                    </div>
                    <span className="text-[0.62rem] sm:text-[0.68rem] font-bold text-slate-400 uppercase tracking-[0.15em]">
                      Location & Capacity
                    </span>
                    <div className="flex-1 h-px bg-linear-to-r from-slate-100 to-transparent" />
                  </div>

                  {/* Room */}
                  <div
                    className="cc-field-card-blue"
                    style={{ animation: 'ccSlideIn .4s ease-out .05s both' }}
                  >
                    <div className="absolute inset-0 rounded-[inherit] pointer-events-none cc-shine" />
                    <div className="relative z-10">
                      <label className="cc-label">
                        <DoorOpen className="w-3 h-3 text-blue-400" />
                        Room / Location
                      </label>
                      <div className="relative">
                        <div
                          className="cc-focus-ring"
                          style={{
                            opacity: focusedField === 'room' ? 1 : 0,
                            boxShadow:
                              '0 0 0 3px rgba(59,130,246,.1), 0 6px 20px rgba(59,130,246,.05)',
                          }}
                        />
                        <MapPin
                          className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors duration-300 pointer-events-none z-10"
                          style={{
                            color:
                              focusedField === 'room'
                                ? '#3b82f6'
                                : '#94a3b8',
                          }}
                        />
                        <input
                          type="text"
                          value={form.room}
                          onChange={set('room')}
                          onFocus={() => setFocusedField('room')}
                          onBlur={() => setFocusedField(null)}
                          placeholder="e.g. Room 204, Building A"
                          className="cc-input cc-input-icon"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Capacity quick select */}
                  <div style={{ animation: 'ccSlideIn .4s ease-out .1s both' }}>
                    <label className="cc-label mb-2.5 ms-0.5">
                      <Users className="w-3 h-3 text-slate-400" />
                      Capacity
                    </label>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 mb-3">
                      {QUICK_CAPACITY.map((preset) => {
                        const selected = selectedCapPreset === preset.value;
                        return (
                          <button
                            key={preset.value}
                            type="button"
                            onClick={() => {
                              setSelectedCapPreset(preset.value);
                              setForm((prev) => ({
                                ...prev,
                                capacity: preset.value.toString(),
                              }));
                            }}
                            className="cc-preset-card"
                            style={{
                              background: selected
                                ? preset.bg
                                : 'linear-gradient(145deg, #f8fafc, #fff, #f8fafc)',
                              borderColor: selected
                                ? preset.border
                                : '#e2e8f0',
                              boxShadow: selected
                                ? `0 6px 18px ${preset.color}15, 0 1px 3px rgba(0,0,0,.03), inset 0 2px 0 rgba(255,255,255,.6)`
                                : '0 1px 3px rgba(0,0,0,.03), inset 0 1px 0 rgba(255,255,255,.7)',
                              transform: selected
                                ? 'translateY(-3px) scale(1.03)'
                                : 'translateY(0) scale(1)',
                            }}
                          >
                            <div className="absolute inset-0 rounded-[inherit] pointer-events-none cc-shine" />
                            <div className="relative z-10 flex flex-col items-center gap-1">
                              <div
                                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center transition-all duration-300"
                                style={{
                                  background: selected
                                    ? `linear-gradient(135deg, ${preset.color}, ${preset.color}dd)`
                                    : '#e2e8f0',
                                  boxShadow: selected
                                    ? `0 3px 10px ${preset.color}25, inset 0 1px 0 rgba(255,255,255,.2)`
                                    : 'inset 0 1px 0 rgba(255,255,255,.5)',
                                }}
                              >
                                <preset.icon
                                  className="w-4 h-4 transition-colors duration-300"
                                  style={{
                                    color: selected ? '#fff' : '#94a3b8',
                                  }}
                                />
                              </div>
                              <span
                                className="text-base sm:text-lg font-black transition-colors"
                                style={{
                                  color: selected ? preset.color : '#64748b',
                                }}
                              >
                                {preset.value}
                              </span>
                              <div className="text-center">
                                <div
                                  className="text-[0.6rem] font-bold transition-colors"
                                  style={{
                                    color: selected
                                      ? preset.color
                                      : '#94a3b8',
                                  }}
                                >
                                  {preset.label}
                                </div>
                                <div className="text-[0.5rem] text-slate-400">
                                  {preset.desc}
                                </div>
                              </div>
                            </div>
                            {selected && (
                              <div
                                className="absolute top-1 end-1 sm:top-1.5 sm:end-1.5 w-4 h-4 rounded-full flex items-center justify-center"
                                style={{
                                  background: `linear-gradient(135deg, ${preset.color}, ${preset.color}dd)`,
                                  boxShadow: `0 2px 6px ${preset.color}30`,
                                  animation: 'ccPop .3s ease-out',
                                }}
                              >
                                <CheckCircle2 className="w-2.5 h-2.5 text-white" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Custom capacity */}
                    <div className="cc-field-card-emerald">
                      <div className="absolute inset-0 rounded-[inherit] pointer-events-none cc-shine" />
                      <div className="relative z-10">
                        <label className="cc-label">
                          <Users className="w-3 h-3 text-emerald-400" />
                          Custom Capacity
                        </label>
                        <div className="relative">
                          <div
                            className="cc-focus-ring"
                            style={{
                              opacity: focusedField === 'capacity' ? 1 : 0,
                              boxShadow:
                                '0 0 0 3px rgba(16,185,129,.1), 0 6px 20px rgba(16,185,129,.05)',
                            }}
                          />
                          <input
                            type="number"
                            min="1"
                            value={form.capacity}
                            onChange={(e) => {
                              setSelectedCapPreset(null);
                              set('capacity')(e);
                            }}
                            onFocus={() => setFocusedField('capacity')}
                            onBlur={() => setFocusedField(null)}
                            placeholder="Enter exact number"
                            className="cc-input"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ── STEP 2: SCHEDULE ── */}
              {step === 2 && (
                <div
                  className="space-y-4 sm:space-y-5"
                  style={{ animation: 'ccSlideIn .4s ease-out' }}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <div className="cc-section-icon-amber">
                      <CalendarRange className="w-3.5 h-3.5 text-amber-500" />
                    </div>
                    <span className="text-[0.62rem] sm:text-[0.68rem] font-bold text-slate-400 uppercase tracking-[0.15em]">
                      Schedule
                    </span>
                    <div className="flex-1 h-px bg-linear-to-r from-slate-100 to-transparent" />
                  </div>

                  {/* Day picker */}
                  <div style={{ animation: 'ccSlideIn .4s ease-out .05s both' }}>
                    <label className="cc-label mb-2.5 ms-0.5">
                      <CalendarRange className="w-3 h-3 text-slate-400" />
                      Class Days
                    </label>
                    <div className="flex gap-1.5 sm:gap-2">
                      {DAY_OPTIONS.map((day) => {
                        const selected = form.selectedDays.includes(day.value);
                        return (
                          <button
                            key={day.value}
                            type="button"
                            onClick={() => toggleDay(day.value)}
                            className="cc-day-btn"
                            title={day.full}
                            style={{
                              background: selected
                                ? `linear-gradient(145deg, ${day.color}, ${day.color}dd)`
                                : 'linear-gradient(145deg, #f8fafc, #fff)',
                              borderColor: selected
                                ? `${day.color}60`
                                : '#e2e8f0',
                              color: selected ? '#fff' : '#94a3b8',
                              boxShadow: selected
                                ? `0 4px 14px ${day.color}20, inset 0 1px 0 rgba(255,255,255,.2), inset 0 -1px 0 rgba(0,0,0,.1)`
                                : '0 1px 2px rgba(0,0,0,.03), inset 0 1px 0 rgba(255,255,255,.7)',
                              transform: selected
                                ? 'translateY(-2px) scale(1.08)'
                                : 'translateY(0) scale(1)',
                            }}
                          >
                            {day.label}
                          </button>
                        );
                      })}
                    </div>
                    {form.selectedDays.length > 0 && (
                      <p
                        className="text-[0.55rem] text-slate-400 mt-2 ms-0.5"
                        style={{ animation: 'ccSlideIn .25s ease-out' }}
                      >
                        Selected:{' '}
                        <span className="font-semibold text-slate-500">
                          {form.selectedDays
                            .map(
                              (d) =>
                                DAY_OPTIONS.find((o) => o.value === d)?.full
                            )
                            .join(', ')}
                        </span>
                      </p>
                    )}
                  </div>

                  {/* Time inputs */}
                  <div
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4"
                    style={{ animation: 'ccSlideIn .4s ease-out .1s both' }}
                  >
                    <div className="cc-field-card-amber">
                      <div className="absolute inset-0 rounded-[inherit] pointer-events-none cc-shine" />
                      <div className="relative z-10">
                        <label className="cc-label">
                          <Clock className="w-3 h-3 text-amber-400" />
                          Start Time
                        </label>
                        <div className="relative">
                          <div
                            className="cc-focus-ring"
                            style={{
                              opacity:
                                focusedField === 'start_time' ? 1 : 0,
                              boxShadow:
                                '0 0 0 3px rgba(245,158,11,.1), 0 6px 20px rgba(245,158,11,.05)',
                            }}
                          />
                          <input
                            type="time"
                            value={form.start_time}
                            onChange={set('start_time')}
                            onFocus={() => setFocusedField('start_time')}
                            onBlur={() => setFocusedField(null)}
                            className="cc-input"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="cc-field-card-rose">
                      <div className="absolute inset-0 rounded-[inherit] pointer-events-none cc-shine" />
                      <div className="relative z-10">
                        <label className="cc-label">
                          <Clock className="w-3 h-3 text-rose-400" />
                          End Time
                        </label>
                        <div className="relative">
                          <div
                            className="cc-focus-ring"
                            style={{
                              opacity: focusedField === 'end_time' ? 1 : 0,
                              boxShadow:
                                '0 0 0 3px rgba(244,63,94,.1), 0 6px 20px rgba(244,63,94,.05)',
                            }}
                          />
                          <input
                            type="time"
                            value={form.end_time}
                            onChange={set('end_time')}
                            onFocus={() => setFocusedField('end_time')}
                            onBlur={() => setFocusedField(null)}
                            className="cc-input"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Manual override */}
                  <div
                    className="cc-field-card-slate"
                    style={{ animation: 'ccSlideIn .4s ease-out .15s both' }}
                  >
                    <div className="absolute inset-0 rounded-[inherit] pointer-events-none cc-shine" />
                    <div className="relative z-10">
                      <label className="cc-label">
                        <Layers className="w-3 h-3 text-slate-400" />
                        Manual Schedule Override
                      </label>
                      <div className="relative">
                        <div
                          className="cc-focus-ring"
                          style={{
                            opacity: focusedField === 'schedule' ? 1 : 0,
                            boxShadow:
                              '0 0 0 3px rgba(100,116,139,.08), 0 6px 20px rgba(100,116,139,.04)',
                          }}
                        />
                        <input
                          type="text"
                          value={form.schedule}
                          onChange={set('schedule')}
                          onFocus={() => setFocusedField('schedule')}
                          onBlur={() => setFocusedField(null)}
                          placeholder="e.g. MWF 9:00–10:30 AM"
                          className="cc-input"
                        />
                      </div>
                      <p className="text-[0.52rem] text-slate-300 mt-1.5 ms-0.5">
                        If filled, this overrides the day/time selection above
                      </p>
                    </div>
                  </div>

                  {/* Preview */}
                  {buildScheduleString() && (
                    <div
                      className="cc-preview-card"
                      style={{ animation: 'ccSlideIn .3s ease-out' }}
                    >
                      <div className="cc-preview-icon">
                        <CalendarRange className="w-4 h-4 text-violet-500" />
                      </div>
                      <div>
                        <p className="text-[0.58rem] font-semibold text-slate-400 uppercase tracking-widest">
                          Schedule Preview
                        </p>
                        <p className="text-[0.78rem] sm:text-[0.85rem] font-bold text-slate-700 mt-0.5">
                          {buildScheduleString()}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </form>

          {/* ═══════ FOOTER ═══════ */}
          <div className="cc-footer relative z-10">
            <div className="absolute top-0 inset-x-0 h-px" style={{
              background: 'linear-gradient(90deg, transparent 5%, #e2e8f0 30%, #e2e8f0 70%, transparent 95%)',
            }} />
            <div className="absolute top-px inset-x-0 h-px" style={{
              background: 'linear-gradient(90deg, transparent 10%, rgba(255,255,255,.6) 30%, rgba(255,255,255,.6) 70%, transparent 90%)',
            }} />

            <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              {/* Step nav */}
              <div className="flex items-center gap-2">
                {step > 0 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s - 1)}
                    className="cc-btn-ghost"
                    style={{ animation: 'ccSlideIn .25s ease-out' }}
                  >
                    <ChevronRight className="w-3.5 h-3.5 rotate-180" />
                    <span>Previous</span>
                  </button>
                )}
                {step < 2 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s + 1)}
                    className="cc-btn-outline"
                    style={{ animation: 'ccSlideIn .25s ease-out' }}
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
                  className="cc-btn-cancel"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={createClass.isPending}
                  className="cc-btn-primary group/submit"
                >
                  <div
                    className="absolute inset-x-0 top-0 h-[45%] rounded-t-[inherit] pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(to bottom, rgba(255,255,255,.2), transparent)',
                    }}
                  />
                  <div className="relative z-10 flex items-center justify-center gap-2">
                    {createClass.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Creating…</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4 transition-transform group-hover/submit:translate-x-0.5 group-hover/submit:-translate-y-0.5" />
                        <span>Create Class</span>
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

const toastErrorStyle = {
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
  @keyframes ccSlideIn {
    from { opacity: 0; transform: translateY(14px) scale(.98); }
    to   { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes ccPop {
    0%   { transform: scale(0); }
    60%  { transform: scale(1.25); }
    100% { transform: scale(1); }
  }
  @keyframes ccOverlayIn {
    from { opacity: 0; }
    to   { opacity: 1; }
  }
  @keyframes ccOverlayOut {
    from { opacity: 1; }
    to   { opacity: 0; }
  }
  @keyframes ccModalIn {
    from { opacity: 0; transform: translateY(30px) scale(.92) perspective(1400px) rotateX(4deg); }
    to   { opacity: 1; transform: translateY(0) scale(1) perspective(1400px) rotateX(0deg); }
  }
  @keyframes ccModalOut {
    from { opacity: 1; transform: translateY(0) scale(1); }
    to   { opacity: 0; transform: translateY(20px) scale(.95); }
  }

  .cc-overlay-enter { animation: ccOverlayIn .3s ease-out both; }
  .cc-overlay-exit  { animation: ccOverlayOut .28s ease-in both; }

  .cc-modal {
    width: 100%;
    max-width: 40rem;
    max-height: 92vh;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    position: relative;
    border-radius: 1.4rem;
    background: linear-gradient(165deg, #ffffff 0%, #fefefe 25%, #f8f5ff 50%, #f8fafc 100%);
    border: 1px solid rgba(0,0,0,.055);
    box-shadow:
      0 50px 120px rgba(0,0,0,.12),
      0 20px 50px rgba(0,0,0,.06),
      0 4px 12px rgba(0,0,0,.04),
      inset 0 2px 0 rgba(255,255,255,.85),
      inset 0 -2px 4px rgba(0,0,0,.01);
  }
  .cc-modal-enter { animation: ccModalIn .4s cubic-bezier(.16,1,.3,1) both; }
  .cc-modal-exit  { animation: ccModalOut .28s ease-in both; }
  @media (min-width: 640px) { .cc-modal { border-radius: 1.6rem; } }

  .cc-header {
    padding: 1.25rem 1.25rem 1rem;
    border-bottom: 1px solid #f1f5f9;
    background: linear-gradient(180deg, #f8fafc 0%, #ffffff 100%);
    shrink: 0;
  }
  @media (min-width: 640px) { .cc-header { padding: 1.5rem 1.75rem 1.15rem; } }

  .cc-header-icon {
    position: relative; width: 2.5rem; height: 2.5rem;
    border-radius: .9rem; overflow: hidden; shrink: 0;
  }
  @media (min-width: 640px) { .cc-header-icon { width: 2.75rem; height: 2.75rem; border-radius: 1rem; } }
  .cc-header-icon-inner {
    width: 100%; height: 100%;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #8b5cf6, #7c3aed, #6d28d9);
    box-shadow: 0 4px 14px rgba(124,58,237,.22), inset 0 1px 0 rgba(255,255,255,.15), inset 0 -1px 0 rgba(0,0,0,.12);
  }

  .cc-step-btn {
    flex: 1; display: flex; align-items: center; justify-content: center; gap: .4rem;
    padding: .45rem .6rem; border-radius: .65rem; border: 1px solid;
    font-size: .62rem; font-weight: 700; text-transform: uppercase; letter-spacing: .1em;
    cursor: pointer; transition: all .3s ease;
  }
  @media (min-width: 640px) { .cc-step-btn { font-size: .65rem; padding: .5rem .75rem; border-radius: .75rem; } }
  .cc-step-num {
    width: 1.15rem; height: 1.15rem; border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: .5rem; font-weight: 800; line-height: 1;
  }

  .cc-progress-pill {
    align-items: center; gap: .5rem; padding: .35rem .65rem; border-radius: .55rem;
    background: linear-gradient(145deg, #f8fafc, #fff);
    border: 1px solid #e2e8f0; box-shadow: 0 1px 2px rgba(0,0,0,.02), inset 0 1px 0 #fff;
  }
  .cc-progress-track { width: 3.5rem; height: .3rem; border-radius: 9px; background: #e2e8f0; overflow: hidden; }
  .cc-progress-fill { height: 100%; border-radius: 9px; transition: width .5s ease, background .5s ease; }

  .cc-close-btn {
    width: 2rem; height: 2rem; border-radius: .6rem;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(145deg, #fff, #f8fafc);
    border: 1px solid #e2e8f0; cursor: pointer;
    transition: all .25s ease; box-shadow: 0 1px 3px rgba(0,0,0,.03), inset 0 1px 0 #fff;
  }
  @media (min-width: 640px) { .cc-close-btn { width: 2.2rem; height: 2.2rem; border-radius: .7rem; } }
  .cc-close-btn:hover {
    background: linear-gradient(145deg, #fef2f2, #fff5f5); border-color: #fecaca;
    box-shadow: 0 3px 10px rgba(239,68,68,.06);
  }

  .cc-body { flex: 1; overflow-y: auto; }
  .cc-body::-webkit-scrollbar { width: 5px; }
  .cc-body::-webkit-scrollbar-track { background: transparent; }
  .cc-body::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 9px; }
  .cc-body::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }

  .cc-shine {
    background: linear-gradient(145deg, rgba(255,255,255,.5) 0%, transparent 40%, rgba(0,0,0,.01) 100%);
  }

  .cc-section-icon-violet {
    width: 1.5rem; height: 1.5rem; border-radius: .45rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #f3e8ff, #ede9fe); border: 1px solid #d8b4fe;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.6);
  }
  .cc-section-icon-blue {
    width: 1.5rem; height: 1.5rem; border-radius: .45rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #dbeafe, #eff6ff); border: 1px solid #93c5fd;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.5);
  }
  .cc-section-icon-amber {
    width: 1.5rem; height: 1.5rem; border-radius: .45rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #fef3c7, #fffbeb); border: 1px solid #fde68a;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.5);
  }

  .cc-field-card-violet {
    position: relative; padding: 1rem; border-radius: 1rem; overflow: hidden;
    background: linear-gradient(145deg, #f5f3ff, #ede9fe, #f5f3ff); border: 1px solid #ddd6fe;
    box-shadow: 0 4px 14px rgba(139,92,246,.04), 0 1px 2px rgba(0,0,0,.02), inset 0 2px 0 rgba(255,255,255,.55), inset 0 -1px 0 rgba(0,0,0,.015);
  }
  @media (min-width: 640px) { .cc-field-card-violet { padding: 1.15rem; border-radius: 1.15rem; } }

  .cc-field-card-blue {
    position: relative; padding: 1rem; border-radius: 1rem; overflow: hidden;
    background: linear-gradient(145deg, #eff6ff, #dbeafe, #eff6ff); border: 1px solid #bfdbfe;
    box-shadow: 0 4px 14px rgba(59,130,246,.04), 0 1px 2px rgba(0,0,0,.02), inset 0 2px 0 rgba(255,255,255,.55), inset 0 -1px 0 rgba(0,0,0,.015);
  }
  @media (min-width: 640px) { .cc-field-card-blue { padding: 1.15rem; border-radius: 1.15rem; } }

  .cc-field-card-emerald {
    position: relative; padding: 1rem; border-radius: 1rem; overflow: hidden;
    background: linear-gradient(145deg, #ecfdf5, #d1fae5, #ecfdf5); border: 1px solid #a7f3d0;
    box-shadow: 0 4px 14px rgba(16,185,129,.04), 0 1px 2px rgba(0,0,0,.02), inset 0 2px 0 rgba(255,255,255,.5), inset 0 -1px 0 rgba(0,0,0,.015);
  }
  @media (min-width: 640px) { .cc-field-card-emerald { padding: 1.15rem; border-radius: 1.15rem; } }

  .cc-field-card-amber {
    position: relative; padding: 1rem; border-radius: 1rem; overflow: hidden;
    background: linear-gradient(145deg, #fffbeb, #fef3c7, #fffbeb); border: 1px solid #fde68a;
    box-shadow: 0 4px 14px rgba(245,158,11,.04), 0 1px 2px rgba(0,0,0,.02), inset 0 2px 0 rgba(255,255,255,.5), inset 0 -1px 0 rgba(0,0,0,.015);
  }
  @media (min-width: 640px) { .cc-field-card-amber { padding: 1.15rem; border-radius: 1.15rem; } }

  .cc-field-card-rose {
    position: relative; padding: 1rem; border-radius: 1rem; overflow: hidden;
    background: linear-gradient(145deg, #fff1f2, #ffe4e6, #fff1f2); border: 1px solid #fecdd3;
    box-shadow: 0 4px 14px rgba(244,63,94,.04), 0 1px 2px rgba(0,0,0,.02), inset 0 2px 0 rgba(255,255,255,.5), inset 0 -1px 0 rgba(0,0,0,.015);
  }
  @media (min-width: 640px) { .cc-field-card-rose { padding: 1.15rem; border-radius: 1.15rem; } }

  .cc-field-card-slate {
    position: relative; padding: 1rem; border-radius: 1rem; overflow: hidden;
    background: linear-gradient(145deg, #f8fafc, #f1f5f9, #f8fafc); border: 1px solid #e2e8f0;
    box-shadow: 0 4px 14px rgba(100,116,139,.03), 0 1px 2px rgba(0,0,0,.02), inset 0 2px 0 rgba(255,255,255,.6), inset 0 -1px 0 rgba(0,0,0,.01);
  }
  @media (min-width: 640px) { .cc-field-card-slate { padding: 1.15rem; border-radius: 1.15rem; } }

  .cc-label {
    display: flex; align-items: center; gap: .35rem;
    font-size: .62rem; font-weight: 700; color: #64748b;
    margin-bottom: .45rem; text-transform: uppercase; letter-spacing: .12em;
  }
  @media (min-width: 640px) { .cc-label { font-size: .65rem; margin-bottom: .5rem; } }

  .cc-input {
    position: relative; z-index: 1; width: 100%;
    padding: .65rem .85rem; border-radius: .75rem;
    font-size: .8rem; color: #1e293b;
    background: linear-gradient(145deg, rgba(255,255,255,.85), rgba(255,255,255,.95));
    border: 1.5px solid rgba(0,0,0,.06); outline: none;
    transition: all .3s ease;
    box-shadow: inset 0 2px 4px rgba(0,0,0,.02), 0 1px 2px rgba(0,0,0,.02);
  }
  @media (min-width: 640px) { .cc-input { padding: .7rem .95rem; font-size: .84rem; border-radius: .85rem; } }
  .cc-input:focus {
    background: #fff; border-color: rgba(139,92,246,.25);
    box-shadow: inset 0 1px 2px rgba(0,0,0,.01);
  }
  .cc-input::placeholder { color: #cbd5e1; }
  .cc-input-icon { padding-left: 2.25rem; }
  @media (min-width: 640px) { .cc-input-icon { padding-left: 2.5rem; } }

  .cc-focus-ring {
    position: absolute; inset: -3px; border-radius: calc(.75rem + 3px);
    pointer-events: none; transition: opacity .35s ease, box-shadow .35s ease;
  }
  @media (min-width: 640px) { .cc-focus-ring { border-radius: calc(.85rem + 3px); } }

  .cc-day-btn {
    flex: 1; aspect-ratio: 1;
    display: flex; align-items: center; justify-content: center;
    border-radius: .65rem; border: 1.5px solid;
    font-size: .68rem; font-weight: 800;
    cursor: pointer; transition: all .3s cubic-bezier(.4,0,.2,1);
    max-width: 2.5rem;
  }
  @media (min-width: 640px) {
    .cc-day-btn { border-radius: .75rem; font-size: .72rem; max-width: 2.8rem; }
  }

  .cc-preset-card {
    position: relative; padding: .7rem; border-radius: .85rem; border: 1.5px solid;
    cursor: pointer; overflow: hidden; text-align: center;
    transition: all .35s cubic-bezier(.4,0,.2,1);
  }
  @media (min-width: 640px) { .cc-preset-card { padding: .85rem; border-radius: 1rem; } }
  .cc-preset-card:hover { transform: translateY(-2px) scale(1.02) !important; }

  .cc-tip-card {
    display: flex; align-items: flex-start; gap: .75rem;
    padding: .85rem 1rem; border-radius: .85rem;
    background: linear-gradient(145deg, #eff6ff, #dbeafe, #eff6ff);
    border: 1px solid #bfdbfe;
    box-shadow: 0 2px 8px rgba(59,130,246,.03), inset 0 1px 0 rgba(255,255,255,.5);
  }
  @media (min-width: 640px) { .cc-tip-card { padding: 1rem 1.15rem; border-radius: 1rem; } }
  .cc-tip-icon {
    width: 1.75rem; height: 1.75rem; border-radius: .5rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #dbeafe, #bfdbfe); border: 1px solid #93c5fd;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.5);
  }

  .cc-preview-card {
    display: flex; align-items: center; gap: .75rem;
    padding: .85rem 1rem; border-radius: .85rem;
    background: linear-gradient(145deg, #f5f3ff, #ede9fe, #f5f3ff);
    border: 1px solid #ddd6fe;
    box-shadow: 0 2px 8px rgba(139,92,246,.04), inset 0 1px 0 rgba(255,255,255,.5);
  }
  @media (min-width: 640px) { .cc-preview-card { padding: 1rem 1.15rem; border-radius: 1rem; } }
  .cc-preview-icon {
    width: 2rem; height: 2rem; border-radius: .6rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #ede9fe, #ddd6fe); border: 1px solid #c4b5fd;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.5);
  }

  .cc-footer {
    padding: 1rem 1.25rem; background: linear-gradient(0deg, #f8fafc, #fff);
    shrink: 0; position: relative;
  }
  @media (min-width: 640px) { .cc-footer { padding: 1.15rem 1.75rem; } }

  .cc-btn-primary {
    position: relative; padding: .65rem 1.25rem; border-radius: .85rem;
    font-size: .78rem; font-weight: 800; color: #fff;
    background: linear-gradient(145deg, #8b5cf6, #7c3aed, #6d28d9);
    border: none; cursor: pointer; overflow: hidden;
    transition: all .35s cubic-bezier(.4,0,.2,1);
    box-shadow: 0 6px 20px rgba(124,58,237,.2), 0 2px 4px rgba(0,0,0,.06),
      inset 0 1px 0 rgba(255,255,255,.15), inset 0 -2px 0 rgba(0,0,0,.12);
  }
  @media (min-width: 640px) { .cc-btn-primary { padding: .7rem 1.5rem; font-size: .82rem; border-radius: .95rem; } }
  .cc-btn-primary:hover:not(:disabled) {
    transform: translateY(-2px) scale(1.02);
    box-shadow: 0 12px 32px rgba(124,58,237,.25), 0 4px 8px rgba(0,0,0,.08),
      inset 0 1px 0 rgba(255,255,255,.2), inset 0 -2px 0 rgba(0,0,0,.15);
  }
  .cc-btn-primary:active:not(:disabled) {
    transform: translateY(1px) scale(.98);
    box-shadow: 0 2px 8px rgba(124,58,237,.15), 0 1px 2px rgba(0,0,0,.04),
      inset 0 2px 4px rgba(0,0,0,.12);
  }
  .cc-btn-primary:disabled { opacity: .45; cursor: not-allowed; }

  .cc-btn-cancel {
    padding: .65rem 1rem; border-radius: .85rem;
    font-size: .78rem; font-weight: 600; color: #64748b;
    background: linear-gradient(145deg, #fff, #f8fafc);
    border: 1px solid #e2e8f0; cursor: pointer;
    transition: all .25s ease;
    box-shadow: 0 1px 3px rgba(0,0,0,.02), inset 0 1px 0 #fff;
  }
  @media (min-width: 640px) { .cc-btn-cancel { padding: .7rem 1.25rem; font-size: .82rem; border-radius: .95rem; } }
  .cc-btn-cancel:hover {
    background: linear-gradient(145deg, #f8fafc, #f1f5f9);
    border-color: #cbd5e1; color: #475569;
  }

  .cc-btn-ghost {
    display: flex; align-items: center; gap: .3rem;
    padding: .5rem .75rem; border-radius: .7rem;
    font-size: .7rem; font-weight: 600; color: #94a3b8;
    background: transparent; border: 1px solid transparent;
    cursor: pointer; transition: all .25s ease;
  }
  .cc-btn-ghost:hover { color: #64748b; background: #f1f5f9; border-color: #e2e8f0; }

  .cc-btn-outline {
    display: flex; align-items: center; gap: .3rem;
    padding: .5rem .85rem; border-radius: .7rem;
    font-size: .7rem; font-weight: 700; color: #7c3aed;
    background: linear-gradient(145deg, #f3e8ff, #ede9fe);
    border: 1px solid #d8b4fe; cursor: pointer;
    transition: all .25s ease;
    box-shadow: 0 1px 3px rgba(139,92,246,.04), inset 0 1px 0 rgba(255,255,255,.5);
  }
  .cc-btn-outline:hover {
    background: linear-gradient(145deg, #ede9fe, #ddd6fe);
    box-shadow: 0 4px 12px rgba(139,92,246,.08); transform: translateY(-1px);
  }
`;