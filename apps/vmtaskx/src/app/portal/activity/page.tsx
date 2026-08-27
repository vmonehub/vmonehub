'use client';

import { useState, useEffect } from 'react';
import { 
  Activity, 
  CheckCircle2, 
  MessageSquare, 
  PlusCircle, 
  UserPlus, 
  ArrowRight,
  Clock,
  Filter
} from 'lucide-react';
import { Card, Badge, Avatar, LoadingSpinner, Button } from '@/components/ui';
import { cn, formatRelativeTime } from '@/lib/utils';
import { useAuth } from '@/lib/hooks';

type ActivityItem = {
  id: string;
  user: {
    name: string;
    avatar?: string | null;
  };
  action: 'created' | 'updated' | 'commented' | 'assigned' | 'completed';
  targetType: 'task' | 'project' | 'team';
  targetName: string;
  time: string;
  details?: string;
};

const MOCK_ACTIVITIES: ActivityItem[] = [
  {
    id: '1',
    user: { name: 'Bala Murugan' },
    action: 'completed',
    targetType: 'task',
    targetName: 'Design System Implementation',
    time: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    details: 'Finalized the glassmorphism utility classes.'
  },
  {
    id: '2',
    user: { name: 'Sarah Chen' },
    action: 'commented',
    targetType: 'task',
    targetName: 'API Integration',
    time: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    details: 'Looking good! I will start the frontend connecting tomorrow.'
  },
  {
    id: '3',
    user: { name: 'Bala Murugan' },
    action: 'created',
    targetType: 'project',
    targetName: 'VmTaskX UI Overhaul',
    time: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString()
  },
  {
    id: '4',
    user: { name: 'Mike Ross' },
    action: 'assigned',
    targetType: 'task',
    targetName: 'Database Schema Design',
    time: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString()
  }
];

export default function ActivityPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [activities, setActivities] = useState<ActivityItem[]>([]);

  useEffect(() => {
    // Simulate loading data
    const timer = setTimeout(() => {
      setActivities(MOCK_ACTIVITIES);
      setIsLoading(false);
    }, 800);
    return () => clearTimeout(timer);
  }, []);

  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const getActionIcon = (action: ActivityItem['action']) => {
    switch (action) {
      case 'created': return <PlusCircle className="w-4 h-4 text-blue-500" />;
      case 'completed': return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      case 'commented': return <MessageSquare className="w-4 h-4 text-purple-500" />;
      case 'assigned': return <UserPlus className="w-4 h-4 text-orange-500" />;
      default: return <Activity className="w-4 h-4 text-gray-500" />;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--task-text)]">Activity Timeline</h1>
          <p className="text-[var(--task-text-secondary)] mt-1">
            Keep track of everything happening across your workspace.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <Filter className="w-4 h-4" />
            Filter
          </Button>
          <Button size="sm">
            Export Logs
          </Button>
        </div>
      </div>

      <div className="relative">
        <div className="absolute left-6 top-0 bottom-0 w-px bg-[var(--task-border)]" />
        
        <div className="space-y-8">
          {activities.map((item) => (
            <div key={item.id} className="relative pl-14">
              <div className="absolute left-3.5 top-0 w-5 h-5 rounded-full bg-white border-2 border-[var(--task-primary)] z-10 flex items-center justify-center shadow-sm">
                <div className="w-1.5 h-1.5 rounded-full bg-[var(--task-primary)]" />
              </div>
              
              <Card className="premium-card p-5 hover:shadow-md transition-all">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex gap-4">
                    <Avatar name={item.user.name} size="md" />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-[var(--task-text)]">{item.user.name}</span>
                        <span className="text-[var(--task-text-secondary)] text-sm">{item.action}</span>
                        <Badge variant="info" className="text-[10px] uppercase font-bold tracking-wider">
                          {item.targetType}
                        </Badge>
                        <span className="font-medium text-[var(--task-text)]">{item.targetName}</span>
                      </div>
                      
                      {item.details && (
                        <p className="mt-2 p-3 rounded-lg bg-[var(--task-bg-secondary)] border border-[var(--task-border)] text-sm italic text-[var(--task-text-secondary)]">
                          "{item.details}"
                        </p>
                      )}
                      
                      <div className="flex items-center gap-1.5 mt-3 text-xs text-[var(--task-text-secondary)]">
                        <Clock className="w-3 h-3" />
                        {formatRelativeTime(item.time)}
                      </div>
                    </div>
                  </div>
                  
                  <div className="hidden sm:block p-2 rounded-full bg-[var(--task-bg-secondary)]">
                    {getActionIcon(item.action)}
                  </div>
                </div>
              </Card>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-center pt-4">
        <Button variant="ghost" className="text-[var(--task-primary)]">
          View Older Activity
          <ArrowRight className="w-4 h-4 ml-2" />
        </Button>
      </div>
    </div>
  );
}
