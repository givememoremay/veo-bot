# VEO — Personal Secretary

Telegram personal assistant for the YWES AI project, running on Cloudflare Workers.

## Required Worker secrets

Set these in Cloudflare Worker settings (Settings → Variables and Secrets):

- `BOT_TOKEN` — token from BotFather (secret).
- `WEBHOOK_SECRET` — random 1–256 character string used to validate Telegram webhook requests (secret).

Workers AI is configured through the `AI` binding in `wrangler.toml`.

## Automatic deployment

The GitHub Actions workflow deploys on every push to `main`. Add these GitHub Actions repository secrets:

- `CLOUDFLARE_API_TOKEN` — token with permission to edit Workers.
- `CLOUDFLARE_ACCOUNT_ID` — Cloudflare account ID.

## Telegram webhook

After deployment, set the webhook URL to:

`https://veo-bot.<your-subdomain>.workers.dev/telegram/webhook`

Use Telegram's `setWebhook` method with the same `WEBHOOK_SECRET` value as `secret_token`.

Never commit bot tokens or Cloudflare API tokens to this repository.