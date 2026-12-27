import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import AuthForm from "@/components/AuthForm";
import AuthPanel from "@/components/AuthPanel";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <div className="auth-split">
      <AuthPanel />
      <div className="auth-form-side">
        <div className="page-head">
          <div className="eyebrow">Log in</div>
          <h1>Welcome back</h1>
          <p>Your journals are where you left them.</p>
        </div>
        <AuthForm mode="login" />
      </div>
    </div>
  );
}
