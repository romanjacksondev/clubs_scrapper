# Despliegue en Hetzner Cloud (Ubuntu 24.04 + Docker + Caddy + Neon)

Guía paso a paso para correr `clubs_scrapper` (Next.js + Worker Playwright diario) en un VPS de Hetzner usando la base PostgreSQL existente en **Neon**.

> **Seguridad:** Neon contiene datos productivos. Nunca subas `.env` al repositorio ni corras `prisma db push --force-reset` o `migrate reset`.

---

## 1. Crear el VPS en Hetzner

- **Location:** **Helsinki**, **Nuremberg** o **Falkenstein** (elegí la más cercana a tu región de Neon; idealmente `eu-central`).
- **Image:** **Ubuntu 24.04 LTS** (`x86_64`).
- **Type:**
  - Ideal: **Cost-Optimized `CX23`** (2 vCPU / 4 GB RAM, ~USD 6–7/mes) o **`CX33`** (4 vCPU / 8 GB RAM, ~USD 10/mes) si hay stock.
  - Alternativa si no hay stock de Cost-Optimized: **`CPX12`** en Helsinki (1 vCPU / 2 GB RAM, ~USD 11.59/mes con IPv4) agregando 2 GB de swap en el paso 2.
- **Networking:** Public IPv4 habilitado + tu SSH Key cargada.
- **Hetzner Cloud Firewall:** permitir solo TCP `22` (SSH), `80` (HTTP) y `443` (HTTPS).

---

## 2. Preparación inicial del VPS (una sola vez)

Entrá por SSH (`ssh root@<TU_IP>`) y corré:

```bash
# 1. Crear 2 GB de swap (red de seguridad para picos de Chromium)
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab

# 2. Instalar Docker + Docker Compose plugin
curl -fsSL https://get.docker.com | sh
systemctl enable --now docker

# 3. Clonar el proyecto
git clone https://github.com/romanjacksondev/clubs_scrapper.git /opt/clubs_scrapper
cd /opt/clubs_scrapper

# 4. Crear el .env de producción a partir de .env.example
cp .env.example .env
nano .env
```

Variables mínimas en `/opt/clubs_scrapper/.env`:
- `DATABASE_URL`: tu connection string de Neon (`?sslmode=require`).
- `NEXT_PUBLIC_SITE_URL`: `https://tu-dominio.com` (o `http://<TU_IP>` mientras probás sin dominio).
- `SITE_DOMAIN`: `tu-dominio.com` (o `:80` si probás directo por IP sin HTTPS).
- `AUTH_SECRET` y `AUTH_URL`.
- `ADMIN_USER`, `ADMIN_PASSWORD`, `NORMAL_USER`, `NORMAL_PASSWORD`, `CRON_SECRET`.
- *(Opcional)* `SCRAPE_WEBHOOK_URL`: webhook de Discord/Slack/Healthchecks.io para recibir el resumen diario.

---

## 3. Levantar Next.js + Caddy

```bash
cd /opt/clubs_scrapper

# Buildear y levantar web + caddy
docker compose up -d --build

# Verificar estado y healthcheck
docker compose ps
docker compose logs -f web
```

---

## 4. Probar el Worker de scraping (primero en `--dry-run`)

```bash
cd /opt/clubs_scrapper

# Buildear la imagen del scraper (solo Chromium)
docker compose --profile scraper build scraper

# 1) Prueba segura sin tocar Neon
docker compose run --rm scraper npx tsx scripts/run-scrape.ts --dry-run

# 2) Corrida real guardando en Neon
docker compose run --rm scraper
```

*(En un VPS de 2 GB RAM como `CPX12`, el script baja automáticamente `--browser-concurrency` a `1` según la cantidad de vCPUs.)*

---

## 5. Programar el cron diario en el VPS (con `flock` anti-duplicados)

Abrí el crontab (`crontab -e`) y agregá (05:00 UTC todos los días):

```cron
0 5 * * * /usr/bin/flock -n /var/lock/clubs-scrape.lock /bin/bash -c 'cd /opt/clubs_scrapper && docker compose run --rm scraper >> /var/log/clubs-scrape.log 2>&1'
```

> **Corte limpio desde Vercel:** apenas confirmes que la primera corrida automática en Hetzner apareció correctamente en `/scrapes`, desactivá el trigger `schedule` de `.github/workflows/scrape.yml` para evitar corridas duplicadas mientras mantenés Vercel como rollback temporal.

---

## 6. Probar en local en tu Mac antes de subir a Hetzner

```bash
# Construir las imágenes localmente
docker compose build
docker compose --profile scraper build scraper

# Probar el scraper en modo dry-run (NO toca Neon)
docker compose run --rm scraper npx tsx scripts/run-scrape.ts --dry-run --club "Liverpool"
```
