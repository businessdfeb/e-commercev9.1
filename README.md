<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/0623dc26-e0e5-4dc5-afa2-0df5b19f05a4

## Run Locally

**Prerequisites:** Node.js, Python


1. Install dependencies:
   `npm install`
2. Install backend dependencies:
   `.\.venv\Scripts\python.exe -m pip install -r requirements.txt`
3. Create `.env` or `.env.local` from [.env.example](.env.example) and set:
   `JWT_SIGNING_KEY` to a long random secret with at least 32 characters
4. Set the `GEMINI_API_KEY` in `.env.local` if you want AI features enabled
5. Set `VITE_STRIPE_PUBLIC_KEY` and `STRIPE_SECRET_KEY` if you want Stripe card payments enabled locally
   If these are omitted, checkout still works with non-card payment methods and the UI will show card payments as unavailable
6. Run the frontend:
   `npm run dev`
7. Run the backend:
   `.\.venv\Scripts\python.exe manage.py runserver`

## End-to-End Smoke Tests

Playwright smoke tests cover the main workflows:

1. guest checkout with coupon and order tracking
2. admin login plus Activity Log verification
3. staff login with admin-only Activity Log access blocked

Run them with:
`npm run test:e2e`

Optional environment variables are documented in [.env.example](.env.example):
- `PLAYWRIGHT_ADMIN_EMAIL`
- `PLAYWRIGHT_ADMIN_PASSWORD`
- `PLAYWRIGHT_STAFF_EMAIL`
- `PLAYWRIGHT_STAFF_PASSWORD`
- `PLAYWRIGHT_COUPON_CODE`
- `PLAYWRIGHT_PRODUCT_NAME`

## Guest Order Tracking

Guest checkouts now return a tracking access code alongside the order id.
The browser stores that code automatically for follow-up tracking on the same device, and users can also paste it into the tracking form from another device to view the public tracking status safely.
