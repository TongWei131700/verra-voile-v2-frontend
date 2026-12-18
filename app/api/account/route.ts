import { NextRequest, NextResponse } from 'next/server';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { database } from '../../../server/database';

const cookie = 'verra_member';
const ttl = 7 * 86400;
const digest = (token: string) => createHash('sha256').update(token).digest();
const reply = (body: object, status = 200) => NextResponse.json(body, {
  status, headers: { 'Cache-Control': 'private, no-store' },
});
const unavailable = () => reply({ error: '账户服务暂时不可用，请稍后重试' }, 503);

export async function GET(request: NextRequest) {
  const token = request.cookies.get(cookie)?.value;
  if (!token) return reply({ user: null });
  try {
    const result = await database().query(
      'SELECT username FROM member_accounts a JOIN member_sessions s ON a.id=s.member_id WHERE s.digest=$1 AND s.expires_at>now()',
      [digest(token)]);
    return reply({ user: result.rows[0]?.username ?? null });
  } catch { return unavailable(); }
}

let hashing = 0;
async function derive(password: string, salt: Buffer) {
  hashing++;
  try {
    return await new Promise<Buffer>((resolve, reject) => {
      scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 },
        (err, key) => err ? reject(err) : resolve(key));
    });
  } finally { hashing--; }
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  const expected = process.env.APP_ORIGIN || request.nextUrl.protocol + '//' + request.headers.get('host');
  if (origin !== expected || request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return reply({error:'请求来源无效'},403);
  }
  const length = Number(request.headers.get('content-length'));
  if (!length || length > 4096) return reply({error:'请求大小无效'},400);
  const { action, username, password } = (await request.json().catch(() => null)) ?? {};
  const old = digest(request.cookies.get(cookie)?.value ?? '');
  const options = { httpOnly:true, sameSite:'lax' as const, secure:expected.startsWith('https:'), path:'/' };
  try {
    const db = database();
    if (action === 'logout') {
      await db.query('DELETE FROM member_sessions WHERE digest=$1',[old]);
      const res = reply({user:null});
      res.cookies.set(cookie,'',{...options,maxAge:0});
      return res;
    }
    const name = typeof username === 'string' ? username.trim().toLowerCase() : '';
    if (!['register','login'].includes(action) || !name || typeof password !== 'string' || !password) {
      return reply({error:'请输入用户名和密码'},400);
    }
    const limited = () => reply({error:'尝试次数过多，请稍后重试'},429);
    await db.query('DELETE FROM member_attempts WHERE retry_at <= now()');
    const attempts = await db.query(`INSERT INTO member_attempts VALUES ($1,1,now()+interval '5 minutes')
      ON CONFLICT(subject) DO UPDATE SET attempts=member_attempts.attempts+1 RETURNING attempts`,[digest(name)]);
    if (attempts.rows[0].attempts > 10) return limited();
    const row = (await db.query('SELECT id,salt,password_hash FROM member_accounts WHERE username=$1',[name])).rows[0];
    if (hashing >= 2) return limited();
    const salt = row?.salt ?? randomBytes(16);
    const hash = await derive(password,salt);
    const token = randomBytes(32).toString('base64url');
    if (action === 'register') {
      const result = await db.query(`WITH created AS (
        INSERT INTO member_accounts(username,salt,password_hash) VALUES($1,$2,$3)
        ON CONFLICT(username) DO NOTHING RETURNING id)
        INSERT INTO member_sessions SELECT $4,id,now()+$5 * interval '1 second' FROM created`,
        [name,salt,hash,digest(token),ttl]);
      if (!result.rowCount) {
        const candidates = Array.from({length: 5}, () => name + '_' + randomBytes(2).toString('hex'));
        const available = await db.query(`SELECT candidate FROM unnest($1::text[]) AS candidate
          WHERE NOT EXISTS (SELECT 1 FROM member_accounts WHERE username=candidate) LIMIT 1`, [candidates]);
        return reply({error:'该用户名已被使用，请换一个用户名', suggestion:available.rows[0]?.candidate},409);
      }
    } else {
      if (!row || !timingSafeEqual(hash,row.password_hash)) return reply({error:'用户名或密码不正确'},401);
      await db.query("INSERT INTO member_sessions VALUES ($1,$2,now()+$3 * interval '1 second')",[digest(token),row.id,ttl]);
    }
    await db.query('DELETE FROM member_sessions WHERE digest=$1 OR expires_at<=now()',[old]);
    await db.query('DELETE FROM member_attempts WHERE subject=$1',[digest(name)]);
    const res = reply({user:name});
    res.cookies.set(cookie,token,{...options,maxAge:ttl});
    return res;
  } catch { return unavailable(); }
}
