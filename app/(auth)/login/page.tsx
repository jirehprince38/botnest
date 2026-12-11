import Link from "next/link";
import { JsonForm } from "@/components/json-form";

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-4 text-lg font-semibold">Sign in</h1>
      <JsonForm action="/api/auth/login" submit="Sign in" redirectTo="/dashboard" fields={[
        { name: "email", label: "Email", type: "email", required: true, autoComplete: "email" },
        { name: "password", label: "Password", type: "password", required: true, autoComplete: "current-password" },
      ]} />
      <p className="mt-4 text-center text-sm text-muted-foreground">No account? <Link href="/register" className="text-primary hover:underline">Create one</Link></p>
    </>
  );
}
