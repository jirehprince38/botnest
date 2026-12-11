import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page";
import { BotPicker, NoBots } from "@/components/bot-picker";
import { FileManager } from "@/components/file-manager";

export default async function FilesPage({ searchParams }: { searchParams: { bot?: string } }) {
  const user = await requireUser();
  const bots = await prisma.botInstance.findMany({ where: { ownerId: user.id }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  const current = bots.find((b) => b.id === searchParams.bot) ?? bots[0];
  return (
    <>
      <PageHeader title="File Manager" description="Edit your bot's source. Files are synced to the node every time the bot starts." />
      {!current ? <NoBots /> : (<>
        <BotPicker bots={bots} basePath="/files" current={current.id} />
        <FileManager key={current.id} botId={current.id} />
      </>)}
    </>
  );
}
