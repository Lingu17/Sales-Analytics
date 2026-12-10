import { Authenticated, Unauthenticated, useQuery } from "convex/react";
import { Toaster } from "sonner";
import { api } from "../convex/_generated/api";
import { SignInForm } from "./SignInForm";
import { SignOutButton } from "./SignOutButton";
import { Shell } from "./components/Shell";
import { ConvexDashboard } from "./components/pages/ConvexDashboard";

export default function App() {
  return (
    <Shell
      badge={<span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">Live</span>}
      actions={<SignOutButton />}
    >
      <Content />
      <Toaster />
    </Shell>
  );
}

function Content() {
  const loggedInUser = useQuery(api.auth.loggedInUser);

  if (loggedInUser === undefined) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-blue-600" />
      </div>
    );
  }

  return (
    <>
      <Authenticated>
        <ConvexDashboard />
      </Authenticated>
      <Unauthenticated>
        <div className="mx-auto w-full max-w-md px-4 py-16">
          <div className="mb-8 text-center">
            <h1 className="text-2xl font-semibold text-gray-900">Sign in to Sales Analytics</h1>
            <p className="mt-2 text-sm text-gray-600">Use a password account, or continue anonymously to look around.</p>
          </div>
          <SignInForm />
        </div>
      </Unauthenticated>
    </>
  );
}
