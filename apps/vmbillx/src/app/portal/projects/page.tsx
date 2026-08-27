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
} from 'lucide-react';
import { useProjects } from '@/lib/task-hooks';
import { Button, Input, Card, Modal, Textarea, LoadingSpinner } from '@/components/ui/TaskUI';
import { cn } from '@/lib/utils';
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--task-text)]">Projects</h1>
          <p className="text-sm text-[var(--task-text-secondary)] mt-1">
            Manage your team projects and tasks
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="w-4 h-4" />
          New Project
        </Button>
      </div>

      <div className="flex gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--task-text-secondary)]" />
          <input
            type="text"
            placeholder="Search projects..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-10 pl-10 pr-4 rounded-lg border border-[var(--task-border)] bg-background text-[var(--task-text)] focus:outline-none focus:ring-2 focus:ring-[var(--task-primary)]"
          />
        </div>
      </div>

      {error && (
        <div className="p-4 bg-danger/10 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="text-center py-12 bg-background rounded-xl border border-[var(--task-border)]">
          <FolderKanban className="w-12 h-12 text-[var(--task-text-secondary)] mx-auto mb-4" />
          <h3 className="text-lg font-medium text-[var(--task-text)]">No projects yet</h3>
          <p className="text-[var(--task-text-secondary)] mt-1">
            Create your first project to get started
          </p>
          <Button onClick={() => setShowCreateModal(true)} className="mt-4">
            <Plus className="w-4 h-4" />
            Create Project
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProjects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              onClick={() => router.push(`/portal/projects/${project.id}`)}
            />
          ))}
        </div>
      )}

      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Project"
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Project Name"
            placeholder="Enter project name"
            value={newProjectName}
            onChange={(e) => setNewProjectName(e.target.value)}
            required
          />
          <Textarea
            label="Description (optional)"
            placeholder="Brief description of the project"
            value={newProjectDescription}
            onChange={(e) => setNewProjectDescription(e.target.value)}
            rows={3}
          />
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="ghost" onClick={() => setShowCreateModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateProject} loading={creating}>
              Create Project
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function ProjectCard({ project, onClick }: { project: Project; onClick: () => void }) {
  return (
    <Card onClick={onClick} className="group">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[var(--task-primary-light)] flex items-center justify-center">
            <FolderKanban className="w-5 h-5 text-[var(--task-primary)]" />
          </div>
          <div>
            <h3 className="font-semibold text-[var(--task-text)] group-hover:text-[var(--task-primary)] transition-colors">
              {project.name}
            </h3>
            {project.team && (
              <p className="text-sm text-[var(--task-text-secondary)]">{project.team.name}</p>
            )}
          </div>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
          }}
          className="p-1 rounded hover:bg-[var(--task-hover)]"
        >
          <MoreVertical className="w-4 h-4 text-[var(--task-text-secondary)]" />
        </button>
      </div>

      {project.description && (
        <p className="mt-3 text-sm text-[var(--task-text-secondary)] line-clamp-2">
          {project.description}
        </p>
      )}

      <div className="mt-4 flex items-center justify-between text-sm text-[var(--task-text-secondary)]">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            <Users className="w-4 h-4" />
            {project._count?.tasks || 0} tasks
          </span>
        </div>
        <ChevronRight className="w-4 h-4 text-[var(--task-text-secondary)] group-hover:text-[var(--task-primary)] transition-colors" />
      </div>
    </Card>
  );
}