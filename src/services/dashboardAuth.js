const crypto = require('node:crypto');
const { PermissionFlagsBits } = require('discord.js');
const {
  getDiscordClientId,
  getDiscordClientSecret,
  getDiscordRedirectUri,
  getSessionSecret,
} = require('../constants/discord');

const DISCORD_API_BASE = 'https://discord.com/api/v10';
const DISCORD_OAUTH_AUTHORIZE = 'https://discord.com/oauth2/authorize';
const SESSION_COOKIE = 'corvo_session';
const OAUTH_STATE_COOKIE = 'corvo_oauth_state';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const STATE_TTL_MS = 10 * 60 * 1000;
const ADMIN_BIT = BigInt(PermissionFlagsBits.Administrator);

function isOAuthConfigured() {
  return Boolean(getDiscordClientId() && getDiscordClientSecret());
}

function resolveRedirectUri(req) {
  const configured = getDiscordRedirectUri();
  if (configured) return configured;
  const proto = req.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.protocol || 'http';
  const host = req.get('x-forwarded-host')?.split(',')[0]?.trim() || req.get('host');
  return `${proto}://${host}/auth/callback`;
}

function isSecureRequest(req) {
  const proto = req.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.protocol;
  return proto === 'https';
}

function parseCookies(req) {
  const header = req.headers.cookie;
  if (!header) return {};
  const result = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function signPayload(payload) {
  const secret = getSessionSecret();
  if (!secret) throw new Error('SESSION_SECRET não configurado.');
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyPayload(token) {
  const secret = getSessionSecret();
  if (!token || !secret || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expected = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const data = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (typeof data?.exp !== 'number' || Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function buildCookie(name, value, { maxAgeSec, secure } = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (typeof maxAgeSec === 'number') parts.push(`Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`);
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function getSessionFromRequest(req) {
  const cookies = parseCookies(req);
  return verifyPayload(cookies[SESSION_COOKIE]);
}

function hasAdminPermission(guild) {
  if (!guild) return false;
  if (guild.owner === true) return true;
  if (guild.permissions == null) return false;
  try {
    return (BigInt(guild.permissions) & ADMIN_BIT) !== 0n;
  } catch {
    return false;
  }
}

function getAllowedGuildIds(client, session) {
  if (!session || !Array.isArray(session.adminGuildIds)) return [];
  if (!client?.guilds?.cache) return [];
  return session.adminGuildIds.filter((id) => client.guilds.cache.has(id));
}

function buildAvatarUrl(user) {
  if (user.avatar) {
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`;
  }
  const index = Number((BigInt(user.id) >> 22n) % 6n);
  return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
}

async function exchangeOAuthCode(code, redirectUri) {
  const body = new URLSearchParams({
    client_id: getDiscordClientId(),
    client_secret: getDiscordClientSecret(),
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
  });

  const res = await fetch(`${DISCORD_API_BASE}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Falha ao trocar código OAuth2 (${res.status}): ${text.slice(0, 120)}`);
  }

  return res.json();
}

async function fetchDiscordOAuthJson(endpoint, accessToken) {
  const res = await fetch(`${DISCORD_API_BASE}${endpoint}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    throw new Error(`Falha ao consultar Discord ${endpoint} (${res.status})`);
  }

  return res.json();
}

function requireDashboardAdmin(client) {
  return (req, res, next) => {
    if (!isOAuthConfigured()) {
      res.status(503).json({
        error: 'Autenticação Discord OAuth2 não configurada (defina DISCORD_CLIENT_SECRET).',
        code: 'OAUTH_NOT_CONFIGURED',
      });
      return;
    }

    const session = getSessionFromRequest(req);
    if (!session?.user?.id) {
      res.status(401).json({ error: 'Faça login com sua conta Discord.', code: 'UNAUTHENTICATED' });
      return;
    }

    if (!client?.isReady?.()) {
      res.status(503).json({ error: 'Bot ainda conectando ao Discord.' });
      return;
    }

    const allowedGuildIds = getAllowedGuildIds(client, session);
    if (allowedGuildIds.length === 0) {
      res.status(403).json({
        error: 'Acesso negado: apenas administradores dos servidores vinculados podem acessar o dashboard.',
        code: 'FORBIDDEN_NOT_ADMIN',
      });
      return;
    }

    req.authUser = session.user;
    req.allowedGuildIds = allowedGuildIds;
    next();
  };
}

function registerAuthRoutes(router, client) {
  router.get('/auth/login', (req, res) => {
    if (!isOAuthConfigured()) {
      res.redirect('/?authError=oauth_not_configured');
      return;
    }

    const state = crypto.randomBytes(16).toString('hex');
    const signedState = signPayload({ state, exp: Date.now() + STATE_TTL_MS });
    res.setHeader(
      'Set-Cookie',
      buildCookie(OAUTH_STATE_COOKIE, signedState, {
        maxAgeSec: STATE_TTL_MS / 1000,
        secure: isSecureRequest(req),
      }),
    );

    const params = new URLSearchParams({
      client_id: getDiscordClientId(),
      redirect_uri: resolveRedirectUri(req),
      response_type: 'code',
      scope: 'identify guilds',
      state,
      prompt: 'consent',
    });

    res.redirect(`${DISCORD_OAUTH_AUTHORIZE}?${params.toString()}`);
  });

  router.get('/auth/callback', async (req, res) => {
    const secure = isSecureRequest(req);
    const clearStateCookie = buildCookie(OAUTH_STATE_COOKIE, '', { maxAgeSec: 0, secure });

    try {
      if (!isOAuthConfigured()) {
        res.setHeader('Set-Cookie', clearStateCookie);
        res.redirect('/?authError=oauth_not_configured');
        return;
      }

      const code = typeof req.query.code === 'string' ? req.query.code : '';
      const state = typeof req.query.state === 'string' ? req.query.state : '';
      const cookies = parseCookies(req);
      const savedState = verifyPayload(cookies[OAUTH_STATE_COOKIE]);

      if (!code || !state || !savedState || savedState.state !== state) {
        res.setHeader('Set-Cookie', clearStateCookie);
        res.redirect('/?authError=invalid_state');
        return;
      }

      const tokenData = await exchangeOAuthCode(code, resolveRedirectUri(req));
      const [user, guilds] = await Promise.all([
        fetchDiscordOAuthJson('/users/@me', tokenData.access_token),
        fetchDiscordOAuthJson('/users/@me/guilds', tokenData.access_token),
      ]);

      const adminGuildIds = Array.isArray(guilds)
        ? guilds.filter(hasAdminPermission).map((guild) => String(guild.id))
        : [];

      const sessionToken = signPayload({
        user: {
          id: String(user.id),
          username: user.username,
          globalName: user.global_name ?? null,
          displayName: user.global_name || user.username,
          avatarUrl: buildAvatarUrl(user),
        },
        adminGuildIds,
        exp: Date.now() + SESSION_TTL_MS,
      });

      res.setHeader('Set-Cookie', [
        clearStateCookie,
        buildCookie(SESSION_COOKIE, sessionToken, {
          maxAgeSec: SESSION_TTL_MS / 1000,
          secure,
        }),
      ]);
      res.redirect('/');
    } catch (error) {
      console.error('[Corvo] GET /auth/callback:', error);
      res.setHeader('Set-Cookie', clearStateCookie);
      res.redirect('/?authError=oauth_failed');
    }
  });

  const handleLogout = (req, res) => {
    const secure = isSecureRequest(req);
    res.setHeader('Set-Cookie', [
      buildCookie(SESSION_COOKIE, '', { maxAgeSec: 0, secure }),
      buildCookie(OAUTH_STATE_COOKIE, '', { maxAgeSec: 0, secure }),
    ]);
    if (req.method === 'POST') {
      res.json({ ok: true });
      return;
    }
    res.redirect('/');
  };

  router.post('/auth/logout', handleLogout);
  router.get('/auth/logout', handleLogout);

  router.get('/api/auth/me', (req, res) => {
    const configured = isOAuthConfigured();
    if (!configured) {
      res.json({
        configured: false,
        authenticated: false,
        authorized: false,
        user: null,
        allowedGuildCount: 0,
      });
      return;
    }

    const session = getSessionFromRequest(req);
    if (!session?.user?.id) {
      res.json({
        configured: true,
        authenticated: false,
        authorized: false,
        user: null,
        allowedGuildCount: 0,
      });
      return;
    }

    const botReady = Boolean(client?.isReady?.());
    const allowedGuildIds = botReady ? getAllowedGuildIds(client, session) : [];

    res.json({
      configured: true,
      authenticated: true,
      botReady,
      authorized: botReady && allowedGuildIds.length > 0,
      user: session.user,
      allowedGuildCount: allowedGuildIds.length,
    });
  });
}

module.exports = {
  isOAuthConfigured,
  hasAdminPermission,
  getAllowedGuildIds,
  requireDashboardAdmin,
  registerAuthRoutes,
  signPayload,
  verifyPayload,
};
