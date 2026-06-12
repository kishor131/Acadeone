import React, { useEffect, useMemo, useState } from "react";
import { Package, ArrowRight, Loader2, Eye } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { getItems } from "../../services/api";
import { toast } from "sonner";

interface ReportItem {
  _id: string;
  title: string;
  category: string;
  type: "Lost" | "Found";
  status: string;
  matches: { itemId: string; score: number }[];
}

const Userpanel: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?._id) return;
    const fetchReports = async () => {
      try {
        setLoading(true);
        const res = await getItems(user._id);
        setReports(res.data.data || []);
      } catch (err) {
        console.error(err);
        toast.error("Failed to load reports");
      } finally {
        setLoading(false);
      }
    };
    fetchReports();
  }, [user?._id]);

  const reportsWithMatches = useMemo(() => {
    return reports.filter(r => r.matches && r.matches.length > 0);
  }, [reports]);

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

      {/* Recent Activity with Matches */}
      <div className="rounded-3xl border border-border bg-card/80 p-6">
        <h2 className="font-serif text-xl font-bold mb-4">Your Recent Reports</h2>
        
        {loading ? (
          <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading reports...
          </div>
        ) : reports.length === 0 ? (
          <div className="text-center py-8">
            <Package className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground">No reports yet. Start by reporting a lost or found item.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {reports.map((report) => (
              <div
                key={report._id}
                className="flex items-center justify-between p-4 rounded-xl border border-border/60 bg-white/40 hover:bg-white/60 transition"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${report.type === 'Lost' ? 'bg-red-500' : 'bg-green-500'}`}></div>
                    <div>
                      <h3 className="font-semibold text-sm">{report.title}</h3>
                      <div className="flex gap-2 text-xs text-muted-foreground mt-1">
                        <span className={`px-2 py-0.5 rounded ${report.type === 'Lost' ? 'bg-red-500/10 text-red-600' : 'bg-green-500/10 text-green-600'}`}>
                          {report.type}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-600">
                          {report.matches?.length || 0} matches
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                
                {report.matches && report.matches.length > 0 && (
                  <button
                    onClick={() => navigate(`/lost-and-found/matches/${report._id}`)}
                    className="ml-4 flex items-center gap-2 px-4 py-2 rounded-lg bg-brand/10 hover:bg-brand/20 text-brand transition text-sm font-medium"
                  >
                    <Eye className="h-4 w-4" />
                    View Matches
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Userpanel;