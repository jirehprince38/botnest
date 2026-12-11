import Link from "next/link";
import { JsonForm } from "@/components/json-form";
import { getSettings } from "@/lib/settings";

export default async function RegisterPage() {
  const s = await getSettings();
  if (!s.registrationsEnabled)
    return <p className="text-sm text-muted-foreground">New registrations are currently disabled. <Link href="/login" className="text-primary hover:underline">Sign in</Link></p>;
  return (
    <>
      <h1 className="mb-4 text-lg font-semibold">Create your account</h1>
      <JsonForm action="/api/auth/register" submit="Create account" redirectTo="/dashboard" fields={[
        { name: "name", label: "Name", required: true, autoComplete: "name" },
        { name: "email", label: "Email", type: "email", required: true, autoComplete: "email" },
        { name: "password", label: "Password", type: "password", required: true, autoComplete: "new-password", hint: "At least 10 characters." },
      ]} />
      <p className="mt-4 text-center text-sm text-muted-foreground">Already registered? <Link href="/login" className="text-primary hover:underline">Sign in</Link></p>
    </>
  );
}
