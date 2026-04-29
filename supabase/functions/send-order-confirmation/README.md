Deploy and configure this function to send checkout receipt emails via SMTP.

1) Set secrets in Supabase:

- SMTP_HOST = SMTP server hostname
- SMTP_PORT = SMTP port (usually 587 for TLS or 465 for SSL)
- SMTP_USER = SMTP username/login
- SMTP_PASS = SMTP password/app password
- SMTP_SECURE = true for SSL (port 465), false for TLS/STARTTLS (port 587)
- ORDER_FROM_EMAIL = sender address (staging can use your current setup)
- ORDER_REPLY_TO = cravomy9@gmail.com (optional, defaults to this value)

2) Deploy function:

- supabase functions deploy send-order-confirmation

3) Test:

- Place a checkout order from customer flow with a valid email.
- Order status page will show whether email send succeeded.
