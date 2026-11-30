import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { query, withTransaction } from '../../config/db.js';
import { ConflictError, UnauthorizedError } from '../../utils/errors.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  UserRole,
  verifyRefreshToken,
} from '../../utils/jwt.js';

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  is_active: boolean;
}

async function getUserContext(userId: string): Promise<{ roles: UserRole[]; sellerId?: string }> {
  const rolesRes = await query<{ name: UserRole }>(
    `SELECT r.name
     FROM user_roles ur
     JOIN roles r ON r.id = ur.role_id
     WHERE ur.user_id = $1`,
    [userId]
  );
  const roles = rolesRes.rows.map((r) => r.name);

  let sellerId: string | undefined;
  if (roles.includes('seller')) {
    const sellerRes = await query<{ id: string }>(
      `SELECT id FROM sellers WHERE user_id = $1`,
      [userId]
    );
    sellerId = sellerRes.rows[0]?.id;
  }
  return { roles, sellerId };
}

export async function registerUser(input: {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
}) {
  const existing = await query<{ id: string }>('SELECT id FROM users WHERE email = $1', [input.email]);
  if (existing.rows.length > 0) {
    throw new ConflictError('An account with this email already exists', 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  return withTransaction(async (client) => {
    const userRes = await client.query<{ id: string; email: string; full_name: string }>(
      `INSERT INTO users (email, password_hash, full_name, phone)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, full_name`,
      [input.email, passwordHash, input.fullName, input.phone ?? null]
    );
    const user = userRes.rows[0];

    const roleRes = await client.query<{ id: string }>(
      `SELECT id FROM roles WHERE name = 'customer'`
    );
    if (roleRes.rows[0]) {
      await client.query(
        `INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)`,
        [user.id, roleRes.rows[0].id]
      );
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      roles: ['customer'] as UserRole[],
    };
  });
}

export async function loginUser(input: { email: string; password: string }) {
  const userRes = await query<UserRow>(
    `SELECT id, email, password_hash, full_name, is_active FROM users WHERE email = $1`,
    [input.email]
  );
  const user = userRes.rows[0];
  if (!user || !user.is_active) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const valid = await bcrypt.compare(input.password, user.password_hash);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const { roles, sellerId } = await getUserContext(user.id);
  const familyId = uuidv4();
  const tokenId = uuidv4();

  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    roles,
    sellerId,
  });

  const refreshToken = signRefreshToken({
    sub: user.id,
    jti: tokenId,
    familyId,
  });

  await query(
    `INSERT INTO refresh_tokens (id, user_id, token_hash, family_id, expires_at)
     VALUES ($1, $2, $3, $4, NOW() + INTERVAL '7 days')`,
    [tokenId, user.id, hashToken(refreshToken), familyId]
  );

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      roles,
      sellerId,
    },
  };
}

export async function rotateRefreshToken(rawRefreshToken: string) {
  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new UnauthorizedError('Invalid or expired refresh token');
  }

  const tokenHash = hashToken(rawRefreshToken);

  return withTransaction(async (client) => {
    const res = await client.query<{
      id: string;
      user_id: string;
      family_id: string;
      revoked_at: Date | null;
      expires_at: Date;
    }>(
      `SELECT id, user_id, family_id, revoked_at, expires_at
       FROM refresh_tokens
       WHERE token_hash = $1
       FOR UPDATE`,
      [tokenHash]
    );

    const existing = res.rows[0];
    if (!existing) {
      throw new UnauthorizedError('Refresh token not recognized');
    }

    // Reuse detection: if a revoked token is presented, revoke the entire token family
    if (existing.revoked_at !== null) {
      await client.query(
        `UPDATE refresh_tokens SET revoked_at = NOW() WHERE family_id = $1 AND revoked_at IS NULL`,
        [existing.family_id]
      );
      throw new UnauthorizedError('Refresh token reuse detected; session revoked');
    }

    if (new Date(existing.expires_at) < new Date()) {
      throw new UnauthorizedError('Refresh token expired');
    }

    const userRes = await client.query<{ id: string; email: string; full_name: string; is_active: boolean }>(
      `SELECT id, email, full_name, is_active FROM users WHERE id = $1`,
      [existing.user_id]
    );
    const user = userRes.rows[0];
    if (!user || !user.is_active) {
      throw new UnauthorizedError('Account is inactive');
    }

    const { roles, sellerId } = await getUserContext(user.id);
    const newTokenId = uuidv4();
    const newRefreshToken = signRefreshToken({
      sub: user.id,
      jti: newTokenId,
      familyId: existing.family_id,
    });
    const newAccessToken = signAccessToken({
      sub: user.id,
      email: user.email,
      roles,
      sellerId,
    });

    await client.query(
      `INSERT INTO refresh_tokens (id, user_id, token_hash, family_id, expires_at)
       VALUES ($1, $2, $3, $4, NOW() + INTERVAL '7 days')`,
      [newTokenId, user.id, hashToken(newRefreshToken), existing.family_id]
    );

    await client.query(
      `UPDATE refresh_tokens
       SET revoked_at = NOW(), replaced_by_token_id = $1
       WHERE id = $2`,
      [newTokenId, existing.id]
    );

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        roles,
        sellerId,
      },
    };
  });
}

export async function revokeRefreshToken(rawRefreshToken: string) {
  const tokenHash = hashToken(rawRefreshToken);
  await query(
    `UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL`,
    [tokenHash]
  );
}
