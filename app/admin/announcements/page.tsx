import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { JsonForm } from "@/components/json-form";
import { ApiButton } from "@/components/api-button";

export default async function Announcements() {
  const list = await prisma.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  return (
    <>
      <PageHeader title="Announcements" description="Active announcements appear at the top of every customer page." />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>New announcement</CardTitle></CardHeader>
          <CardContent><JsonForm action="/api/admin/announcements" submit="Publish" reset fields={[
            { name: "title", label: "Title", required: true },
            { name: "body", label: "Message", type: "textarea", rows: 3, required: true },
            { name: "level", label: "Level", type: "select", defaultValue: "INFO", options: [{ value: "INFO", label: "Info" }, { value: "WARNING", label: "Warning" }, { value: "CRITICAL", label: "Critical" }] },
          ]} /></CardContent>
        </Card>
        <Card className="lg:col-span-2">
          {list.length === 0 ? <Empty>No announcements.</Empty> : (
            <Table><THead><TR><TH>Title</TH><TH>Level</TH><TH>Status</TH><TH /></TR></THead>
              <TBody>{list.map((a) => (
                <TR key={a.id}>
                  <TD><div className="font-medium">{a.title}</div><div className="text-xs text-muted-foreground">{a.body}</div></TD>
                  <TD><Badge tone={a.level === "CRITICAL" ? "red" : a.level === "WARNING" ? "yellow" : "blue"}>{a.level.toLowerCase()}</Badge></TD>
                  <TD>{a.active ? "Visible" : "Hidden"}</TD>
                  <TD className="flex justify-end gap-2">
                    <ApiButton url={`/api/admin/announcements/${a.id}`} method="PATCH" payload={{ active: !a.active }} label={a.active ? "Hide" : "Show"} />
                    <ApiButton url={`/api/admin/announcements/${a.id}`} method="DELETE" label="Delete" variant="destructive" confirm="Delete this announcement?" />
                  </TD>
                </TR>
              ))}</TBody></Table>
          )}
        </Card>
      </div>
    </>
  );
}
