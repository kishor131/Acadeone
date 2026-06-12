import React from 'react';
import { BarChart3, Package, Users, CheckCircle2 } from 'lucide-react';

const Adminpanel: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-foreground">Lost & Found Admin Dashboard</h1>
        <p className="text-muted-foreground mt-2">Manage items, users, and claims</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={<Package className="h-6 w-6" />} label="Total Items" value="245" color="brand" />
        <StatCard icon={<Users className="h-6 w-6" />} label="Active Users" value="89" color="cyan" />
        <StatCard icon={<CheckCircle2 className="h-6 w-6" />} label="Resolved" value="156" color="green" />
        <StatCard icon={<BarChart3 className="h-6 w-6" />} label="Pending Claims" value="12" color="violet" />
      </div>

      {/* Quick Actions */}
      <div className="rounded-3xl border border-border bg-card/80 p-6">
        <h2 className="font-serif text-xl font-bold mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button className="rounded-xl bg-brand/10 px-4 py-3 text-sm font-medium text-brand hover:bg-brand/20 transition">
            Review Pending Items
          </button>
          <button className="rounded-xl bg-cyan-500/10 px-4 py-3 text-sm font-medium text-cyan-600 hover:bg-cyan-500/20 transition">
            Manage User Access
          </button>
          <button className="rounded-xl bg-green-500/10 px-4 py-3 text-sm font-medium text-green-600 hover:bg-green-500/20 transition">
            View All Claims
          </button>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color: string }) => (
  <div className="rounded-2xl border border-border bg-card/80 p-5">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-xs text-muted-foreground font-medium uppercase">{label}</p>
        <p className="text-2xl font-bold text-foreground mt-1">{value}</p>
      </div>
      <div className={`text-${color}`}>{icon}</div>
    </div>
  </div>
);

export default Adminpanel;