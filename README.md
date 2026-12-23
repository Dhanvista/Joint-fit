# Aaryogya Wellness — Customer Landing Page & Dedicated Admin Panel

Two completely separate, real-time web apps linked 24/7 via **Firebase Cloud Firestore** (`aaryogya-wellness`):

1. **Customer Landing Page (`/`)** — 100% customer-dedicated Hindi landing page with zero admin links, traces, or export tools.
2. **Dedicated Admin Console (`/admin/`)** — Password-protected via **Firebase Authentication**, with live orders, KPIs, status/courier tracking, real **Excel (`.xlsx`)** & CSV export, live **Products Manager**, live **Reviews Manager**, full **Page Content & Images CMS** (all 15 images, headlines, benefits, herbs, steps, specs, FAQs, offer box, footer), live **Store Settings**, and in-app **Change Password**.

## Project Structure

```text
├── index.html               # Customer Landing Page (live sync with Firestore)
├── css/styles.css           # Customer storefront styles
├── js/
│   ├── config.js            # Customer storefront defaults
│   ├── firebase-init.js     # Shared Firebase v11 SDK setup (aaryogya-wellness)
│   └── app.js               # Live products/reviews/settings + secure order creation
├── admin/                   # Completely separate Admin Panel (noindex, auth-gated)
│   ├── index.html
│   ├── css/admin.css
│   └── js/admin.js          # Real-time Orders, .xlsx Excel export, Products, Reviews, Settings
├── images/                  # 18 branded Aaryogyawell images
├── firebase.json            # Firebase Hosting + Firestore config
├── .firebaserc              # Linked to Firebase project "aaryogya-wellness"
├── firestore.rules          # Production security rules
├── firestore.indexes.json   # Firestore composite indexes
├── .nojekyll                # Clean GitHub Pages static serving
└── .gitignore
```

## Security Architecture (`firestore.rules`)

- **`orders`**: Customers can ONLY create valid new orders (`status == 'New'`, valid phone/pincode/amount). **Nobody** on the internet can read, list, edit, or delete orders — **only the authenticated Admin** can.
- **`products`, `reviews`, `settings`**: Public read (so the customer page renders live data), **Admin-only write**.
- **`admins`**: Read by own UID/admin; write disabled from clients.

## One-Time Admin Login Setup (1 Minute)

1. Open [Firebase Authentication Console](https://console.firebase.google.com/project/aaryogya-wellness/authentication/providers).
2. Click **Get started → Email/Password → Enable → Save**.
3. Go to the **Users** tab → **Add user**:
   - Email: `arogyawell_pari@aaryogyawell.in` *(login using User ID: `arogyawell_pari`)*
   - Password: set a strong password in Firebase Console (never store passwords in Git).
4. Open `/admin/` and sign in!
5. Click **"Load Default Packs"** in the *Products* tab and **"Load Default 5 Reviews"** in the *Reviews* tab to seed your live database and start editing anytime.

> To authorize an additional staff email later, create their user in Firebase Auth and add a document in Firestore under `admins/{THEIR_UID}` (with any field, e.g., `{ role: "admin" }`).

## Live Excel (`.xlsx`) Export

Inside the Admin Panel → **Orders** tab:
- Click **📥 Download Excel (.xlsx)** to download the currently filtered orders as a real Microsoft Excel workbook.
- Click **Export All Excel** to download all orders across all dates/statuses.
- Includes Order ID, IST Order Received & Updated timestamps, Status, Customer Name, Phone, Full Address, City, State, Pincode, Product/Pack, Qty, Amount (INR), Payment Method, Free Gift, Courier, Tracking/AWB, Admin Notes, and UTM tags.

## Hosting (GitHub Pages OR Firebase Hosting)

### Option A: GitHub Pages
Push this repo to GitHub → **Settings → Pages → Deploy from branch `main` / `/ (root)`**.
- Customer URL: `https://YOUR_USERNAME.github.io/YOUR_REPO/`
- Admin URL: `https://YOUR_USERNAME.github.io/YOUR_REPO/admin/`

### Option B: Firebase Hosting
```bash
firebase deploy --only hosting
```
- Customer URL: `https://aaryogya-wellness.web.app/`
- Admin URL: `https://aaryogya-wellness.web.app/admin/`
