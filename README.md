# RS PAPA Online Control Panel

Railway-ready Node.js service for the uploaded ROOT PROJECT BY RS PAPA `.alp` app.

## Deploy to Railway
1. Create a new Railway project and deploy this folder/repository.
2. Add Railway Variables:
   - `ADMIN_PASSWORD`: a strong private admin password.
   - `APP_SECRET`: a random secret of at least 32 characters.
   - `DATA_FILE`: `/data/database.json`
3. Add a Railway Volume and mount it at `/data`. Without a volume, JSON data can be lost on redeploy/restart.
4. Deploy. Open the generated Railway domain; sign in using `ADMIN_PASSWORD`.
5. Update `server_url` in the app's `config.lua` to the new Railway domain (no trailing slash), then rebuild/re-import the app.

## API
- `GET /api/public/config` returns `{ "FIXA_CONFIG": ... }` and supports ETag/304.
- `POST /api/public/verify-key` accepts `{ "key": "...", "device_id": "..." }`.
- `GET /api/public/brand-logo` returns an empty logo placeholder.
- Admin APIs require `Authorization: Bearer <ADMIN_PASSWORD>`.

## Notes
- Telegram group link is displayed in the admin panel; this server does not automatically issue Telegram membership-based keys. Admin creates keys in the panel and shares them in Telegram.
- The admin password is also used as the bearer token by this initial client. Keep it private and rotate it if exposed.
- Key/device data persistence requires the Railway Volume described above.
- Switches are edited through Raw Config (`switches` object). Each switch entry supports `enabled`, `requiredTier` (`free`/`paid`), `label`, `subtitle`, `url`, `offUrl`, `offPath`, `path`, `paidPath`, `replaceName`, `action`, `tab`, `category`, and `holoOld`.
