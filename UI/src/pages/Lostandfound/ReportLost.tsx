import { toast } from 'sonner';
import { AxiosError } from 'axios';
import React, { ChangeEvent, FormEvent, useState } from "react";
import {
  ArrowLeft, Calendar, ChevronDown, FileText,
  Image, MapPin, Trash2, Upload, Zap, 
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { reportItem } from "../../services/api";

interface FormDataState {
  title: string; category: string; description: string;
  date: string; location: string;
}

const inputBase =
  "w-full rounded-xl border border-border bg-input/50 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all duration-200 focus:border-brand focus:ring-4 focus:ring-brand/20 hover:border-brand/40";

const ReportLost: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [formData, setFormData] = useState<FormDataState>({
    title: "", category: "", description: "", date: "", location: "",
  });
  const [imageFile,    setImageFile]    = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
 

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => { setImageFile(null); setImagePreview(null); };

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!user?._id) {
      toast.error("User not authenticated. Please log in again.");
      return;
    }
    if (!formData.title || !formData.category || !formData.date || !formData.location) {
      toast.error("Please fill in all required fields");
      return;
    }
    if (!imageFile) {
      toast.error("Please upload an image of the lost item");
      return;
    }

    try {
      setIsSubmitting(true);
      const data = new FormData();
      data.append("title", formData.title);
      data.append("category", formData.category);
      data.append("description", formData.description);
      data.append("date", formData.date);
      data.append("location", formData.location);
      data.append("reporterId", user._id);
      data.append("reporterName", user.name);
      data.append("reporterRole", user.role);
      data.append("type", "Lost");
      data.append("reporterEmail", user.email || "");
data.append("reporterStudentId", user.studentId || "");
data.append("reporterTeacherId", user.teacherId || "");
data.append("reporterDepartment", user.department || "");
data.append("reporterCourse", user.course || "");
data.append("reporterSemester", user.semester?.toString() || "");
data.append("reporterDesignation", user.designation || "");
      data.append("image", imageFile);

      await reportItem(data);
      toast.success("Item reported successfully! ✨");
      
      setFormData({ title: "", category: "", description: "", date: "", location: "" });
      setImageFile(null);
      setImagePreview(null);

      setTimeout(() => navigate("/lost-and-found/my-reports"), 2000);
    }catch (err: unknown) {
    const error = err as AxiosError<{ message: string }>;
    const errorMsg = error?.response?.data?.message || "Failed to report item";
    toast.error(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };
  return (
    <div className="min-h-screen px-4 py-8 md:px-6 md:py-10">
      <div className="mx-auto max-w-7xl">
        {/* HERO */}
        <div className="mb-8 overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-brand/10 via-card/70 to-accent-violet/10 p-6 shadow-sm backdrop-blur md:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate(-1)}
                className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-accent-violet text-white shadow-lg shadow-brand/30 transition-all hover:scale-105"
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
              <div>
                <h1 className="font-serif text-3xl font-bold tracking-tight text-slate-800 md:text-4xl">
                  Report Lost Item
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Help us track and recover your missing belongings.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              <StatPill icon={<FileText className="h-4 w-4 text-brand" />} label="Status" value="New Report" />
              <StatPill icon={<Image className="h-4 w-4 text-accent-violet" />} label="Image" value={imageFile ? "Uploaded" : "Required"} />
            </div>
          </div>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
            <div className="space-y-6">
              {/* ITEM INFO */}
              <section className="overflow-hidden rounded-3xl border border-border bg-card/80 shadow-sm backdrop-blur">
                <SectionHeader icon={<FileText className="h-5 w-5" />} title="Item Information" subtitle="Enter the details of your lost item" />
                <div className="grid grid-cols-1 gap-5 p-6 md:grid-cols-2 md:p-8">
                  <FormField label="Item Title" icon={<FileText className="h-3.5 w-3.5" />}>
                    <input type="text" name="title" value={formData.title} onChange={handleChange}
                      placeholder="e.g. Blue Backpack, iPhone 13" className={inputBase} required />
                  </FormField>
                  <FormField label="Category" icon={<ChevronDown className="h-3.5 w-3.5" />}>
                    <select name="category" value={formData.category} onChange={handleChange} className={inputBase} required>
                      <option value="">Select a category</option>
                      {["Electronics","Accessories","Documents","Clothing","Bags","Other"].map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </FormField>
                  <FormField label="Description" icon={<FileText className="h-3.5 w-3.5" />} className="md:col-span-2">
                    <textarea name="description" value={formData.description} onChange={handleChange}
                      placeholder="Provide additional details..." rows={4}
                      className={`${inputBase} min-h-[120px] resize-none`} />
                  </FormField>
                  <FormField label="Date Lost" icon={<Calendar className="h-3.5 w-3.5" />}>
                    <input type="date" name="date" value={formData.date} onChange={handleChange} className={inputBase} required />
                  </FormField>
                  <FormField label="Location" icon={<MapPin className="h-3.5 w-3.5" />}>
                    <input type="text" name="location" value={formData.location} onChange={handleChange}
                      placeholder="Where was the item lost?" className={inputBase} required />
                  </FormField>
                </div>
              </section>

              {/* IMAGE */}
              <section className="overflow-hidden rounded-3xl border border-border bg-card/80 shadow-sm backdrop-blur">
                <SectionHeader icon={<Image className="h-5 w-5" />} title="Upload Image" subtitle="Add a clear image for better identification" />
                <div className="p-6 md:p-8">
                  {imagePreview ? (
                    <div className="relative overflow-hidden rounded-2xl border border-border">
                      <img src={imagePreview} alt="Preview" className="max-h-[420px] w-full object-cover" />
                      <button type="button" onClick={handleRemoveImage}
                        className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition hover:scale-105">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand/30 bg-brand/5 px-6 py-10 text-center transition-all hover:border-brand hover:bg-brand/10">
                      <input type="file" accept="image/*" onChange={handleImageChange} hidden required />
                      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-accent-violet text-white shadow-lg shadow-brand/20">
                        <Upload className="h-7 w-7" />
                      </div>
                      <span className="text-sm font-semibold text-brand">Upload Item Image</span>
                      <span className="mt-1 text-xs text-muted-foreground">PNG, JPG or WEBP up to 10MB</span>
                    </label>
                  )}
                </div>
              </section>
            </div>

            {/* SIDEBAR */}
            <aside className="lg:sticky lg:top-6 lg:self-start">
              <div className="space-y-5 rounded-3xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur">
                <div>
                  <h3 className="font-serif text-xl font-semibold text-slate-800">Report Summary</h3>
                  <p className="text-sm text-muted-foreground">Review before submission</p>
                </div>
                <div className="space-y-4">
                  <SummaryRow label="Title"    value={formData.title    || "—"} />
                  <SummaryRow label="Category" value={formData.category || "—"} />
                  <SummaryRow label="Date"     value={formData.date     || "—"} />
                  <SummaryRow label="Location" value={formData.location || "—"} />
                  <SummaryRow label="Image"    value={imageFile ? "Uploaded" : "Missing"} highlight={!!imageFile} />
                </div>
                <div className="border-t border-border pt-5">
                  <button type="submit" disabled={isSubmitting}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand to-accent-violet px-6 py-3 font-semibold text-white shadow-lg shadow-brand/30 transition-all hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60">
                    {isSubmitting ? (
                      <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> Submitting...</>
                    ) : (
                      <><Zap className="h-4 w-4" /> Report Lost Item</>
                    )}
                  </button>
                  <button type="button" onClick={() => navigate(-1)}
                    className="mt-3 w-full rounded-2xl border border-border bg-input/40 px-6 py-3 text-sm font-medium text-foreground transition-all hover:border-brand/30 hover:bg-brand/5">
                    Cancel
                  </button>
                </div>
              </div>
            </aside>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ── Sub-components ── */


const SectionHeader = ({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle: string }) => (
  <div className="flex items-center gap-3 border-b border-border px-6 py-5 md:px-8">
    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand/20 to-accent-violet/20 text-brand ring-1 ring-brand/20">{icon}</div>
    <div>
      <h2 className="font-serif text-xl font-semibold text-slate-800">{title}</h2>
      <p className="text-xs text-muted-foreground">{subtitle}</p>
    </div>
  </div>
);

const FormField = ({ label, children, icon, className = "" }: { label: string; children: React.ReactNode; icon?: React.ReactNode; className?: string }) => (
  <label className={`block ${className}`}>
    <span className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">{icon}{label}</span>
    {children}
  </label>
);

const SummaryRow = ({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) => (
  <div className="flex items-center justify-between gap-3 text-sm">
    <span className="text-muted-foreground">{label}</span>
    <span className={`max-w-[140px] truncate font-medium ${highlight ? "text-brand" : "text-foreground"}`}>{value}</span>
  </div>
);

const StatPill = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) => (
  <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-4 py-2 text-sm shadow-sm">
    {icon}<span className="text-muted-foreground">{label}:</span><strong className="font-semibold text-foreground">{value}</strong>
  </div>
);

export default ReportLost;