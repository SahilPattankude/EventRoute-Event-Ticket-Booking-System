# Supabase SSL Root Certificate

If `npm run migrate` or the backend server fails with `SELF_SIGNED_CERT_IN_CHAIN` against Supabase's Session Pooler:

1. Open your Supabase project dashboard → **Project Settings** → **Database** → **SSL Configuration**.
2. Click **Download certificate** to download `prod-ca-2021.crt`.
3. Save the downloaded file in this directory as:
   `backend/certs/prod-ca-2021.crt`

`src/database/pool.ts` automatically loads `backend/certs/prod-ca-2021.crt` (or `DATABASE_SSL_CA_PATH` if set) while keeping strict TLS verification (`rejectUnauthorized: true`) enabled.
