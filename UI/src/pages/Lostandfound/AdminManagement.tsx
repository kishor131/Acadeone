import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Search, Check, X, Trash2, Package, Download, PackageSearch, Inbox, Clock, CheckCircle2, Loader2 } from "lucide-react";
import { getItems, updateItemStatus, deleteItem } from "../../services/api";

interface Item {
  _id: string; title: string; reporterName: string;
  category: string; date: string; type: string; status: string;
}

function AdminManagement() {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [allItems,   setAllItems]   = useState<Item[]>([]);
  const [loading,    setLoading]    = useState(true);

  useEffect(() => {
    const fetchItems = async () => {
      try {
        setLoading(true);
        const res = await getItems();
        setAllItems(res.data.data || []);
      } catch (err) { console.error(err); }
      finally { setLoading(false); }
    };
    fetchItems();
  }, []);

const handleApprove = async (id: string) => {
  try {
    // Call the new approve endpoint that triggers matching
    const res = await fetch(`http://localhost:5000/api/items/${id}/approve`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) throw new Error('Failed to approve');

    const data = await res.json();
    console.log(`✅ Item approved. Matches found: ${data.matchesFound}`);

    // Update local state
    setAllItems(prev => prev.map(i => i._id === id ? { ...i, status: "Approved" } : i));
    alert(`Item approved successfully! (${data.matchesFound} matches found)`);
  } catch (err) { 
    console.error(err);
    alert('Failed to approve item');
  }
};

  const handleReject = async (id: string) => {
    try {
      await updateItemStatus(id, "Rejected");
      setAllItems(prev => prev.map(i => i._id === id ? { ...i, status: "Rejected" } : i));
    } catch (err) { console.error(err); }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this item permanently?")) return;
    try {
      await deleteItem(id);
      setAllItems(prev => prev.filter(i => i._id !== id));
    } catch (err) { console.error(err); }
  };

  const filteredItems = useMemo(() => allItems.filter(item => {
    const matchesSearch =
      item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.reporterName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === "all" || item.type.toLowerCase() === filterType;
    return matchesSearch && matchesType;
  }), [allItems, searchTerm, filterType]);

  const counts = {
    total:    allItems.length,
    pending:  allItems.filter(i => i.status === "Pending").length,
    approved: allItems.filter(i => i.status === "Approved").length,
    lost:     allItems.filter(i => i.type === "Lost").length,
  };

  const statusStyles = (status: string) => {
    switch (status.toLowerCase()) {
      case "approved": return "bg-emerald-500/15 text-emerald-600 ring-1 ring-emerald-500/30";
      case "rejected": return "bg-destructive/15 text-destructive ring-1 ring-destructive/30";
      case "pending":  return "bg-amber-500/15 text-amber-600 ring-1 ring-amber-500/30";
      default:         return "bg-brand/15 text-brand ring-1 ring-brand/30";
    }
  };

  const typeStyles = (type: string) =>
    type === "Lost"
      ? "bg-destructive/10 text-destructive ring-1 ring-destructive/20"
      : "bg-sky-500/10 text-sky-600 ring-1 ring-sky-500/20";

  return (
    <div className="space-y-6">
      {/* HERO */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className="overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-brand/10 via-card/60 to-accent-violet/10 p-6 backdrop-blur md:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-accent-violet text-white shadow-lg shadow-brand/30">
              <PackageSearch className="h-7 w-7" />
            </div>
            <div>
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand/10 px-3 py-1 text-xs font-medium text-brand">
                <Package className="h-3.5 w-3.5" /> Admin Control Panel
              </div>
              <h1 className="font-serif text-3xl font-semibold tracking-tight text-slate-700 md:text-4xl">Manage Items</h1>
              <p className="mt-1 text-sm text-muted-foreground">Moderate and manage all lost &amp; found reports across the campus.</p>
            </div>
          </div>
          <button className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand to-accent-violet px-5 py-3 text-sm font-medium text-white shadow-lg shadow-brand/30 transition hover:opacity-95">
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>
      </motion.div>

      {/* STATS */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Total"    value={counts.total}    icon={<Inbox        className="h-5 w-5" />} />
        <StatCard label="Pending"  value={counts.pending}  icon={<Clock        className="h-5 w-5" />} />
        <StatCard label="Approved" value={counts.approved} icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Lost"     value={counts.lost}     icon={<PackageSearch className="h-5 w-5" />} />
      </div>

      {/* FILTERS */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}
        className="rounded-3xl border border-border/60 bg-card/60 p-5 shadow-xl backdrop-blur-xl">
        <div className="flex flex-col gap-4 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input type="text" placeholder="Search by item title or reporter..." value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full rounded-2xl border border-border bg-input/40 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/20" />
          </div>
          <div className="inline-flex rounded-2xl border border-border bg-input/40 p-1">
            {(["all", "lost", "found"] as const).map(t => (
              <button key={t} onClick={() => setFilterType(t)}
                className={`rounded-xl px-4 py-2 text-xs font-medium capitalize transition-all ${
                  filterType === t
                    ? "bg-gradient-to-r from-brand to-accent-violet text-white shadow-md shadow-brand/30"
                    : "text-muted-foreground hover:text-foreground"
                }`}>
                {t === "all" ? "All Types" : t}
              </button>
            ))}
          </div>
        </div>
      </motion.div>

      {/* TABLE */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
        className="overflow-hidden rounded-3xl border border-border/60 bg-card/60 shadow-2xl shadow-brand/5 backdrop-blur-xl">
        <div className="flex items-center justify-between border-b border-border/60 px-6 py-4">
          <h2 className="font-serif text-lg font-semibold text-slate-700">All Reports</h2>
          <span className="text-xs text-muted-foreground">
            Showing <strong className="text-foreground">{filteredItems.length}</strong> item{filteredItems.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="border-b border-border/50 bg-gradient-to-r from-brand/5 to-accent-violet/5">
              <tr>
                {["Item", "Reporter", "Category", "Date", "Type", "Status", "Actions"].map(h => (
                  <th key={h} className={`px-6 py-4 text-xs font-medium uppercase tracking-wider text-muted-foreground ${h === "Actions" ? "text-right" : "text-left"}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="px-6 py-16 text-center">
                  <div className="flex items-center justify-center gap-3 text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin text-brand" /> Loading items...
                  </div>
                </td></tr>
              ) : filteredItems.length === 0 ? (
                <tr><td colSpan={7} className="px-6 py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <PackageSearch className="h-12 w-12 text-muted-foreground/40" />
                    <div>
                      <h3 className="font-serif text-lg font-semibold text-foreground">No Items Found</h3>
                      <p className="text-sm text-muted-foreground">Try adjusting your search or filters.</p>
                    </div>
                  </div>
                </td></tr>
              ) : filteredItems.map((item, index) => (
                <motion.tr key={item._id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }}
                  className="border-b border-border/40 transition-colors hover:bg-brand/5">
                  <td className="px-6 py-5">
                    <div className="font-medium text-foreground">{item.title}</div>
                    <div className="mt-1 font-mono text-xs text-brand">#{item._id.slice(-6).toUpperCase()}</div>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-accent-violet text-[11px] font-semibold text-white">
                        {item.reporterName.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase()}
                      </div>
                      <span className="font-medium text-foreground">{item.reporterName}</span>
                    </div>
                  </td>
                  <td className="px-6 py-5"><span className="rounded-full border border-border bg-input/40 px-2.5 py-1 text-xs capitalize text-muted-foreground">{item.category}</span></td>
                  <td className="px-6 py-5 text-sm text-muted-foreground">{new Date(item.date).toLocaleDateString()}</td>
                  <td className="px-6 py-5"><span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${typeStyles(item.type)}`}>{item.type}</span></td>
                  <td className="px-6 py-5"><span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusStyles(item.status)}`}>{item.status}</span></td>
                  <td className="px-6 py-5">
                    <div className="flex items-center justify-end gap-2">
                      {item.status === "Pending" && (
                        <>
                          <button onClick={() => handleApprove(item._id)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-3 py-2 text-xs font-medium text-white shadow-md shadow-brand/30 transition hover:opacity-95">
                            <Check className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button onClick={() => handleReject(item._id)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-medium text-destructive transition hover:border-destructive/40 hover:bg-destructive/10">
                            <X className="h-3.5 w-3.5" /> Reject
                          </button>
                        </>
                      )}
                      <button onClick={() => handleDelete(item._id)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-input/40 text-muted-foreground transition hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                        aria-label="Delete item">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}

const StatCard = ({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) => (
  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
    className="flex items-center gap-4 rounded-2xl border border-border bg-card/70 p-4 shadow-sm backdrop-blur transition hover:border-brand/40">
    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand/15 to-accent-violet/15 text-brand">{icon}</div>
    <div>
      <div className="font-serif text-2xl font-semibold text-slate-700">{value}</div>
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  </motion.div>
);

export default AdminManagement;