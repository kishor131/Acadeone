import React from 'react';
import { Package, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const Userpanel: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-foreground">Lost & Found</h1>
        <p className="text-muted-foreground mt-2">Report, search, and recover your belongings</p>
      </div>

      {/* CTA Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <button
          onClick={() => navigate('/lost-and-found/report-lost')}
          className="group rounded-2xl border border-red-500/20 bg-red-500/5 p-6 hover:bg-red-500/10 transition text-left"
        >
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-bold text-lg text-foreground">Report Lost Item</h3>
              <p className="text-sm text-muted-foreground mt-1">Let others know what you're looking for</p>
            </div>
            <ArrowRight className="h-5 w-5 text-red-500 group-hover:translate-x-1 transition" />
          </div>
        </button>

        <button
          onClick={() => navigate('/lost-and-found/report-found')}
          className="group rounded-2xl border border-green-500/20 bg-green-500/5 p-6 hover:bg-green-500/10 transition text-left"
        >
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-bold text-lg text-foreground">Report Found Item</h3>
              <p className="text-sm text-muted-foreground mt-1">Help others recover their belongings</p>
            </div>
            <ArrowRight className="h-5 w-5 text-green-500 group-hover:translate-x-1 transition" />
          </div>
        </button>
      </div>

      {/* Recent Activity */}
      <div className="rounded-3xl border border-border bg-card/80 p-6">
        <h2 className="font-serif text-xl font-bold mb-4">Your Recent Reports</h2>
        <div className="text-center py-8">
          <Package className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-muted-foreground">No reports yet. Start by reporting a lost or found item.</p>
        </div>
      </div>
    </div>
  );
};

export default Userpanel;