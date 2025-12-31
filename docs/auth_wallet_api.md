# Auth / Account / Wallet API (Mock)

## Auth
Base path: `/auth`

### POST /auth/signup
Body:
```json
{ "email": "user@site.com", "username": "trader01", "password": "secret" }
```
Response:
```json
{
  "user": { "id": "...", "email": "...", "username": "...", "provider": "LOCAL" },
  "tokens": {
    "accessToken": "...",
    "refreshToken": "...",
    "accessTokenExpiresIn": 900000,
    "refreshTokenExpiresIn": 604800000
  }
}
```

### POST /auth/login
Body:
```json
{ "email": "user@site.com", "password": "secret" }
```

### POST /auth/social
Body:
```json
{ "provider": "GOOGLE", "providerId": "123", "email": "user@site.com", "username": "trader01" }
```
Note: current implementation is a mock social login (no OAuth flow).

### POST /auth/refresh
Body:
```json
{ "refreshToken": "..." }
```

### POST /auth/logout
Body:
```json
{ "refreshToken": "..." }
```

### GET /auth/me
Header:
`Authorization: Bearer <accessToken>`

## Wallets
Base path: `/wallets`

### GET /wallets
Header:
`Authorization: Bearer <accessToken>`

### POST /wallets/deposit
Body:
```json
{ "asset": "USDT", "amount": 1000 }
```

### POST /wallets/withdraw
Body:
```json
{ "asset": "USDT", "amount": 100 }
```

### GET /wallets/ledger
Returns ledger entries for the user.

## Accounts
Base path: `/accounts`

### GET /accounts
Header:
`Authorization: Bearer <accessToken>`

## Notes
- Current implementation is in-memory and intended for local development.
- Replace with DB-backed repositories for production.
- Env: `ACCESS_TOKEN_SECRET`, `ACCESS_TOKEN_TTL_MS`, `REFRESH_TOKEN_TTL_MS`, `API_PORT`
