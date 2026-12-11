import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { JsonForm } from "@/components/json-form";

export default async function SettingsPage() {
  const s = await getSettings();
  return (
    <>
      <PageHeader title="Settings" description="Global controls. These are enforced by the backend on every request." />
      <Card className="max-w-2xl">
        <CardHeader><CardTitle>Platform</CardTitle></CardHeader>
        <CardContent>
          <JsonForm action="/api/admin/settings" method="PUT" submit="Save settings" fields={[
            { name: "maintenanceMode", label: "Maintenance mode (blocks sign-in, registration, deployments and starts for non-admins)", type: "checkbox", defaultValue: s.maintenanceMode },
            { name: "registrationsEnabled", label: "Allow new registrations", type: "checkbox", defaultValue: s.registrationsEnabled },
            { name: "deploymentsEnabled", label: "Allow new bot deployments", type: "checkbox", defaultValue: s.deploymentsEnabled },
            { name: "hostingStatus", label: "Hosting status", type: "select", defaultValue: s.hostingStatus, options: [{ value: "OPERATIONAL", label: "Operational" }, { value: "DEGRADED", label: "Degraded" }, { value: "OUTAGE", label: "Outage" }] },
            { name: "statusMessage", label: "Status message", defaultValue: s.statusMessage, allowEmpty: true, placeholder: "Shown to users when status is not operational" },
            { name: "defaultMaxBots", label: "Default max bots for new users", type: "number", defaultValue: s.defaultMaxBots },
            { name: "defaultMaxMemoryMb", label: "Default memory quota for new users (MB)", type: "number", defaultValue: s.defaultMaxMemoryMb },
          ]} />
        </CardContent>
      </Card>
    </>
  );
}
