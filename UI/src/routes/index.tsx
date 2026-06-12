import { createFileRoute } from "@tanstack/react-router";
import StudentRegister from "@/components/StudentRegister";
import { Toaster } from "@/components/ui/sonner";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Student Registration | AI Proctoring Platform" },
      {
        name: "description",
        content:
          "Register as a student on the AI Proctoring examination platform. Secure, verified, and fast onboarding.",
      },
    ],
  }),
});

function Index() {
  return (
    <>
      <StudentRegister />
      <Toaster theme="light" position="top-center" />
    </>
  );
}
