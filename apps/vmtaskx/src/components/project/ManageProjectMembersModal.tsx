'use client';

import { useState, useEffect } from 'react';
import { X, Shield, User, Loader2, Plus, Trash2 } from 'lucide-react';
import { useProjectMembers, useTeamMembers } from '@/lib/hooks';

export default function ManageProjectMembersModal({
  projectId,
  teamId,
  onClose,
}: {
  projectId: string;
  teamId?: string;
  onClose: () => void;
}) {
  const { members, loadMembers, addMember, updateMemberRole, removeMember, isLoading: membersLoading } = useProjectMembers(projectId);
  const { teamMembers, loadTeamMembers } = useTeamMembers(teamId);
  
  const [selectedUser, setSelectedUser] = useState('');
  const [selectedRole, setSelectedRole] = useState('MEMBER');
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState('');

  const AVAILABLE_ROLES = ['OWNER', 'MANAGER', 'MEMBER', 'VIEWER', 'GUEST'];

  useEffect(() => {
    loadMembers();
    if (teamId) loadTeamMembers();
  }, [loadMembers, loadTeamMembers, teamId]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) {
      setError('Please select a user to add.');
      return;
    }
    
    // Check if user is already a member
    if (members.some(m => m.userId === selectedUser)) {
      setError('User is already a member of this project.');
      return;
    }

    setIsAdding(true);
    setError('');
    try {
      await addMember(selectedUser, selectedRole);
      setSelectedUser('');
      setSelectedRole('MEMBER');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add member.');
    } finally {
      setIsAdding(false);
    }
  };

  const handleRoleChange = async (userId: string, newRole: string) => {
    try {
      await updateMemberRole(userId, newRole);
    } catch (err: unknown) {
      console.error('Failed to update role', err);
    }
  };

  const handleRemoveMember = async (userId: string) => {
    if (!window.confirm('Are you sure you want to remove this member from the project?')) return;
    try {
      await removeMember(userId);
    } catch (err: unknown) {
      console.error('Failed to remove member', err);
    }
  };

  // Filter out users who are already members from the dropdown
  // teamMembers contains objects like { userId, role, user: { id, email, name } }
  const availableUsers = teamMembers.filter(tm => !members.some(m => m.userId === tm.userId));

  return (
    <>
      <div className="fixed inset-0 z-50 bg-[#020a09]/70 backdrop-blur-md" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-6 pointer-events-none">
        <div className="w-full max-w-2xl bg-[#051a15]/80 backdrop-blur-[80px] border border-white/10 rounded-[3rem] p-8 md:p-12 shadow-[0_40px_120px_rgba(0,0,0,0.8)] pointer-events-auto flex flex-col max-h-[90vh]">
          
          {/* Header */}
          <div className="flex items-start justify-between mb-8 shrink-0">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)] mb-2">
                Access Control
              </p>
              <h2 className="text-3xl font-bold text-white tracking-tighter">
                Project Members
              </h2>
            </div>
            <button onClick={onClose} className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-[var(--brand)] transition-all shrink-0">
              <X size={16} />
            </button>
          </div>

          {/* Add Member Form */}
          <form onSubmit={handleAddMember} className="mb-8 shrink-0 bg-white/5 border border-white/10 rounded-[2rem] p-6 space-y-4">
            <h3 className="text-xs font-black uppercase tracking-widest text-white/50 mb-4">Add New Member</h3>
            <div className="flex flex-col md:flex-row gap-4">
              <select
                value={selectedUser}
                onChange={(e) => setSelectedUser(e.target.value)}
                className="flex-1 px-4 py-3 rounded-2xl bg-black/40 border border-white/10 text-white outline-none focus:border-[var(--brand)] transition-colors text-sm appearance-none"
              >
                <option value="" disabled className="bg-[#050817]">
                  {teamId ? 'Select a team member...' : 'Team required to add members'}
                </option>
                {availableUsers.map(tm => (
                  <option key={tm.userId} value={tm.userId} className="bg-[#050817]">
                    {tm.user?.email} {tm.user?.name ? `(${tm.user.name})` : ''}
                  </option>
                ))}
              </select>
              
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="md:w-40 px-4 py-3 rounded-2xl bg-black/40 border border-white/10 text-white outline-none focus:border-[var(--brand)] transition-colors text-sm appearance-none"
              >
                {AVAILABLE_ROLES.map(r => (
                  <option key={r} value={r} className="bg-[#050817]">{r}</option>
                ))}
              </select>
              
              <button 
                type="submit" 
                disabled={isAdding || !selectedUser} 
                className="px-6 py-3 rounded-2xl bg-[var(--brand)] text-white text-[10px] font-black uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2 shrink-0"
              >
                {isAdding ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} strokeWidth={3} />}
                Add
              </button>
            </div>
            {error && <p className="text-rose-400 text-xs font-bold uppercase tracking-widest">{error}</p>}
          </form>

          {/* Members List */}
          <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
            {membersLoading && members.length === 0 ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 size={28} className="animate-spin text-[var(--brand)]" />
              </div>
            ) : members.length === 0 ? (
              <div className="text-center py-10">
                <p className="text-white/30 text-sm">No members found.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {members.map(member => (
                  <div key={member.id} className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-[1.5rem] bg-white/[0.02] border border-white/5 hover:bg-white/[0.04] transition-all">
                    
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-[var(--brand)]/20 text-[var(--brand)] flex items-center justify-center shrink-0">
                        {member.role === 'OWNER' || member.role === 'MANAGER' ? <Shield size={18} /> : <User size={18} />}
                      </div>
                      <div className="overflow-hidden">
                        <p className="text-sm font-bold text-white truncate">
                          {member.user?.email || 'Unknown User'}
                        </p>
                        <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest">
                          Added {new Date(member.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <select
                        value={member.role}
                        onChange={(e) => handleRoleChange(member.userId, e.target.value)}
                        className="px-4 py-2 rounded-xl bg-black/40 border border-white/10 text-xs font-bold text-white outline-none focus:border-[var(--brand)] transition-colors appearance-none cursor-pointer"
                      >
                        {AVAILABLE_ROLES.map(r => (
                          <option key={r} value={r} className="bg-[#050817]">{r}</option>
                        ))}
                      </select>

                      <button
                        onClick={() => handleRemoveMember(member.userId)}
                        className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center hover:bg-rose-500 hover:text-white transition-all"
                        title="Remove Member"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                  </div>
                ))}
              </div>
            )}
          </div>
          
        </div>
      </div>
    </>
  );
}
