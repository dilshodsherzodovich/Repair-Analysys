// Integration with the external UzGPS / EMM railway service (emm.railway.uz),
// reached ONLY through our backend proxy (GET /emm/driver-info/, /emm/gps-locations/).
// The EMM ClientId/ClientSecret live in the backend environment and are never shipped
// to the browser (security report, figure 6).
import api from "../axios";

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

interface LocationApiResponse {
  data: LocationRecord[];
}

/** Current machinist(s) assigned to a locomotive (now, or on a given date). */
export const getDriverInfo = async (
  locomotiveNumber: string,
  modelId: number,
  forDate?: string
): Promise<DriverInfoApiResponse> =>
  (
    await api.get<DriverInfoApiResponse>("/emm/driver-info/", {
      params: { lok_nomer: locomotiveNumber, model_id: modelId, for_date: forDate },
    })
  ).data;

/** Full historical GPS fix list for an IMEI, newest first. */
export const getLocationHistory = async (
  imei: string
): Promise<LocationRecord[]> => {
  const json = (
    await api.get<LocationApiResponse>("/emm/gps-locations/", { params: { imei } })
  ).data;
  const list = json?.data ?? [];
  return [...list].sort(
    (a, b) => Number(b.tpTimestamp) - Number(a.tpTimestamp)
  );
};

/** Most recent GPS fix for an IMEI, or null when there is no data. */
export const getLatestLocation = async (
  imei: string
): Promise<LocationRecord | null> => {
  const list = await getLocationHistory(imei);
  return list.length > 0 ? list[0] : null;
};
