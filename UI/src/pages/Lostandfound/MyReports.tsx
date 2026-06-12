import React, { useEffect, useMemo, useState } from "react";
import { FileText, Pencil, Trash2, Loader2 } from "lucide-react";
import { useAuth } from "../../context/useAuth";
import { getItems, deleteItem } from "../../services/api";

interface ReportItem {
  _id: string;
  title: string;
  category: string;
  date: string;
  type: "Lost" | "Found";
  status: "Pending" | "Approved" | "Rejected" | "Matched" | "Claimed" | "Resolved" | "Disputed";
}

const MyReports: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"all" | "lost" | "found">("all");
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState("");
  const [reports,   setReports]   = useState<ReportItem[]>([]);

  useEffect(() => {
    if (!user?._id) return;
    const fetchReports = async () => {
      try {
        setLoading(true);
        const res = await getItems(user._id);
        setReports(res.data.data || []);
      } catch (err) {
        setError("Failed to load reports.");
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchReports();
  }, [user?._id]);

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this report permanently?")) return;
    try {
      await deleteItem(id);
      setReports((prev) => prev.filter((r) => r._id !== id));
    } catch (err) {
      alert("Failed to delete report.");
      console.error(err);
    }
  };

  const filteredReports = useMemo(() => {
    if (activeTab === "all") return reports;
    return reports.filter((r) => r.type.toLowerCase() === activeTab);
  }, [reports, activeTab]);

  const getStatusStyles = (status: string) => {
    switch (status) {
      case "Matched":   return "bg-blue-500/15 text-blue-600 ring-1 ring-blue-500/30";
      case "Resolved":  return "bg-emerald-500/15 text-emerald-600 ring-1 ring-emerald-500/30";
      case "Pending":   return "bg-amber-500/15 text-amber-600 ring-1 ring-amber-500/30";
      case "Approved":  return "bg-emerald-500/15 text-emerald-600 ring-1 ring-emerald-500/30";
      case "Rejected":  return "bg-red-500/15 text-red-600 ring-1 ring-red-500/30";
      case "Disputed":  return "bg-red-500/15 text-red-600 ring-1 ring-red-500/30";
      default:          return "bg-slate-500/10 text-slate-600";
    }
  };

  const getTypeStyles = (type: string) =>
    type === "Lost"
      ? "bg-red-500/10 text-red-600 ring-1 ring-red-500/20"
      : "bg-cyan-500/10 text-cyan-600 ring-1 ring-cyan-500/20";

  return (
    <div className="space-y-6">
      {/* HERO */}
      <div className="overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-brand/10 via-card/60 to-accent-violet/10 p-6 md:p-8 backdrop-blur">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-accent-violet text-white shadow-lg">
              <FileText className="h-7 w-7" />
            </div>
            <div>
              <h1 className="font-serif text-3xl font-semibold text-slate-700">My Reports</h1>
              <p className="text-sm text-muted-foreground">Track all your lost and found reports</p>
            </div>
          </div>
          <div className="flex gap-3">
            {[
              { label: "Lost",     value: reports.filter(r => r.type === "Lost").length,           color: "bg-brand/10 text-brand" },
              { label: "Found",    value: reports.filter(r => r.type === "Found").length,          color: "bg-cyan-500/10 text-cyan-600" },
              { label: "Resolved", value: reports.filter(r => r.status === "Resolved").length,     color: "bg-emerald-500/10 text-emerald-600" },
            ].map(({ label, value, color }) => (
              <div key={label} className={`rounded-2xl px-5 py-3 text-center ${color}`}>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-lg font-bold">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* TABS */}
      <div className="inline-flex rounded-2xl border border-border bg-input/40 p-1">
        {(["all", "lost", "found"] as const).map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`rounded-xl px-4 py-2 text-xs font-medium capitalize transition-all ${
              activeTab === tab
                ? "bg-gradient-to-r from-brand to-accent-violet text-white shadow-md"
                : "text-muted-foreground hover:text-foreground"
            }`}>
            {tab}
          </button>
        ))}
      </div>

      {/* TABLE */}
      <div className="overflow-hidden rounded-3xl border border-border bg-card/60 shadow-xl backdrop-blur">
        <div className="border-b border-border/60 px-6 py-4">
          <h2 className="font-serif text-lg font-semibold text-slate-700">Report History</h2>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 gap-3 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading reports...
          </div>
        ) : error ? (
          <div className="py-10 text-center text-red-500">{error}</div>
        ) : filteredReports.length === 0 ? (
          <div className="py-16 text-center text-muted-foreground">No reports found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-brand/5">
              <tr>
                {["Item", "Category", "Date", "Type", "Status", "Actions"].map(h => (
                  <th key={h} className="p-4 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredReports.map((r) => (
                <tr key={r._id} className="border-t border-border/40 hover:bg-brand/5">
                  <td className="p-4 font-medium text-foreground">{r.title}</td>
                  <td className="p-4 text-muted-foreground">{r.category}</td>
                  <td className="p-4 text-muted-foreground">{new Date(r.date).toLocaleDateString()}</td>
                  <td className="p-4">
                    <span className={`px-3 py-1 rounded-full text-xs ${getTypeStyles(r.type)}`}>{r.type}</span>
                  </td>
                  <td className="p-4">
                    <span className={`px-3 py-1 rounded-full text-xs ${getStatusStyles(r.status)}`}>{r.status}</span>
                  </td>
                  <td className="flex gap-2 p-4">
                    <button className="rounded-xl bg-brand/10 px-3 py-2 text-xs text-brand hover:bg-brand/20 transition">
                      <Pencil className="h-3 w-3 inline mr-1" />Edit
                    </button>
                    <button onClick={() => handleDelete(r._id)}
                      className="rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-600 hover:bg-red-500/20 transition">
                      <Trash2 className="h-3 w-3 inline mr-1" />Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default MyReports;