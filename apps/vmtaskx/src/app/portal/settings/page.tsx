'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks';
import { readAuthUser } from '@/lib/auth';
import { Save, Loader2, User, Bell, Shield, Palette, Layout, Users, Check, Settings2, Trash2, Plus, X } from 'lucide-react';

type Tab = 'profile' | 'notifications' | 'appearance' | 'security' | 'project' | 'team' | 'roles';

const TABS: { id: Tab; label: string; icon: any }[] = [
  { id: 'profile', label: 'User Profile', icon: <User size={18} /> },
  { id: 'roles', label: 'Roles & Permissions', icon: <Settings2 size={18} /> },
  { id: 'project', label: 'Project Config', icon: <Layout size={18} /> },
  { id: 'team', label: 'Team Workspace', icon: <Users size={18} /> },
  { id: 'notifications', label: 'Alerts & Comms', icon: <Bell size={18} /> },
  { id: 'security', label: 'Access Control', icon: <Shield size={18} /> },
  { id: 'appearance', label: 'Visual Interface', icon: <Palette size={18} /> },
];

const THEMES = [
  { id: 'theme-stealth-dark', label: 'Stealth Dark', color: 'bg-[#020a09]' },
  { id: 'theme-adaptive', label: 'Adaptive', color: 'bg-slate-900' },
  { id: 'theme-high-contrast', label: 'High Contrast', color: 'bg-black border border-white/40' },
];

export default function SettingsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('profile');
  
  // Profile State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  
  // Notif State
  const [emailNotif, setEmailNotif] = useState(true);
  const [taskReminders, setTaskReminders] = useState(true);
  
  // Project State
  const [projectName, setProjectName] = useState('VM TaskX');
  const [projectDesc, setProjectDesc] = useState('Enterprise Task Management Node');
  const [allowSprints, setAllowSprints] = useState(true);

  // Appearance State
  const [currentTheme, setCurrentTheme] = useState('theme-stealth-dark');

  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  // Roles State
  const [roles, setRoles] = useState<any[]>([]);
  const [isRolesLoading, setIsRolesLoading] = useState(false);
  const [editingRole, setEditingRole] = useState<any>(null);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [showRoleForm, setShowRoleForm] = useState(false);

  const PERMISSIONS = [
    { id: 'team.manage', label: 'Manage Team', group: 'Team' },
    { id: 'team.view', label: 'View Team', group: 'Team' },
    { id: 'project.create', label: 'Create Projects', group: 'Project' },
    { id: 'project.edit', label: 'Edit Project Info', group: 'Project' },
    { id: 'project.delete', label: 'Delete Projects', group: 'Project' },
    { id: 'project.view', label: 'View Projects', group: 'Project' },
    { id: 'task.create', label: 'Create Tasks', group: 'Tasks' },
    { id: 'task.edit', label: 'Edit Tasks', group: 'Tasks' },
    { id: 'task.delete', label: 'Delete Tasks', group: 'Tasks' },
    { id: 'task.assign', label: 'Assign & Reassign', group: 'Tasks' },
    { id: 'task.view', label: 'View Tasks', group: 'Tasks' },
    { id: 'sprint.manage', label: 'Manage Sprints', group: 'Project' },
    { id: 'comment.create', label: 'Post Comments', group: 'Comms' },
    { id: 'label.manage', label: 'Manage Labels', group: 'Project' },
  ];

  // Load Settings from LocalStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    try {
      const saved = localStorage.getItem('vmtaskx-settings');
      if (saved) {
        const data = JSON.parse(saved);
        setName(data.name || '');
        setTimezone(data.timezone || 'Asia/Kolkata');
        setEmailNotif(data.emailNotif ?? true);
        setTaskReminders(data.taskReminders ?? true);
        setProjectName(data.projectName || 'VM TaskX');
        setProjectDesc(data.projectDesc || '');
        setAllowSprints(data.allowSprints ?? true);
      }
      
      const theme = localStorage.getItem('vmtaskx-theme') || 'theme-stealth-dark';
      applyTheme(theme);
      fetchRoles();
    } catch (e) {
      console.error('Failed to load settings', e);
    }
  }, []);

  const fetchRoles = async () => {
    setIsRolesLoading(true);
    try {
      const token = localStorage.getItem('vmtaskx-token');
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || '/api'}/task-custom-roles`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setRoles(data);
      }
    } catch (e) {
      console.error('Failed to fetch roles', e);
    } finally {
      setIsRolesLoading(false);
    }
  };

  const handleSaveRole = async () => {
    setIsSaving(true);
    try {
      const token = localStorage.getItem('vmtaskx-token');
      const url = editingRole 
        ? `${process.env.NEXT_PUBLIC_API_URL || '/api'}/task-custom-roles/${editingRole.id}`
        : `${process.env.NEXT_PUBLIC_API_URL || '/api'}/task-custom-roles`;
      
      const res = await fetch(url, {
        method: editingRole ? 'PATCH' : 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}` 
        },
        body: JSON.stringify({
          name: newRoleName,
          description: newRoleDesc,
          permissions: selectedPermissions,
        }),
      });

      if (res.ok) {
        setSuccess(`Role ${editingRole ? 'updated' : 'created'} successfully.`);
        setShowRoleForm(false);
        setEditingRole(null);
        setNewRoleName('');
        setNewRoleDesc('');
        setSelectedPermissions([]);
        fetchRoles();
      } else {
        const data = await res.json();
        setError(data.message || 'Failed to save role');
      }
    } catch {
      setError('Communication link failure.');
    } finally {
       setIsSaving(false);
    }
  };

  const handleDeleteRole = async (id: string) => {
    if (!confirm('Permanent role decommissioning? This cannot be reversed.')) return;
    setIsSaving(true);
    try {
      const token = localStorage.getItem('vmtaskx-token');
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || '/api'}/task-custom-roles/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setSuccess('Role purged from system.');
        fetchRoles();
      } else {
        const data = await res.json();
        setError(data.message || 'Purge failed.');
      }
    } catch {
      setError('Sync failed.');
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) { router.push('/auth/login'); return; }
    const user = readAuthUser();
    if (user) {
      if (!name) setName(user.email?.split('@')[0] || '');
      setEmail(user.email || '');
    }
  }, [isAuthenticated, authLoading]);

  const applyTheme = (themeId: string) => {
    setCurrentTheme(themeId);
    document.documentElement.classList.remove('theme-stealth-dark', 'theme-adaptive', 'theme-high-contrast');
    document.documentElement.classList.add(themeId);
    localStorage.setItem('vmtaskx-theme', themeId);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError('');
    setSuccess('');
    try {
      // Simulate API sync delay
      await new Promise(r => setTimeout(r, 800));
      
      const config = {
        name,
        timezone,
        emailNotif,
        taskReminders,
        projectName,
        projectDesc,
        allowSprints,
      };
      
      localStorage.setItem('vmtaskx-settings', JSON.stringify(config));
      
      setSuccess('Configuration synchronized successfully.');
      setTimeout(() => setSuccess(''), 3000);
    } catch {
      setError('Telemetric synchronization failed.');
    } finally {
      setIsSaving(false);
    }
  };

  if (authLoading) {
    return <div className="flex items-center justify-center h-full"><div className="w-8 h-8 border-2 border-[var(--brand)]/30 border-t-[var(--brand)] rounded-full animate-spin" /></div>;
  }

  return (
    <div className="space-y-16 pb-20">
      <header className="px-4 space-y-4">
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 rounded-full bg-[var(--brand)]/10 text-[var(--brand)] text-[9px] font-black uppercase tracking-[0.2em] border border-[var(--brand)]/20 shadow-lg shadow-[var(--brand)]/5">System Configuration</span>
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--brand)] animate-pulse" />
        </div>
        <h1 className="text-5xl md:text-7xl font-bold tracking-tighter text-white">Workspace <span className="text-white/40 font-black">Control</span></h1>
        <p className="text-lg text-white/40 font-medium max-w-2xl leading-relaxed">Adjust your operational environment, security parameters, and interface aesthetics.</p>
      </header>

      <div className="flex flex-col xl:flex-row gap-12 px-4">
        <div className="flex xl:flex-col gap-2 xl:w-72 flex-shrink-0 overflow-x-auto pb-4 xl:pb-0 custom-scrollbar">
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-4 px-8 py-5 rounded-[2rem] text-left transition-all border shrink-0 ${
                activeTab === tab.id
                  ? 'bg-[var(--brand)]/20 text-white border-[var(--brand)]/30 shadow-[0_20px_40px_rgba(13,159,127,0.15)] scale-105 z-10'
                  : 'text-white/30 border-transparent hover:text-white hover:bg-white/[0.03] hover:border-white/10'
              }`}
            >
              <span className={`transition-colors ${activeTab === tab.id ? 'text-[var(--brand)]' : 'text-white/10'}`}>{tab.icon}</span>
              <span className="text-[10px] font-black uppercase tracking-[0.2em]">{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 relative group">
          <div className="absolute inset-0 bg-gradient-to-br from-[var(--brand)]/5 to-transparent blur-[100px] -z-10 rounded-full opacity-50" />
          <div className="p-10 md:p-16 rounded-[4rem] bg-white/[0.03] border border-white/10 backdrop-blur-3xl shadow-2xl space-y-12 min-h-[600px]">
            {success && <div className="px-8 py-4 rounded-2xl bg-[var(--brand)]/10 border border-[var(--brand)]/20 text-[var(--brand)] text-[10px] font-black uppercase tracking-widest animate-in fade-in slide-in-from-top-2">{success}</div>}
            {error && <div className="px-8 py-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[10px] font-black uppercase tracking-widest animate-in fade-in slide-in-from-top-2">{error}</div>}

            {activeTab === 'profile' && (
              <div className="space-y-10 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)]">Identity Node</p>
                  <h2 className="text-4xl font-bold text-white tracking-tighter">Pilot Profile</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <label className="text-[9px] font-black uppercase tracking-[0.3em] text-white/30 px-1">Tactical Callsign</label>
                    <input value={name} onChange={e => setName(e.target.value)} className="w-full px-8 py-5 rounded-[2rem] bg-white/[0.03] border border-white/10 text-white outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10 transition-all font-bold" placeholder="Your name" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[9px] font-black uppercase tracking-[0.3em] text-white/30 px-1">Comms Frequency (Email)</label>
                    <input value={email} disabled className="w-full px-8 py-5 rounded-[2rem] bg-white/[0.01] border border-white/5 text-white/20 font-bold cursor-not-allowed" />
                  </div>
                </div>
                <div className="space-y-3">
                  <label className="text-[9px] font-black uppercase tracking-[0.3em] text-white/30 px-1">Operational Timebase</label>
                  <select value={timezone} onChange={e => setTimezone(e.target.value)} className="w-full px-8 py-5 rounded-[2rem] bg-white/[0.03] border border-white/10 text-white outline-none focus:border-[var(--brand)] transition-all font-bold appearance-none cursor-pointer">
                    <option value="Asia/Kolkata" className="bg-[#0b1411]">India (IST) • GMT+5:30</option>
                    <option value="UTC" className="bg-[#0b1411]">Universal Time • UTC+0</option>
                    <option value="America/New_York" className="bg-[#0b1411]">Eastern Standard • GMT-5</option>
                    <option value="America/Los_Angeles" className="bg-[#0b1411]">Pacific Standard • GMT-8</option>
                  </select>
                </div>
              </div>
            )}

            {activeTab === 'project' && (
              <div className="space-y-10 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)]">Project Intel</p>
                  <h2 className="text-4xl font-bold text-white tracking-tighter">Workflow Config</h2>
                </div>
                <div className="space-y-8">
                  <div className="space-y-3">
                    <label className="text-[9px] font-black uppercase tracking-[0.3em] text-white/30 px-1">Project Identifier</label>
                    <input value={projectName} onChange={e => setProjectName(e.target.value)} className="w-full px-8 py-5 rounded-[2rem] bg-white/[0.03] border border-white/10 text-white outline-none focus:border-[var(--brand)] transition-all font-bold" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[9px] font-black uppercase tracking-[0.3em] text-white/30 px-1">Mission Objective</label>
                    <textarea value={projectDesc} onChange={e => setProjectDesc(e.target.value)} rows={3} className="w-full px-8 py-5 rounded-[2.5rem] bg-white/[0.03] border border-white/10 text-white outline-none focus:border-[var(--brand)] transition-all font-bold resize-none" />
                  </div>
                  <div className="flex items-center justify-between p-8 rounded-[2rem] bg-white/[0.02] border border-white/5 group hover:border-[var(--brand)]/30 transition-all cursor-pointer" onClick={() => setAllowSprints(!allowSprints)}>
                    <div className="flex items-center gap-5">
                      <div className="w-12 h-12 rounded-2xl bg-[var(--brand)]/10 flex items-center justify-center text-[var(--brand)] border border-[var(--brand)]/20 shadow-inner">
                        <Layout size={20} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">Enable Tactical Sprints</p>
                        <p className="text-xs text-white/30 mt-1">Unlock time-boxed planning and backlog grooming</p>
                      </div>
                    </div>
                    <div className={`w-14 h-7 rounded-full transition-all relative p-1 ${allowSprints ? 'bg-[var(--brand)]' : 'bg-white/10'}`}>
                      <div className={`w-5 h-5 rounded-full bg-white shadow-xl transition-all ${allowSprints ? 'translate-x-7' : 'translate-x-0'}`} />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'team' && (
              <div className="space-y-10 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)]">Force Multipliers</p>
                  <h2 className="text-4xl font-bold text-white tracking-tighter">Squad Management</h2>
                </div>
                <div className="space-y-4">
                  {[
                    { email: 'alpha@vm.com', role: 'Commander', icon: '✪' },
                    { email: 'bravo@vm.com', role: 'Specialist', icon: '◈' },
                    { email: 'charline@vm.com', role: 'Support', icon: '◎' },
                  ].map((m, i) => (
                    <div key={i} className="flex items-center justify-between p-6 rounded-[2rem] bg-white/[0.02] border border-white/5 hover:bg-white/[0.04] transition-all">
                      <div className="flex items-center gap-5">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-white/5 to-white/10 flex items-center justify-center text-xl font-bold text-white/40 border border-white/10">{m.icon}</div>
                        <div>
                          <p className="text-sm font-bold text-white">{m.email}</p>
                          <p className="text-[10px] font-black uppercase tracking-widest text-[var(--brand)] mt-1">{m.role}</p>
                        </div>
                      </div>
                      <button className="px-6 py-3 rounded-xl bg-white/5 text-[9px] font-black uppercase tracking-widest text-white/40 hover:text-rose-400 hover:bg-rose-500/10 transition-all">Relieve</button>
                    </div>
                  ))}
                  <button onClick={() => router.push('/portal/team')} className="w-full p-6 rounded-[2rem] border-2 border-dashed border-white/5 text-white/20 hover:text-[var(--brand)] hover:border-[var(--brand)]/30 hover:bg-[var(--brand)]/5 transition-all text-sm font-bold mt-4">+ Recruit Member</button>
                </div>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="space-y-10 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)]">Transmission Config</p>
                  <h2 className="text-4xl font-bold text-white tracking-tighter">Alert Matrix</h2>
                </div>
                <div className="space-y-4">
                  {[
                    { label: 'Neural Uplink (Email)', sublabel: 'Synchronize task updates direct to your inbox', value: emailNotif, set: setEmailNotif },
                    { label: 'Proximity Warnings', sublabel: 'High-priority alerts for approaching deadlines (24h)', value: taskReminders, set: setTaskReminders },
                  ].map(item => (
                    <div key={item.label} className="flex items-center justify-between p-8 rounded-[2.5rem] bg-white/[0.02] border border-white/5 group hover:border-[var(--brand)]/20 transition-all cursor-pointer" onClick={() => item.set(!item.value)}>
                      <div>
                        <p className="text-base font-bold text-white group-hover:text-[var(--brand)] transition-colors">{item.label}</p>
                        <p className="text-xs text-white/30 mt-1.5">{item.sublabel}</p>
                      </div>
                      <div className={`w-14 h-7 rounded-full transition-all relative p-1 ${item.value ? 'bg-[var(--brand)]' : 'bg-white/10'}`}>
                        <div className={`w-5 h-5 rounded-full bg-white shadow-lg transition-all ${item.value ? 'translate-x-7' : 'translate-x-0'}`} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'appearance' && (
              <div className="space-y-10 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)]">Optics Hub</p>
                  <h2 className="text-4xl font-bold text-white tracking-tighter">Tactical Interface</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {THEMES.map(theme => (
                    <div
                      key={theme.id}
                      onClick={() => applyTheme(theme.id)}
                      className={`relative p-10 rounded-[2.5rem] border text-center cursor-pointer transition-all flex flex-col items-center gap-4 ${
                        currentTheme === theme.id
                          ? 'border-[var(--brand)] bg-[var(--brand)]/10 text-[var(--brand)] shadow-[0_20px_40px_rgba(13,159,127,0.1)]'
                          : 'border-white/5 bg-white/[0.01] text-white/30 hover:text-white/60 hover:border-white/10'
                      }`}
                    >
                      {currentTheme === theme.id && (
                        <div className="absolute top-4 right-4 bg-[var(--brand)] text-white p-1 rounded-full">
                          <Check size={12} />
                        </div>
                      )}
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center border shadow-inner ${theme.color} ${currentTheme === theme.id ? 'border-[var(--brand)]/30' : 'border-white/10 opacity-50'}`}>
                         <Palette size={24} className={currentTheme === theme.id ? 'text-[var(--brand)]' : 'text-white/20'} />
                      </div>
                      <p className="text-[11px] font-black uppercase tracking-[0.2em]">{theme.label}</p>
                    </div>
                  ))}
                </div>
                <div className="p-8 rounded-[2rem] bg-white/[0.02] border border-white/5 border-dashed text-center">
                  <p className="text-xs text-white/30 font-bold italic tracking-wide">
                    {currentTheme === 'theme-high-contrast' 
                      ? 'High Contrast mode enabled for maximum retinal intensity.'
                      : 'VM TaskX enforces High-Intensity Stealth Dark to preserve tactical focus.'}
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'roles' && (
              <div className="space-y-10 animate-in fade-in slide-in-from-right-4 duration-500 max-w-5xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)]">Access Matrix</p>
                    <h2 className="text-4xl font-bold text-white tracking-tighter">Roles & Permissions</h2>
                  </div>
                  {!showRoleForm && (
                     <button
                       onClick={() => { setShowRoleForm(true); setEditingRole(null); setNewRoleName(''); setNewRoleDesc(''); setSelectedPermissions([]); }}
                       className="px-8 py-4 rounded-2xl bg-[var(--brand)] text-white text-[10px] font-black uppercase tracking-[0.2em] hover:scale-105 transition-all shadow-lg shadow-[var(--brand)]/20 flex items-center gap-3"
                     >
                       <Plus size={16} /> Define New Role
                     </button>
                  )}
                </div>

                {showRoleForm ? (
                  <div className="p-10 rounded-[3rem] bg-white/[0.04] border border-white/10 space-y-10 animate-in zoom-in-95 duration-300">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xl font-bold text-white">{editingRole ? 'Modify Signature' : 'New Role Definition'}</h3>
                      <button onClick={() => setShowRoleForm(false)} className="text-white/20 hover:text-white transition-colors"><X size={20} /></button>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                       <div className="space-y-3">
                        <label className="text-[9px] font-black uppercase tracking-[0.3em] text-white/30 px-1">Role Title</label>
                        <input value={newRoleName} onChange={e => setNewRoleName(e.target.value)} className="w-full px-8 py-5 rounded-[2rem] bg-white/[0.03] border border-white/10 text-white outline-none focus:border-[var(--brand)] transition-all font-bold" placeholder="e.g. Architect" />
                      </div>
                      <div className="space-y-3">
                        <label className="text-[9px] font-black uppercase tracking-[0.3em] text-white/30 px-1">Functional Scope</label>
                        <input value={newRoleDesc} onChange={e => setNewRoleDesc(e.target.value)} className="w-full px-8 py-5 rounded-[2rem] bg-white/[0.03] border border-white/10 text-white outline-none focus:border-[var(--brand)] transition-all font-bold" placeholder="Description" />
                      </div>
                    </div>

                    <div className="space-y-6">
                       <label className="text-[9px] font-black uppercase tracking-[0.3em] text-white/30 px-1 block mb-4">Permission Matrix</label>
                       <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                          {PERMISSIONS.map(p => (
                            <div 
                              key={p.id}
                              onClick={() => {
                                if (selectedPermissions.includes(p.id)) {
                                  setSelectedPermissions(selectedPermissions.filter(id => id !== p.id));
                                } else {
                                  setSelectedPermissions([...selectedPermissions, p.id]);
                                }
                              }}
                              className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center gap-3 ${
                                selectedPermissions.includes(p.id)
                                  ? 'bg-[var(--brand)]/10 border-[var(--brand)]/30 text-white'
                                  : 'bg-white/[0.02] border-white/5 text-white/30 hover:bg-white/[0.05]'
                              }`}
                            >
                              <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${selectedPermissions.includes(p.id) ? 'bg-[var(--brand)] border-[var(--brand)]' : 'border-white/20'}`}>
                                 {selectedPermissions.includes(p.id) && <Check size={10} className="text-white" />}
                              </div>
                              <span className="text-[10px] font-bold uppercase tracking-widest">{p.label}</span>
                            </div>
                          ))}
                       </div>
                    </div>

                    <div className="pt-6 border-t border-white/5 flex gap-4">
                       <button onClick={handleSaveRole} className="flex-1 py-5 rounded-[1.5rem] bg-[var(--brand)] text-white text-[10px] font-black uppercase tracking-[0.2em] shadow-xl shadow-[var(--brand)]/20 hover:scale-[1.02] transition-all">Enable Role</button>
                       <button onClick={() => setShowRoleForm(false)} className="px-10 py-5 rounded-[1.5rem] bg-white/5 text-white/30 text-[10px] font-black uppercase tracking-[0.2em] hover:bg-white/10 transition-all">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {roles.length === 0 && !isRolesLoading && (
                      <div className="p-20 text-center space-y-4 rounded-[4rem] border-2 border-dashed border-white/5 bg-white/[0.01]">
                        <div className="w-20 h-20 rounded-[2.5rem] bg-white/5 mx-auto flex items-center justify-center text-white/10"><Shield size={40} /></div>
                        <p className="text-white/20 font-bold uppercase tracking-widest text-[10px]">No custom roles found • Defaults active</p>
                      </div>
                    )}
                    {roles.map(role => (
                      <div key={role.id} className="p-8 rounded-[3rem] bg-white/[0.03] border border-white/10 hover:border-[var(--brand)]/30 group transition-all flex items-center justify-between">
                         <div className="space-y-4">
                            <div className="flex items-center gap-4">
                               <div className="w-10 h-10 rounded-2xl bg-[var(--brand)]/10 text-[var(--brand)] flex items-center justify-center border border-[var(--brand)]/20 font-black text-xs uppercase tracking-tighter shadow-lg shadow-[var(--brand)]/5">{role.name.substring(0,2)}</div>
                               <div>
                                  <h3 className="text-lg font-bold text-white uppercase tracking-tighter">{role.name}</h3>
                                  <p className="text-[10px] text-white/30 font-medium tracking-wide uppercase">{role.description || 'Custom operative signature'}</p>
                               </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                               {role.permissions.map((p: string) => (
                                 <span key={p} className="px-3 py-1 rounded-full bg-white/[0.05] border border-white/10 text-[8px] font-black uppercase tracking-widest text-white/40">{p}</span>
                               ))}
                            </div>
                         </div>
                         <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all scale-95 group-hover:scale-100">
                            <button 
                              onClick={() => { setEditingRole(role); setNewRoleName(role.name); setNewRoleDesc(role.description || ''); setSelectedPermissions(role.permissions); setShowRoleForm(true); }}
                              className="w-12 h-12 rounded-2xl bg-white/5 text-white/40 hover:bg-[var(--brand)] hover:text-white transition-all flex items-center justify-center border border-white/10"
                            >
                              <Settings2 size={18} />
                            </button>
                            <button 
                              onClick={() => handleDeleteRole(role.id)}
                              className="w-12 h-12 rounded-2xl bg-white/5 text-white/40 hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center border border-white/10"
                            >
                              <Trash2 size={18} />
                            </button>
                         </div>
                      </div>
                    ))}
                    {isRolesLoading && <div className="p-20 text-center"><Loader2 size={32} className="animate-spin text-[var(--brand)] mx-auto opacity-20" /></div>}
                  </div>
                )}
              </div>
            )}

            {/* Save Action Area */}
            <div className="pt-12 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-8 mt-auto">
               <div className="flex items-center gap-3 opacity-30 px-2">
                  <Loader2 size={12} className={isSaving ? 'animate-spin' : ''} />
                  <span className="text-[9px] font-black uppercase tracking-[0.3em]">System Integrity Level: Stable</span>
               </div>
               <button
                 onClick={handleSave}
                 disabled={isSaving}
                 className="group relative w-full md:w-auto h-20 px-16 bg-[var(--brand)] text-white text-[11px] font-black uppercase tracking-[0.3em] rounded-[2rem] hover:scale-105 active:scale-95 transition-all disabled:opacity-50 shadow-[0_30px_60px_rgba(13,159,127,0.4)] overflow-hidden"
               >
                 <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-500" />
                 <div className="relative flex items-center justify-center gap-4">
                   {isSaving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                   {isSaving ? 'Syncing...' : 'Synchronize Config'}
                 </div>
               </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
