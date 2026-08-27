'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutGrid,
  List,
  Calendar,
  Settings,
  ChevronRight,
  FolderKanban,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export default function ProjectLayout({ children }: { children: React.ReactNode }) {
  const params = useParams();
  const projectId = params.id;

  return (
    <div className="min-h-screen bg-[var(--task-bg-secondary)]">
      {/* Project Navigation */}
      <div className="bg-white border-b border-[var(--task-border)]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center gap-2 py-3 text-sm">
            <Link 
              href="/portal/projects" 
              className="text-[var(--task-text-secondary)] hover:text-[var(--task-text)] flex items-center gap-1"
            >
              <FolderKanban className="w-4 h-4" />
              Projects
            </Link>
            <ChevronRight className="w-4 h-4 text-[var(--task-text-secondary)]" />
            <span className="text-[var(--task-text)] font-medium">Project {projectId}</span>
            
            <div className="flex-1" />
            
            <nav className="flex items-center gap-1">
              <NavLink href={`/portal/projects/${projectId}`} icon={<LayoutGrid className="w-4 h-4" />} label="Board" />
              <NavLink href={`/portal/projects/${projectId}/list`} icon={<List className="w-4 h-4" />} label="List" />
              <NavLink href={`/portal/projects/${projectId}/calendar`} icon={<Calendar className="w-4 h-4" />} label="Calendar" />
            </nav>
          </div>
        </div>
      </div>
      
      {children}
    </div>
  );
}

function NavLink({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      href={href}
      className={cn(
        'flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
        'text-[var(--task-text-secondary)] hover:text-[var(--task-text)] hover:bg-[var(--task-hover)]'
      )}
    >
      {icon}
      {label}
    </Link>
  );
}