import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { notFound } from "next/navigation";
import db from "@/lib/db";
import type { Account } from "@/lib/accounts";
import { requireUser } from "@/lib/auth";
import LogTradeForm from "@/components/LogTradeForm";

export const dynamic = "force-dynamic";

export default async function LogTradePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const account = db
    .prepare("SELECT * FROM accounts WHERE id = ? AND user_id = ?")
    .get(id, user.id) as unknown as Account | undefined;
  if (!account) notFound();

  return (
    <div className="form-wrap">
      <Link href={`/accounts/${account.id}`} className="backlink">
        <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" className="inline-icon" /> {account.name}
      </Link>
      <div className="page-head">
        <h1>Log trade</h1>
        <p>{account.name}</p>
      </div>
      <LogTradeForm accountId={account.id} currency={account.currency} />
    </div>
  );
}
