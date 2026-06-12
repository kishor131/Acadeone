import React from "react";
import { motion } from "framer-motion";
import { Clock, Mail, CheckCircle2, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

export default function TeacherPendingApproval() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md"
      >
        {/* Card */}
        <div className="rounded-3xl border border-border bg-card/80 shadow-xl backdrop-blur p-8">
          {/* Icon */}
          <div className="flex justify-center mb-6">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/15">
              <Clock className="h-8 w-8 text-amber-600" />
            </div>
          </div>

          {/* Title */}
          <h1 className="text-center text-2xl font-bold text-foreground mb-2">
            Application Submitted
          </h1>

          <p className="text-center text-muted-foreground mb-6">
            Your teacher registration is pending admin approval
          </p>

          {/* Status Box */}
          <div className="rounded-2xl bg-amber-500/10 border border-amber-500/20 p-6 mb-6 space-y-4">
            <div className="flex items-start gap-3">
              <Clock className="h-5 w-5 text-amber-600 mt-1 shrink-0" />
              <div>
                <h3 className="font-semibold text-amber-900 mb-1">Pending Review</h3>
                <p className="text-sm text-amber-800">
                  Our admin team is reviewing your application. This usually takes 1-3 business days.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-amber-600 mt-1 shrink-0" />
              <div>
                <h3 className="font-semibold text-amber-900 mb-1">Check Your Email</h3>
                <p className="text-sm text-amber-800">
                  We've sent a confirmation email. You'll receive another email once your application is approved.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-1 shrink-0" />
              <div>
                <h3 className="font-semibold text-emerald-900 mb-1">Once Approved</h3>
                <p className="text-sm text-emerald-800">
                  You'll be able to login with your Teacher ID and access the dashboard.
                </p>
              </div>
            </div>
          </div>

          {/* Info */}
          <div className="rounded-2xl bg-input/30 p-4 mb-6">
            <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
              What happens next?
            </p>
            <ol className="space-y-2 text-sm text-foreground">
              <li>1. Admin reviews your application details</li>
              <li>2. Admin approves or requests changes</li>
              <li>3. You receive approval email with your Teacher ID</li>
              <li>4. You can login and start teaching</li>
            </ol>
          </div>

          {/* CTA */}
          <div className="space-y-3">
            <Link
              to="/"
              className="flex items-center justify-center gap-2 w-full rounded-xl bg-gradient-to-r from-brand to-accent-violet px-6 py-3 font-semibold text-brand-foreground shadow-lg shadow-brand/30 transition hover:opacity-95"
            >
              Back to Home
              <ArrowRight className="h-4 w-4" />
            </Link>

            <p className="text-center text-xs text-muted-foreground">
              Questions? Check your email or contact our support team.
            </p>
          </div>
        </div>

        {/* FAQ */}
        <div className="mt-8 space-y-4">
          <div className="rounded-2xl border border-border bg-card/50 backdrop-blur p-4">
            <h3 className="font-semibold text-foreground mb-1">How long does approval take?</h3>
            <p className="text-sm text-muted-foreground">
              Usually 1-3 business days. You'll get an email notification.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card/50 backdrop-blur p-4">
            <h3 className="font-semibold text-foreground mb-1">What if my application is rejected?</h3>
            <p className="text-sm text-muted-foreground">
              You'll receive an email with the reason. You can then reapply with corrections.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card/50 backdrop-blur p-4">
            <h3 className="font-semibold text-foreground mb-1">Can I login now?</h3>
            <p className="text-sm text-muted-foreground">
              No, you'll be able to login only after admin approval. Keep an eye on your email!
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}