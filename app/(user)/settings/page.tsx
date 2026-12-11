import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { JsonForm } from "@/components/json-form";

export default async function SettingsPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Account settings" />
      <div className="grid max-w-3xl gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-muted-foreground">{user.email}</p>
            <JsonForm action="/api/account" method="PATCH" submit="Save" fields={[{ name: "name", label: "Name", defaultValue: user.name, required: true }]} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Change password</CardTitle></CardHeader>
          <CardContent>
            <JsonForm action="/api/account" method="PATCH" submit="Update password" reset fields={[
              { name: "currentPassword", label: "Current password", type: "password", required: true, autoComplete: "current-password" },
              { name: "newPassword", label: "New password", type: "password", required: true, autoComplete: "new-password", hint: "At least 10 characters. Other devices are signed out." },
            ]} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
