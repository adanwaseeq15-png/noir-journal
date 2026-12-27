import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import AuthForm from "@/components/AuthForm";
import AuthPanel from "@/components/AuthPanel";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <div className="auth-split">
      <AuthPanel />
      <div className="auth-form-side">
        <div className="page-head">
          <div className="eyebrow">Sign up</div>
          <h1>Start the journal</h1>
          <p>Your accounts, trades and rules — private to you, always.</p>
        </div>
        <AuthForm mode="signup" />
      </div>
    </div>
  );
}
