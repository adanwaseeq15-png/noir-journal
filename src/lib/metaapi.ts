import type { MetaDeal } from "./deals";

/**
 * MetaAPI client (https://metaapi.cloud). The user supplies their own
 * free MetaAPI token; Noir provisions their MT4/MT5 account there with
 * the read-only investor password, then reads closed deals from the
 * client API. Noir never places trades — it only reads history.
 */

const PROVISIONING = "https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai";

export class MetaApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function call(
  url: string,
  token: string,
  init?: RequestInit,
): Promise<Record<string, unknown>> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: {
        "auth-token": token,
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new MetaApiError("Could not reach MetaAPI. Check your connection and try again.", 502);
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const msg =
      (typeof data.message === "string" && data.message) ||
      (Array.isArray(data.errors) &&
        typeof (data.errors[0] as { message?: string })?.message === "string" &&
        (data.errors[0] as { message: string }).message) ||
      `MetaAPI returned ${res.status}.`;
    if (res.status === 401 || res.status === 403) {
      throw new MetaApiError(
        "MetaAPI rejected that token. Copy the full token from app.metaapi.cloud/token and try again.",
        res.status,
      );
    }
    throw new MetaApiError(msg, res.status);
  }
  return data;
}

export interface ProvisionedAccount {
  id: string;
  region: string;
  state: string;
  connectionStatus: string;
}

export async function provisionAccount(args: {
  token: string;
  login: string;
  password: string;
  server: string;
  platform: "mt4" | "mt5";
}): Promise<ProvisionedAccount> {
  const created = await call(`${PROVISIONING}/users/current/accounts`, args.token, {
    method: "POST",
    body: JSON.stringify({
      name: `Noir Journal — ${args.login}`,
      type: "cloud-g2",
      login: args.login,
      password: args.password,
      server: args.server,
      platform: args.platform,
      magic: 0,
    }),
  });
  const id = String(created.id ?? "");
  if (!id) throw new MetaApiError("MetaAPI did not return an account id.", 502);

  // Deploy so the account connects to the broker and history becomes readable.
  await call(`${PROVISIONING}/users/current/accounts/${id}/deploy`, args.token, {
    method: "POST",
  }).catch(() => {
    // Deploy can lag account creation; status/sync will surface real errors.
  });

  const info = await getAccountInfo(args.token, id).catch(() => created);
  return {
    id,
    region: typeof info.region === "string" && info.region ? info.region : "london",
    state: typeof info.state === "string" ? info.state : "DEPLOYING",
    connectionStatus:
      typeof info.connectionStatus === "string" ? info.connectionStatus : "UNKNOWN",
  };
}

export function getAccountInfo(token: string, accountId: string) {
  return call(`${PROVISIONING}/users/current/accounts/${accountId}`, token);
}

export async function removeAccount(token: string, accountId: string): Promise<void> {
  await call(`${PROVISIONING}/users/current/accounts/${accountId}/undeploy`, token, {
    method: "POST",
  }).catch(() => {});
  await call(`${PROVISIONING}/users/current/accounts/${accountId}`, token, {
    method: "DELETE",
  }).catch(() => {});
}

export async function fetchHistoryDeals(args: {
  token: string;
  accountId: string;
  region: string;
  from: Date;
  to: Date;
}): Promise<MetaDeal[]> {
  const base = `https://metatrader-client-api-v1.${args.region}.agiliumtrade.ai`;
  const url =
    `${base}/users/current/accounts/${args.accountId}` +
    `/history-deals/time/${args.from.toISOString()}/${args.to.toISOString()}`;
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { "auth-token": args.token },
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new MetaApiError("Could not reach MetaAPI. Check your connection and try again.", 502);
  }
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new MetaApiError("MetaAPI rejected that token.", res.status);
    }
    throw new MetaApiError(`MetaAPI returned ${res.status} while reading history.`, res.status);
  }
  const data = (await res.json().catch(() => [])) as unknown;
  return Array.isArray(data) ? (data as MetaDeal[]) : [];
}
