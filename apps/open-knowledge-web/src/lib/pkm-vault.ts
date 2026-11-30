import { PkmVaultRepository } from "@ecosystem/pkm-core";

const DEFAULT_GUEST_DB = "the_ecosystem_pkm_v1";
const repoCache = new Map<string, PkmVaultRepository>();

/**
 * Tạo hoặc lấy kho IndexedDB PKM riêng biệt theo từng tài khoản (`userId`),
 * giúp mỗi người dùng có không gian ghi chú và đồ thị liên kết tách biệt.
 */
export function getPkmVaultForUser(userId?: string | null): PkmVaultRepository {
  const safeUser = userId?.trim();
  const dbName = safeUser ? `the_ecosystem_pkm_user_${safeUser}` : DEFAULT_GUEST_DB;

  let repo = repoCache.get(dbName);
  if (!repo) {
    repo = new PkmVaultRepository(dbName);
    repoCache.set(dbName, repo);
  }
  return repo;
}

export const pkmVault = getPkmVaultForUser(null);
