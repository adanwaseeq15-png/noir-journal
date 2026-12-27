import Logo from "@/components/Logo";

/** The ink panel on the login / signup split — the journal's front cover. */
export default function AuthPanel() {
  return (
    <aside className="auth-panel">
      <Logo />
      <p className="auth-panel-quote">
        Every trade,
        <br />
        <em>written down.</em>
      </p>
      <ul className="auth-panel-list">
        <li>
          <strong>Drawdown, guarded</strong> — trailing or static floors watched
          on every account.
        </li>
        <li>
          <strong>Weekly logger</strong> — trades from all your accounts,
          gathered into a single week.
        </li>
        <li>
          <strong>Auto-sync</strong> — connect MT4 or MT5 once and trades log
          themselves.
        </li>
      </ul>
      <p className="auth-panel-foot">
        Green is profit, red is loss, nothing else shouts.
      </p>
    </aside>
  );
}
