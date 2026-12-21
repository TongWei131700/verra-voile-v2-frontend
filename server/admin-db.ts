import { Pool } from 'pg';

export class AdminDataError extends Error {
  constructor(message: string, readonly status = 422) { super(message); }
}

let pool: Pool | undefined;
export function writer() {
  const connectionString = process.env.ADMIN_DATABASE_URL;
  if (!connectionString) throw new AdminDataError('后台数据库尚未配置', 503);
  return pool ??= new Pool({ connectionString, max: 4, connectionTimeoutMillis: 3000, statement_timeout: 5000 });
}
