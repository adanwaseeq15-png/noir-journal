import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function NewAccountLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireUser();
  return <>{children}</>;
}
