import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page";
import { BotPicker, NoBots } from "@/components/bot-picker";
import { Console } from "@/components/console";

export default async function ConsolePage({ searchParams }: { searchParams: { bot?: string } }) {
  const user = await requireUser();
  const bots = await prisma.botInstance.findMany({ where: { ownerId: user.id }, select: { id: true, name: true, status: true }, orderBy: { name: "asc" } });
  const current = bots.find((b) => b.id === searchParams.bot) ?? bots[0];
  return (
    <>
      <PageHeader title="Console" description="Live output from your bot's container." />
      {!current ? <NoBots /> : (<>
        <BotPicker bots={bots} basePath="/console" current={current.id} />
        <Console key={current.id} botId={current.id} initialStatus={current.status} />
      </>)}
    </>
  );
}
