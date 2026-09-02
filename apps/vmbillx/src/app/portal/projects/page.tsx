'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  FolderKanban,
  Plus,
  Search,
  MoreVertical,
  Users,
  ChevronRight,
  Clock,
  Layers,
  CheckCircle2
} from 'lucide-react';
import { useProjects } from '@/lib/task-hooks';
import { PortalModal } from '@/components/ui/PortalModal';
import { Button } from '@/components/ui/Button';
import type { Project } from '@/lib/task-types';

export default function ProjectsPage() {
  const router = useRouter();
  const { projects, isLoading, error, loadProjects, createProject } = useProjects();
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDescription, setNewProjectDescription] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    loadProjects({ page: 1, limit: 50 });
  }, [loadProjects]);

  const filteredProjects = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalTasks = projects.reduce((acc, p) => acc + (p._count?.tasks || 0), 0);

  const handleCreateProject = async () => {
    if (!newProjectName.trim()) return;
    setCreating(true);
    try {
      await createProject({
        name: newProjectName.trim(),
        description: newProjectDescription.trim() || undefined,
      });
      setShowCreateModal(false);
      setNewProjectName('');
      setNewProjectDescription('');
    } catch (err) {
      console.error(err);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 py-6 pb-16 space-y-6">
      {/* 1. Header */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-[20px] font-semibold leading-6 text-gray-900">Projects &amp; Deliverables</h1>
          <p className="mt-1 text-[13px] text-gray-500">
            Track client delivery projects, billing milestones, task boards, and team execution.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button 
            onClick={() => setShowCreateModal(true)}
            variant="fresh"
            size="sm"
            className="h-8 text-[12px] !bg-blue-600 hover:!bg-blue-700 text-white shadow-sm"
            leftIcon={<Plus size={13} />}
          >
            Create New Project
          </Button>
        </div>
      </header>

      {/* 2. KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
          <span className="text-[12px] font-medium text-gray-500">Active Projects</span>
          <span className="text-[20px] font-semibold text-gray-900 font-sans tabular-nums">
            {projects.length}
          </span>
          <span className="text-[11px] text-gray-400">Client engagements in progress</span>
        </div>
        <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
          <span className="text-[12px] font-medium text-gray-500">Total Work Tasks</span>
          <span className="text-[20px] font-semibold text-blue-700 font-sans tabular-nums">
            {totalTasks}
          </span>
          <span className="text-[11px] text-gray-400">Kanban deliverables and backlog</span>
        </div>
        <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
          <span className="text-[12px] font-medium text-gray-500">Execution Velocity</span>
          <span className="text-[20px] font-semibold text-emerald-600 font-sans tabular-nums">
            100%
          </span>
          <span className="text-[11px] text-gray-400">On-time milestone delivery</span>
        </div>
        <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
          <span className="text-[12px] font-medium text-gray-500">Team Workspaces</span>
          <span className="text-[20px] font-semibold text-gray-900 font-sans tabular-nums">
            {new Set(projects.map(p => p.team?.name).filter(Boolean)).size || 1}
          </span>
          <span className="text-[11px] text-gray-400">Assigned collaborative groups</span>
        </div>
      </div>

      {/* 3. Search & Filter Bar */}
      <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
          <input
            type="text"
            placeholder="Search projects by name or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 h-8 bg-gray-50/50 border border-gray-200 rounded-md text-[12px] text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-blue-500 outline-none transition-colors"
          />
        </div>
        <span className="text-[12px] text-gray-500 font-medium">
          {filteredProjects.length} {filteredProjects.length === 1 ? 'project' : 'projects'} found
        </span>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-[12px]">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="p-16 text-center text-[12px] text-gray-400">Loading projects workspace...</div>
      ) : filteredProjects.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-lg border border-gray-200 shadow-sm p-6 space-y-3">
          <FolderKanban className="w-10 h-10 text-gray-300 mx-auto" />
          <div>
            <h3 className="text-[14px] font-semibold text-gray-900">No Projects Found</h3>
            <p className="text-[12px] text-gray-500 mt-1">
              Create your first project workspace to track tasks, time logs, and billing milestones.
            </p>
          </div>
          <Button 
            onClick={() => setShowCreateModal(true)} 
            variant="fresh" 
            size="sm"
            className="h-8 text-[12px] !bg-blue-600 hover:!bg-blue-700 text-white shadow-sm mx-auto"
            leftIcon={<Plus size={13} />}
          >
            Create Project
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProjects.map((project) => (
            <div
              key={project.id}
              onClick={() => router.push(`/portal/projects/${project.id}`)}
              className="bg-white border border-gray-200 rounded-lg p-4 cursor-pointer hover:border-blue-500 hover:shadow-sm transition-all flex flex-col justify-between h-44 group"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                      <FolderKanban size={14} />
                    </div>
                    <span className="text-[11px] font-medium text-gray-500">{project.team?.name || 'General Team'}</span>
                  </div>
                  <ChevronRight size={14} className="text-gray-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all" />
                </div>
                <h3 className="font-semibold text-[14px] text-gray-900 group-hover:text-blue-700 transition-colors line-clamp-1">
                  {project.name}
                </h3>
                <p className="text-[12px] text-gray-500 mt-1 line-clamp-2 leading-relaxed">
                  {project.description || 'No project description provided.'}
                </p>
              </div>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
                <span className="flex items-center gap-1 font-medium text-gray-700">
                  <Layers size={13} className="text-blue-600" />
                  {project._count?.tasks || 0} active tasks
                </span>
                <span className="text-blue-600 font-medium group-hover:underline">
                  Open Board →
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Project Modal */}
      <PortalModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Project"
      >
        <div className="p-5 space-y-4 text-[12px]">
          <div>
            <label className="block text-[11px] font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Project Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Website Redesign / ERP Implementation"
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              className="w-full h-8 px-3 bg-white border border-gray-200 rounded-md text-[12px] text-gray-900 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Description (Optional)
            </label>
            <textarea
              placeholder="Brief summary of the project scope and deliverables..."
              value={newProjectDescription}
              onChange={(e) => setNewProjectDescription(e.target.value)}
              rows={3}
              className="w-full p-2.5 bg-white border border-gray-200 rounded-md text-[12px] text-gray-900 outline-none focus:border-blue-500 resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setShowCreateModal(false)} className="h-8 text-[12px]">
              Cancel
            </Button>
            <Button 
              onClick={handleCreateProject} 
              variant="fresh"
              size="sm"
              className="h-8 text-[12px] !bg-blue-600 hover:!bg-blue-700 text-white"
              disabled={creating || !newProjectName.trim()}
            >
              {creating ? 'Creating...' : 'Create Project'}
            </Button>
          </div>
        </div>
      </PortalModal>
    </div>
  );
}