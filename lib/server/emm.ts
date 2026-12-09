// Server-only EMM / UzGPS (emm.railway.uz) integration.
//
// This module holds the EMM ClientId/ClientSecret and performs the external
// auth + data calls on the server. It must only be imported by route handlers
// (app/api/emm/*) — never by client components — so the credentials stay out
// of the browser bundle.
//
// emm.railway.uz serves an INCOMPLETE TLS chain (leaf only, no intermediate),
// which Node's fetch rejects with UNABLE_TO_VERIFY_LEAF_SIGNATURE. We use
// node:https with an Agent that adds the missing intermediate to the CA set, so
// verification stays fully enabled. See lib/server/emm-ca.ts.

import https from "node:https";
import { rootCertificates } from "node:tls";
import { RAPIDSSL_TLS_RSA_CA_G1_PEM } from "./emm-ca";

const EMM_BASE_URL =
  process.env.EMM_BASE_URL || "https://emm.railway.uz/emm_jobs/api";

const emmAgent = new https.Agent({
  ca: [...rootCertificates, RAPIDSSL_TLS_RSA_CA_G1_PEM],
});

export interface DriverData {
  mashinist_fio: string;
  phone: string;
  lok_nomer?: string;
  lok_name?: string;
  emm_id?: number;
  yafka?: string;
  mashinist_type_id?: number;
  image_url?: string;
}

export interface DriverInfoApiResponse {
  data: DriverData[];
  code: number;
  message: string | null;
  errors: unknown[];
  isValid: boolean;
}

export interface LocationRecord {
  id: number;
  contractId: number;
  mobjectId: number;
  mobjectName: string;
  plateNumber: string;
  imei: string;
  // Epoch milliseconds, delivered as a string.
  tpTimestamp: string;
  tpTimestampFmt: string;
  lastTrackSec: number | null;
  lat: number;
  lon: number;
  alt: number;
  speed: number;
  angle: number;
  movement: number;
  engineOn: number;
  satellites: number;
  groupId: number;
  groupName: string;
  brandName: string;
  createdAt: string;
}

interface EmmAuthResponse {
  value: string;
  expiryDate: string;
}

interface LocationApiResponse {
  data: LocationRecord[];
}

interface EmmResponse {
  status: number;
  statusText: string;
  text: string;
}

/** HTTPS GET against EMM through the CA-augmented agent. */
function emmGet(
  url: string,
  headers: Record<string, string> = {}
): Promise<EmmResponse> {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { agent: emmAgent, headers }, (res) => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        data += chunk;
      });
      res.on("end", () =>
        resolve({
          status: res.statusCode ?? 0,
          statusText: res.statusMessage ?? "",
          text: data,
        })
      );
    });
    req.on("error", reject);
    req.end();
  });
}

function getEmmCredentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.EMM_CLIENT_ID;
  const clientSecret = process.env.EMM_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error(
      "EMM credentials are not configured (set EMM_CLIENT_ID and EMM_CLIENT_SECRET)"
    );
  }
  return { clientId, clientSecret };
}

/** Authenticate against EMM and return a bearer token string. */
async function getEmmAuthToken(): Promise<string> {
  const { clientId, clientSecret } = getEmmCredentials();
  // Sent raw (not URL-encoded) to match what the original browser client did;
  // the EMM endpoint matches the credentials against the raw query string.
  const response = await emmGet(
    `${EMM_BASE_URL}/Authenticate?ClientId=${clientId}&ClientSecret=${clientSecret}`
  );
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`EMM auth failed: ${response.status} ${response.statusText}`);
  }
  const json: EmmAuthResponse = JSON.parse(response.text);
  return json.value;
}

function formatEmmDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

/** Current machinist(s) assigned to a locomotive on a given date. */
export async function fetchDriverInfo(
  locomotiveNumber: string,
  modelId: number,
  forDate?: string
): Promise<DriverInfoApiResponse> {
  const token = await getEmmAuthToken();
  const dateParam = forDate || formatEmmDate(new Date());
  const url = `${EMM_BASE_URL}/LokomotivInfo/GetMashinistForDateBylokomotiv?forDate=${encodeURIComponent(
    dateParam
  )}&lokNomer=${encodeURIComponent(locomotiveNumber)}&modelId=${modelId}`;

  const response = await emmGet(url, { Authorization: token });
  if (response.status < 200 || response.status >= 300) {
    throw new Error(
      `EMM driver info failed: ${response.status} ${response.statusText}`
    );
  }
  return JSON.parse(response.text);
}

/** Full historical GPS fix list for an IMEI, newest first. */
export async function fetchLocationHistory(
  imei: string
): Promise<LocationRecord[]> {
  const token = await getEmmAuthToken();
  const response = await emmGet(
    `${EMM_BASE_URL}/UzGPSEmm/GetObjectLocationList?imei_code=${encodeURIComponent(
      imei
    )}`,
    { Authorization: token }
  );
  if (response.status < 200 || response.status >= 300) {
    throw new Error(
      `EMM location failed: ${response.status} ${response.statusText}`
    );
  }
  const json: LocationApiResponse = JSON.parse(response.text);
  const list = json?.data ?? [];
  return [...list].sort(
    (a, b) => Number(b.tpTimestamp) - Number(a.tpTimestamp)
  );
}
