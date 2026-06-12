import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, XCircle, Trash2, ShieldCheck, Search, Clock, Inbox, Loader2 } from "lucide-react";
import { getClaims, updateClaimStatus, deleteClaim } from "../../services/api";

interface ClaimItem { title?: string; type?: string; }
interface Claim {
  _id: string;
  itemId?: ClaimItem;
  claimerName: string;
  claimerRole: string;
  message: string;
  status: string;
}

function AdminClaims() {
  const [claims,  setClaims]  = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [search,  setSearch]  = useState("");
  const [tab,     setTab]     = useState<"all" | "Pending" | "Approved" | "Rejected">("all");

  useEffect(() => {
    const fetchClaims = async () => {
      try {
        setLoading(true);
        const res = await getClaims();
        setClaims(res.data.data || []);
      } catch (err) {
        console.error("Error fetching claims:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchClaims();
  }, []);

  const handleApprove = async (id: string) => {
    try {
      await updateClaimStatus(id, "Approved");
      setClaims(prev => prev.map(c => c._id === id ? { ...c, status: "Approved" } : c));
    } catch (err) { console.error(err); }
  };

  const handleReject = async (id: string) => {
    try {
      await updateClaimStatus(id, "Rejected");
      setClaims(prev => prev.map(c => c._id === id ? { ...c, status: "Rejected" } : c));
    } catch (err) { console.error(err); }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this claim permanently?")) return;
    try {
      await deleteClaim(id);
      setClaims(prev => prev.filter(c => c._id !== id));
    } catch (err) { console.error(err); }
  };

  const filteredClaims = claims
    .filter(c => tab === "all" || c.status === tab)
    .filter(c => c.claimerName.toLowerCase().includes(search.toLowerCase()));

  const counts = {
    total:    claims.length,
    pending:  claims.filter(c => c.status === "Pending").length,
    approved: claims.filter(c => c.status === "Approved").length,
    rejected: claims.filter(c => c.status === "Rejected").length,
  };

  const getStatusStyles = (status: string) => {
    switch (status) {
      case "Approved": return "bg-emerald-500/15 text-emerald-600 ring-1 ring-emerald-500/30";
      case "Rejected": return "bg-destructive/15 text-destructive ring-1 ring-destructive/30";
      default:         return "bg-amber-500/15 text-amber-600 ring-1 ring-amber-500/30";
    }
  };

  return (
    <div className="space-y-6">
      {/* HERO */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className="overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-brand/10 via-card/60 to-accent-violet/10 p-6 backdrop-blur md:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-accent-violet text-white shadow-lg shadow-brand/30">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <div>
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand/10 px-3 py-1 text-xs font-medium text-brand">
                <ShieldCheck className="h-3.5 w-3.5" /> Admin Controls
              </div>
              <h1 className="font-serif text-3xl font-semibold tracking-tight text-slate-700 md:text-4xl">Manage Claims</h1>
              <p className="mt-1 text-sm text-muted-foreground">Review, approve, reject, and manage item claim requests.</p>
            </div>
          </div>
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input type="text" placeholder="Search claimer..." value={search} onChange={e => setSearch(e.target.value)}
              className="w-full rounded-2xl border border-border bg-input/50 py-3 pl-10 pr-4 text-sm outline-none transition-all focus:border-brand focus:ring-4 focus:ring-brand/20" />
          </div>
        </div>
      </motion.div>

      {/* STATS */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Total"    value={counts.total}    icon={<Inbox       className="h-5 w-5" />} />
        <StatCard label="Pending"  value={counts.pending}  icon={<Clock       className="h-5 w-5" />} />
        <StatCard label="Approved" value={counts.approved} icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Rejected" value={counts.rejected} icon={<XCircle     className="h-5 w-5" />} />
      </div>

      {/* TABLE */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
        className="overflow-hidden rounded-3xl border border-border/60 bg-card/60 shadow-2xl shadow-brand/5 backdrop-blur-xl">
        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-3 border-b border-border/60 px-6 py-4">
          <div className="inline-flex rounded-xl border border-border bg-input/40 p-1">
            {(["all", "Pending", "Approved", "Rejected"] as const).map(t => (
              <button key={t} onClick={() => setTab(t)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-all ${
                  tab === t
                    ? "bg-gradient-to-r from-brand to-accent-violet text-white shadow-md shadow-brand/30"
                    : "text-muted-foreground hover:text-foreground"
                }`}>
                {t}
              </button>
            ))}
          </div>
          <span className="ml-auto text-xs text-muted-foreground">
            Showing <strong className="text-foreground">{filteredClaims.length}</strong> claim{filteredClaims.length === 1 ? "" : "s"}
          </span>
        </div>

        {loading ? (
          <div className="flex h-64 items-center justify-center gap-3 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-brand" /> Loading claims...
          </div>
        ) : filteredClaims.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center gap-3">
            <ShieldCheck className="h-12 w-12 text-muted-foreground/40" />
            <div className="text-center">
              <h3 className="font-serif text-lg font-semibold text-foreground">No Claims Found</h3>
              <p className="text-sm text-muted-foreground">No matching claims available right now.</p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b border-border/60 bg-gradient-to-r from-brand/5 to-accent-violet/5">
                <tr>
                  {["Claim ID", "Item", "Claimer", "Role", "Message", "Status", "Actions"].map(h => (
                    <th key={h} className={`px-6 py-4 text-xs font-medium uppercase tracking-wider text-muted-foreground ${h === "Actions" ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredClaims.map((claim, index) => (
                  <motion.tr key={claim._id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.03 }}
                    className="border-b border-border/40 transition-colors hover:bg-brand/5">
                    <td className="px-6 py-5 font-mono text-xs font-semibold text-brand">#{claim._id.slice(-6).toUpperCase()}</td>
                    <td className="px-6 py-5">
                      <div className="font-medium text-foreground">{claim.itemId?.title || "Unknown Item"}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">{claim.itemId?.type}</div>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-accent-violet text-[11px] font-semibold text-white">
                          {claim.claimerName.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase()}
                        </div>
                        <span className="font-medium text-foreground">{claim.claimerName}</span>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <span className="rounded-full border border-border bg-input/40 px-2.5 py-1 text-xs capitalize text-muted-foreground">{claim.claimerRole}</span>
                    </td>
                    <td className="max-w-xs px-6 py-5 text-sm text-muted-foreground">
                      <p className="line-clamp-2">{claim.message}</p>
                    </td>
                    <td className="px-6 py-5">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${getStatusStyles(claim.status)}`}>{claim.status}</span>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center justify-end gap-2">
                        {claim.status === "Pending" && (
                          <>
                            <button onClick={() => handleApprove(claim._id)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-3 py-2 text-xs font-medium text-white shadow-md shadow-brand/30 transition hover:opacity-95">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                            </button>
                            <button onClick={() => handleReject(claim._id)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-medium text-destructive transition hover:border-destructive/40 hover:bg-destructive/10">
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </button>
                          </>
                        )}
                        <button onClick={() => handleDelete(claim._id)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-input/40 text-muted-foreground transition hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                          aria-label="Delete claim">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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

export default AdminClaims;