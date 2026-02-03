'use client';
import React from 'react';
import { Card, CardHeader, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { User, Users, Mail, Phone, MapPin, Globe, Shield, Clock, Settings, Activity, FileText, CheckCircle, AlertTriangle } from 'lucide-react';

export default function SalesProfilePage() {
    const [profile, setProfile] = React.useState<any>(null);
    const [loading, setLoading] = React.useState(true);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    React.useEffect(() => {
        const fetchProfile = async () => {
            try {
                const token = localStorage.getItem('token');
                if (!token) return; // Redirect handle elsewhere

                // Decode token to get userId
                const base64Url = token.split('.')[1];
                const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                const jsonPayload = decodeURIComponent(atob(base64).split('').map((c) => {
                    return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
                }).join(''));
                const payload = JSON.parse(jsonPayload);
                const userId = payload.sub || payload.id; // 'sub' is standard, often 'id' used

                const res = await fetch(`${API_URL}/sales/${userId}/dashboard`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });

                if (res.ok) {
                    const data = await res.json();

                    // Transform API data to UI model
                    setProfile({
                        name: data.name,
                        email: data.email || data.user?.email || 'N/A',
                        mobile: data.phone || data.user?.phone || 'N/A',
                        employeeId: data.employeeId || 'N/A',
                        region: data.location || 'Assigned Region',
                        role: 'Sales Executive',
                        lastLogin: 'Session Active', // No lastLogin in API response yet
                        stats: {
                            onboarded: data.totalTenantsOnboarded || 0,
                            active: data.activeTenantsCount || 0,
                            trials: data.activations?.length || 0, // Using activations count as proxy for trials/interactions
                            upgrades: 0 // Placeholder until tracked
                        },
                        recentActivity: data.activations?.slice(0, 5).map((act: any) => ({
                            id: act.id,
                            action: 'Activated Access',
                            target: act.tenant?.name || 'Unknown Tenant',
                            time: new Date(act.activatedAt).toLocaleDateString()
                        })) || []
                    });
                }
            } catch (error) {
                console.error("Failed to fetch profile", error);
            } finally {
                setLoading(false);
            }
        };

        fetchProfile();
    }, []);

    if (loading) return <div className="p-8 text-center text-[var(--text-secondary)]">Loading profile...</div>;
    if (!profile) return <div className="p-8 text-center text-red-500">Failed to load profile. Please relogin.</div>;

    return (
        <div className="space-y-6">
            <h1 className="heading-2 text-[var(--text-primary)]">My Profile</h1>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* 1. Personal Info - Left Column */}
                <div className="lg:col-span-1 space-y-6">
                    <Card className="h-full">
                        <div className="flex flex-col items-center mb-6">
                            <div className="w-24 h-24 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center border-2 border-[var(--primary)]/20 mb-4">
                                <User size={40} />
                            </div>
                            <h2 className="heading-3 text-center">{profile.name}</h2>
                            <p className="body-small text-[var(--text-secondary)]">{profile.role}</p>
                            <span className="mt-2 text-xs px-2 py-1 rounded bg-[var(--primary)]/10 text-[var(--primary)] font-medium">
                                {profile.employeeId}
                            </span>
                        </div>

                        <div className="space-y-4">
                            <ProfileField icon={<Mail size={16} />} label="Email" value={profile.email} />
                            <ProfileField icon={<Phone size={16} />} label="Mobile" value={profile.mobile} />
                            <ProfileField icon={<MapPin size={16} />} label="Region" value={profile.region} />
                            <ProfileField icon={<Clock size={16} />} label="Last Login" value={profile.lastLogin} />
                        </div>

                        <CardFooter>
                            <div className="grid grid-cols-2 gap-3 w-full">
                                <Button variant="secondary" className="w-full">
                                    Edit Profile
                                </Button>
                                <Button variant="danger" className="w-full">
                                    Logout
                                </Button>
                            </div>
                        </CardFooter>
                    </Card>
                </div>

                {/* Right Column - Stats & Settings */}
                <div className="lg:col-span-2 space-y-6">

                    {/* 3. Activity Stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <StatCard
                            label="Tenants Onboarded"
                            value={profile.stats.onboarded}
                            icon={<Users size={20} className="text-blue-400" />}
                        />
                        <StatCard
                            label="Active Tenants"
                            value={profile.stats.active}
                            icon={<CheckCircle size={20} className="text-emerald-400" />}
                        />
                        <StatCard
                            label="Trials Activated"
                            value={profile.stats.trials}
                            icon={<Clock size={20} className="text-amber-400" />}
                        />
                        <StatCard
                            label="Upgrades"
                            value={profile.stats.upgrades}
                            icon={<Activity size={20} className="text-purple-400" />}
                        />
                    </div>

                    {/* 2. Settings */}
                    <Card>
                        <CardHeader
                            title="Account Settings"
                            action={<div className="text-[var(--text-tertiary)]"><Settings size={20} /></div>}
                        />
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <Input label="Full Name" defaultValue={profile.name} disabled />
                                <Input label="Email Address" defaultValue={profile.email} disabled rightIcon={<Shield size={16} />} />
                                <Input label="Mobile Number" defaultValue={profile.mobile} />
                                <div className="flex flex-col gap-2">
                                    <label className="body-small font-medium text-[var(--text-primary)]">Language Preference</label>
                                    <select className="w-full h-11 px-4 rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--input-focus)] outline-none">
                                        <option>English (Default)</option>
                                        <option>Tamil</option>
                                        <option>Hindi</option>
                                    </select>
                                </div>
                            </div>

                            <div className="pt-4 border-t border-[var(--border-primary)]">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h4 className="font-medium text-[var(--text-primary)]">Notifications</h4>
                                        <p className="text-xs text-[var(--text-secondary)]">Receive email alerts for new trials</p>
                                    </div>
                                    <div className="relative inline-block w-12 h-6 transition duration-200 ease-in-out rounded-full bg-[var(--primary)] cursor-pointer">
                                        <span className="dot absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform transform translate-x-6"></span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-3 justify-end">
                                <Button variant="secondary">Change Password</Button>
                                <Button>Save Changes</Button>
                            </div>
                        </div>
                    </Card>

                    {/* Recent Activity List */}
                    <Card>
                        <CardHeader title="Recent Interactions" />
                        <div className="space-y-4">
                            {profile.recentActivity.map((activity: any) => (
                                <div key={activity.id} className="flex items-center justify-between p-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-primary)]">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 rounded-full bg-[var(--bg-primary)] text-[var(--text-secondary)]">
                                            <FileText size={16} />
                                        </div>
                                        <div>
                                            <p className="font-medium text-sm text-[var(--text-primary)]">{activity.action}</p>
                                            <p className="text-xs text-[var(--text-secondary)]">{activity.target}</p>
                                        </div>
                                    </div>
                                    <span className="text-xs text-[var(--text-tertiary)]">{activity.time}</span>
                                </div>
                            ))}
                        </div>
                        <CardFooter>
                            <Button variant="ghost" className="w-full text-sm">View All Assigned Tenants</Button>
                        </CardFooter>
                    </Card>

                </div>
            </div>
        </div>
    );
}

// Helper Components
function ProfileField({ icon, label, value }: { icon: React.ReactNode, label: string, value: string }) {
    return (
        <div className="flex items-center gap-3 p-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-primary)]">
            <div className="text-[var(--text-tertiary)]">{icon}</div>
            <div>
                <p className="text-xs text-[var(--text-tertiary)]">{label}</p>
                <p className="font-medium text-sm text-[var(--text-primary)]">{value}</p>
            </div>
        </div>
    );
}

function StatCard({ label, value, icon }: { label: string, value: number, icon: React.ReactNode }) {
    return (
        <div className="p-4 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] flex flex-col items-center justify-center text-center hover:bg-[var(--card-hover)] transition-colors">
            <div className="mb-2 p-2 rounded-full bg-[var(--bg-secondary)]">
                {icon}
            </div>
            <h3 className="text-2xl font-bold text-[var(--text-primary)]">{value}</h3>
            <p className="text-xs text-[var(--text-secondary)]">{label}</p>
        </div>
    );
}
