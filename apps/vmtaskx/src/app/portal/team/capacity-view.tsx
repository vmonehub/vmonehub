'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { Users, TrendingUp, Activity } from 'lucide-react';

type MemberCapacity = {
  id: string;
  name: string;
  email: string;
  tasksCount: number;
  capacity: number; // Percentage
};

const MOCK_CAPACITY: MemberCapacity[] = [
  { id: '1', name: 'Bala Murugan', email: 'bala@vmtaskx.com', tasksCount: 12, capacity: 85 },
  { id: '2', name: 'Sarah Chen', email: 'sarah@vmtaskx.com', tasksCount: 8, capacity: 60 },
  { id: '3', name: 'Mike Ross', email: 'mike@vmtaskx.com', tasksCount: 15, capacity: 95 },
  { id: '4', name: 'Alex Hunt', email: 'alex@vmtaskx.com', tasksCount: 4, capacity: 30 }
];

export function CapacityView() {
  return (
    <div className="relative">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-400/10 border border-cyan-400/20 flex items-center justify-center text-cyan-400">
            <Activity size={20} />
          </div>
          <div>
            <h3 className="text-sm font-black uppercase tracking-widest text-white/90">Utilization</h3>
            <p className="text-[10px] font-bold text-white/20 uppercase tracking-[0.1em]">Workload Distribution</p>
          </div>
        </div>
        <div className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[9px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5 shadow-[0_0_15px_rgba(52,211,153,0.1)]">
          <TrendingUp size={10} />
          Healthy
        </div>
      </div>

      <div className="space-y-8">
        {MOCK_CAPACITY.map((member, idx) => (
          <div key={member.id} className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-3">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-black text-white shadow-lg ${idx % 2 === 0 ? 'bg-gradient-to-br from-cyan-500 to-blue-600' : 'bg-gradient-to-br from-violet-500 to-indigo-600'}`}>
                   {member.name.charAt(0)}
                </div>
                <span className="text-xs font-bold text-white/70">{member.name}</span>
              </div>
              <span className="text-[10px] font-black text-white/20 tracking-tighter">
                {member.tasksCount} TASKS • {member.capacity}%
              </span>
            </div>
            
            <div className="h-1.5 w-full bg-white/[0.03] rounded-full overflow-hidden border border-white/5 p-[1px]">
              <div 
                className={cn(
                  "h-full transition-all duration-1000 rounded-full shadow-[0_0_10px_rgba(34,211,238,0.2)]",
                  member.capacity > 90 ? "bg-gradient-to-r from-red-500 to-rose-600" : 
                  member.capacity > 70 ? "bg-gradient-to-r from-orange-400 to-amber-500" : 
                  "bg-gradient-to-r from-cyan-400 to-blue-500"
                )}
                style={{ width: `${member.capacity}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-10 pt-8 border-t border-white/5">
        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 text-center group hover:bg-white/[0.04] transition-all">
            <p className="text-[9px] uppercase font-black text-white/20 tracking-[0.2em] mb-1">Cumulative</p>
            <p className="text-2xl font-black text-white tracking-tight group-hover:text-cyan-400 transition-colors">39</p>
          </div>
          <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 text-center group hover:bg-white/[0.04] transition-all">
            <p className="text-[9px] uppercase font-black text-white/20 tracking-[0.2em] mb-1">Efficiency</p>
            <p className="text-2xl font-black text-white tracking-tight group-hover:text-violet-400 transition-colors">67%</p>
          </div>
        </div>
      </div>
    </div>
  );
}
