import { useState, useMemo } from 'react';
import { 
  Users as UsersIcon, ShieldCheck, UserPlus, Search, Filter, Eye, X, Edit2, Trash2, CheckCircle, XCircle, Mail, Loader2
} from 'lucide-react';
import AddUserModal from '../../admin-school/AdminOps/Users/AddUserModal';
import RolePermissionsModal from '../../admin-school/AdminOps/Users/RolePermissionsModal';
import { useTranslation } from 'react-i18next';
import { useUsers, useUpdateUser, useDeleteUser } from '../../../hooks/admin-school/useUsers';
import { useInvitations, useResendInvitation, useRevokeInvitation } from '../../../hooks/admin-school/useInvitations';
import type { User, Invitation } from '../../../types';
import ConfirmModal from '../../../components/ConfirmModal';
import toast from 'react-hot-toast';
import ErrorState from '../../../components/ErrorState';

interface UsersProps {
  activeSubPage?: string;
}

export default function Users({ activeSubPage: _activeSubPage }: UsersProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('All Users');
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [isRolePermissionsModalOpen, setIsRolePermissionsModalOpen] =
    useState(false);
  const { data: users, isLoading , isError } = useUsers();
  const deleteUser = useDeleteUser();
  const updateUser = useUpdateUser();
  const { data: invitations, isLoading: loadingInvitations } = useInvitations();
  const resendInvitation = useResendInvitation();
  const revokeInvitation = useRevokeInvitation();
  const [filterActive, setFilterActive] = useState(false);
  const [filterRole, setFilterRole] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [detailUser, setDetailUser] = useState<User | null>(null);
  const [expandedRoleIdx, setExpandedRoleIdx] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const roleDescriptions: Record<string, string> = {
    admin: 'Full access to all system features and settings.',
    teacher: 'Access to assigned classes, grading, and attendance.',
    parent: 'View student records, grades, and attendance.',
    student: 'Access to courses, assignments, and personal records.',
    staff: 'Access to assigned operational modules and tools.',
  };

  const computedRoles = useMemo(() => {
    if (!users) return [];
    const roleMap: Record<string, number> = {};
    users.data.forEach((u: User) => { roleMap[u.role] = (roleMap[u.role] || 0) + 1; });
    return Object.entries(roleMap).map(([name, count]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      users: count,
      description: roleDescriptions[name] || `Access configured for ${name} role.`,
    }));
  }, [users]);

  const renderContent = () => {
    switch (activeTab) {
      case 'Roles & Permissions':
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">{t('users.roles_permissions')}</h2>
              <button onClick={() => setIsRolePermissionsModalOpen(true)} className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" />
                {t('admin_ops.view_permissions', 'View Permissions')}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 overflow-y-auto pb-4">
              {computedRoles.map((role, i) => (
                <div key={i} className="p-5 border border-gray-200 rounded-2xl hover:border-indigo-300 hover:shadow-md transition-all bg-white group cursor-pointer">
                  <div className="flex justify-between items-start mb-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <button onClick={() => setExpandedRoleIdx(expandedRoleIdx === i ? null : i)} className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all">
                      <Eye className="w-4 h-4" />
                    </button>
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 mb-1">{role.name}</h3>
                  <p className="text-sm text-gray-500 mb-4 line-clamp-2">{role.description}</p>
                  <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                    <span className="text-sm font-medium text-gray-700">{role.users} Users</span>
                    <span className="text-xs font-medium text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg cursor-pointer" onClick={() => setExpandedRoleIdx(expandedRoleIdx === i ? null : i)}>View Permissions</span>
                  </div>
                  {expandedRoleIdx === i && (
                    <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                      <p className="text-xs text-gray-500">{role.description}</p>
                      <div className="flex flex-wrap gap-1">
                        {['read', 'write', 'manage'].map(perm => (
                          <span key={perm} className="text-[10px] font-medium bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{perm}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      case 'Invitations':
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">{t('users.pending_invitations')}</h2>
              <button onClick={() => {
                const pending = invitations?.filter((inv: Invitation) => inv.status === 'pending') || [];
                if (!pending.length) { toast.error(t('users.no_pending_invitations')); return; }
                pending.forEach((inv: Invitation) => resendInvitation.mutate(inv.id));
                toast.success(`Resending ${pending.length} pending invitation(s)...`);
              }} className="bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors flex items-center gap-2">
                <Mail className="w-4 h-4" />
                {t('users.resend_all')}
              </button>
            </div>
            {loadingInvitations ? (
              <div className="flex-1 flex items-center justify-center"><Loader2 className="w-8 h-8 text-indigo-500 animate-spin" /></div>
            ) : !invitations?.length ? (
              <div className="flex-1 flex items-center justify-center text-gray-500 italic border border-dashed rounded-2xl">{t('users.no_pending_invitations')}</div>
            ) : (
            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              <table className="w-full text-start border-collapse">
                <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                  <tr>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">Email</th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">{t('users.role')}</th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">Sent Date</th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">{t('users.status')}</th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">{t('users.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {invitations.map((inv: Invitation) => (
                    <tr key={inv.id} className="hover:bg-gray-50/50 transition-colors group">
                      <td className="py-4 px-6 font-medium text-gray-900">{inv.email}</td>
                      <td className="py-4 px-6 text-sm text-gray-700">{inv.role}</td>
                      <td className="py-4 px-6 text-sm text-gray-500">{inv.sent_at ? new Date(inv.sent_at).toLocaleDateString() : '—'}</td>
                      <td className="py-4 px-6">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                          inv.status === 'pending' 
                            ? 'bg-amber-50 text-amber-700 border-amber-100' 
                            : inv.status === 'expired' ? 'bg-red-50 text-red-700 border-red-100'
                            : 'bg-gray-50 text-gray-700 border-gray-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${inv.status === 'pending' ? 'bg-amber-500' : inv.status === 'expired' ? 'bg-red-500' : 'bg-gray-400'}`}></span>
                          {inv.status.charAt(0).toUpperCase() + inv.status.slice(1)}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-end">
                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => resendInvitation.mutate(inv.id)} className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors" title="Resend">
                            <Mail className="w-4 h-4" />
                          </button>
                          <button onClick={() => revokeInvitation.mutate(inv.id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Revoke">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </div>
        );
      case 'All Users':
      default:
        if (isLoading) {
          return (
            <div className="flex-1 flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
            </div>
          );
        }

        return (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Search and Filter Bar */}
            <div className="flex flex-col sm:flex-row gap-4 mb-6 shrink-0">
              <div className="relative flex-1">
                <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input 
                  type="text" 
                  placeholder={t('users.search_users')}
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                />
              </div>
              <button
                onClick={() => setFilterActive(!filterActive)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border transition-all ${
                  filterActive
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                }`}
              >
                <Filter className="w-4 h-4" />
                {t('common.filter')}
              </button>
              {filterActive && (
                <select value={filterRole} onChange={e => setFilterRole(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="all">All Roles</option>
                  {computedRoles.map(r => <option key={r.name} value={r.name.toLowerCase()}>{r.name}</option>)}
                </select>
              )}
            </div>

            {/* Data Table */}
            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              <table className="w-full text-start border-collapse">
                <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                  <tr>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">{t('users.user')}</th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">{t('users.role')}</th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">{t('users.status')}</th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">{t('users.joined')}</th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">{t('users.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(() => {
                    let filtered = filterRole === 'all' ? users?.data : users?.data?.filter((u: User) => u.role === filterRole);
                    if (searchQuery.trim()) {
                      const q = searchQuery.toLowerCase();
                      filtered = filtered?.filter((u: User) => u.name?.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.role.toLowerCase().includes(q));
                    }
                    return filtered;
                  })()?.map((user: User, _i: number) => (
                    <tr key={user.id} className="hover:bg-gray-50/50 transition-colors group">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold">
                            {user.name?.[0] || user.email[0].toUpperCase()}
                          </div>
                          {editingUserId === user.id ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={editName}
                                onChange={e => setEditName(e.target.value)}
                                className="px-2 py-1 border border-indigo-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-40"
                                autoFocus
                                onKeyDown={e => {
                                  if (e.key === 'Enter') { updateUser.mutate({ id: user.id, name: editName }); setEditingUserId(null); }
                                  if (e.key === 'Escape') setEditingUserId(null);
                                }}
                              />
                              <button onClick={() => { updateUser.mutate({ id: user.id, name: editName }); setEditingUserId(null); }} className="p-1 text-emerald-600 hover:bg-emerald-50 rounded">
                                <CheckCircle className="w-4 h-4" />
                              </button>
                              <button onClick={() => setEditingUserId(null)} className="p-1 text-gray-400 hover:bg-gray-100 rounded">
                                <XCircle className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                          <div>
                            <div className="font-medium text-gray-900">{user.name || 'No Name'}</div>
                            <div className="text-xs text-gray-500">{user.email}</div>
                          </div>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                          {user.role}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border bg-emerald-50 text-emerald-700 border-emerald-100">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                          Active
                        </span>
                      </td>
                      <td className="py-4 px-6 text-sm text-gray-500">
                        {new Date(user.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-4 px-6 text-end">
                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => {
                            setEditingUserId(user.id);
                            setEditName(user.name || '');
                          }} className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors" title="Edit User">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button onClick={() => setConfirmDeleteId(user.id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete User">
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <button onClick={() => setDetailUser(user)} className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors" title="View Details">
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
    }
  };

  if (isError) return <ErrorState />;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex-1 flex flex-row px-1 sm:px-2 md:px-4 gap-1 sm:gap-1.5 md:gap-3 overflow-hidden min-h-0">
        {/* Left Sub-nav Pill */}
        <div className="w-fit h-fit bg-[#1e3a5f] rounded-lg sm:rounded-xl md:rounded-2xl flex flex-col items-center justify-center py-1.5 px-0.5 sm:py-2 sm:px-0.5 md:py-3 md:px-1 gap-0.5 sm:gap-1 md:gap-2 text-white/60 shadow-sm shrink-0 overflow-y-auto no-scrollbar -ms-1 sm:-ms-2 lg:-ms-4">
          <button 
            onClick={() => setActiveTab('All Users')}
            className={`flex flex-col items-center gap-0.5 group min-w-8 transition-colors ${activeTab === 'All Users' ? 'text-white' : 'hover:text-white'}`}
          >
            <UsersIcon className="w-4 h-4 md:w-5 md:h-5" />
            <span className="text-[8px] md:text-[9px] font-medium text-center leading-tight">{t('users.all_users')}</span>
          </button>
          <button 
            onClick={() => setActiveTab('Roles & Permissions')}
            className={`flex flex-col items-center gap-0.5 group min-w-8 transition-colors ${activeTab === 'Roles & Permissions' ? 'text-white' : 'hover:text-white'}`}
          >
            <ShieldCheck className="w-4 h-4 md:w-5 md:h-5" />
            <span className="text-[8px] md:text-[9px] font-medium text-center leading-tight">{t('users.roles_permissions')}</span>
          </button>
          <button 
            onClick={() => setActiveTab('Invitations')}
            className={`flex flex-col items-center gap-0.5 group min-w-8 transition-colors ${activeTab === 'Invitations' ? 'text-white' : 'hover:text-white'}`}
          >
            <UserPlus className="w-4 h-4 md:w-5 md:h-5" />
            <span className="text-[8px] md:text-[9px] font-medium text-center leading-tight">{t('users.invitations')}</span>
          </button>
        </div>

        {/* White Content Card */}
        <div className="flex-1 bg-white rounded-2xl md:rounded-4xl p-6 md:p-8 xl:p-10 shadow-sm flex flex-col min-h-0 overflow-hidden">
          <div className="flex items-center justify-between mb-6 md:mb-8 shrink-0">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2 md:mb-3">{t('subnav.profiles')}</h1>
              <p className="text-gray-500 text-sm md:text-base xl:text-lg">{t('users.manage_access')}</p>
            </div>
            <button 
              onClick={() => setIsAddUserModalOpen(true)}
              className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              {t('users.add_user')}
            </button>
          </div>

          {renderContent()}
        </div>
      </div>

      <AddUserModal 
        isOpen={isAddUserModalOpen} 
        onClose={() => setIsAddUserModalOpen(false)} 
      />
      <RolePermissionsModal
        isOpen={isRolePermissionsModalOpen}
        onClose={() => setIsRolePermissionsModalOpen(false)}
      />

      {/* User Detail Panel */}
      {detailUser && (
        <>
          <div className="fixed inset-0 bg-black/20 z-40" onClick={() => setDetailUser(null)} />
          <div className="fixed inset-y-0 inset-e-0 w-full max-w-md bg-white shadow-2xl z-50 flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">{t('users.user')} Details</h2>
              <button onClick={() => setDetailUser(null)} className="p-2 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-2xl font-bold">
                  {detailUser.name?.[0] || detailUser.email[0].toUpperCase()}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900">{detailUser.name || 'No Name'}</h3>
                  <p className="text-sm text-gray-500">{detailUser.email}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">{t('users.role')}</p>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">{detailUser.role}</span>
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">{t('users.status')}</p>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-100">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />Active
                  </span>
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">{t('users.joined')}</p>
                <p className="text-sm text-gray-700">{new Date(detailUser.created_at).toLocaleDateString()}</p>
              </div>
              {detailUser.phone && (
                <div>
                  <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">Phone</p>
                  <p className="text-sm text-gray-700">{detailUser.phone}</p>
                </div>
              )}
            </div>
            <div className="p-6 border-t border-gray-100 flex gap-3">
              <button onClick={() => { setEditingUserId(detailUser.id); setEditName(detailUser.name || ''); setDetailUser(null); }} className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2">
                <Edit2 className="w-4 h-4" /> Edit
              </button>
            </div>
          </div>
        </>
      )}
      <ConfirmModal isOpen={!!confirmDeleteId} title="Delete User" message="Are you sure you want to delete this user? This cannot be undone." onConfirm={() => { if (confirmDeleteId) deleteUser.mutate(confirmDeleteId); setConfirmDeleteId(null); }} onCancel={() => setConfirmDeleteId(null)} />
    </div>
  );
}
