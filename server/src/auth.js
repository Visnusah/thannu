import { createRemoteJWKSet, errors, jwtVerify } from 'jose'

const GOOGLE_KEYS_URL = new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
)

/**
 * Only lets a request through with a valid Firebase ID token, and sets
 * `req.userId` from it. Nothing else in a request says who the user is.
 *
 * Checking a token only needs Google's public keys and the project ID, so the
 * server holds no Firebase secret.
 */
export function requireUser({ projectId, keys = createRemoteJWKSet(GOOGLE_KEYS_URL) }) {
  return async (req, res, next) => {
    const token = /^Bearer (.+)$/i.exec(req.get('authorization') ?? '')?.[1]
    if (!token) return res.status(401).json({ error: 'Sign in first.' })

    try {
      const { payload } = await jwtVerify(token, keys, {
        algorithms: ['RS256'],
        audience: projectId,
        issuer: `https://securetoken.google.com/${projectId}`,
        requiredClaims: ['sub', 'exp'],
      })
      if (!payload.sub) return res.status(401).json({ error: 'The sign-in has no user.' })
      req.userId = payload.sub
    } catch (error) {
      const wrongProject =
        error instanceof errors.JWTClaimValidationFailed && ['aud', 'iss'].includes(error.claim)
      if (wrongProject) {
        return res.status(401).json({
          error: 'The sign-in belongs to another Firebase project. Check FIREBASE_PROJECT_ID on the server.',
        })
      }
      const rejected =
        error instanceof errors.JOSEError &&
        !(error instanceof errors.JWKSTimeout) &&
        error.code !== 'ERR_JOSE_GENERIC'
      if (rejected) return res.status(401).json({ error: 'The sign-in is not valid or has expired.' })
      // Google's keys could not be fetched: not the user's fault.
      console.error('[auth] Could not check a token:', error)
      return res.status(503).json({ error: 'Sign-in could not be checked. Try again.' })
    }
    next()
  }
}
