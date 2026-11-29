import { EcosystemApiClient } from "@ecosystem/contracts";
import { getInternalApiBaseUrl } from "./api-config";

export function createServerApiClient(accessToken?: string | null): EcosystemApiClient {
  return new EcosystemApiClient({
    baseUrl: getInternalApiBaseUrl(),
    getAccessToken: () => accessToken
  });
}
