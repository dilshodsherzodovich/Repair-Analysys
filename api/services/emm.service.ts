// Client-side access to the external UzGPS / EMM railway service.
//
// These calls go through our own server proxy (/api/emm/*), which holds the EMM
// ClientId/ClientSecret and performs the external auth + request server-side.
// The browser never sees the EMM credentials. See lib/server/emm.ts.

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

// One GPS fix as returned by UzGPS `GetObjectLocationList`.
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

/** Current machinist(s) assigned to a locomotive on a given date. */
export const getDriverInfo = async (
  locomotiveNumber: string,
  modelId: number,
  forDate?: string
): Promise<DriverInfoApiResponse> => {
  const params = new URLSearchParams({
    locomotiveNumber,
    modelId: String(modelId),
  });
  if (forDate) params.set("forDate", forDate);

  const response = await fetch(`/api/emm/driver-info?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`EMM driver info failed: ${response.statusText}`);
  }
  return response.json();
};

/** Full historical GPS fix list for an IMEI, newest first. */
export const getLocationHistory = async (
  imei: string
): Promise<LocationRecord[]> => {
  const response = await fetch(
    `/api/emm/location?imei=${encodeURIComponent(imei)}`
  );
  if (!response.ok) {
    throw new Error(`EMM location failed: ${response.statusText}`);
  }
  // The proxy returns the list already sorted newest-first.
  return response.json();
};

/** Most recent GPS fix for an IMEI, or null when there is no data. */
export const getLatestLocation = async (
  imei: string
): Promise<LocationRecord | null> => {
  const list = await getLocationHistory(imei);
  return list.length > 0 ? list[0] : null;
};
