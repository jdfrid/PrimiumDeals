# Premium Deals - eBay Luxury Deals Platform

אתר דילים יוקרתיים מאיביי עם מערכת ניהול מלאה.

## 🚀 הרצה מהירה

### 1. התקנת תלויות

```bash
cd ebay-deals

# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. הפעלה בסביבת פיתוח

פתח 2 טרמינלים:

**טרמינל 1 - Backend:**
```bash
cd ebay-deals/backend
npm run dev
```

**טרמינל 2 - Frontend:**
```bash
cd ebay-deals/frontend
npm run dev
```

### 3. גישה לאתר

- **אתר ציבורי:** http://localhost:5173
- **פאנל ניהול:** http://localhost:5173/admin
- **API:** http://localhost:3001/api

אין חשבון אדמין מובנה. המשתמש הראשון נוצר רק אם אין אף אדמין, ורק מתוך `ADMIN_EMAIL` ו-`ADMIN_PASSWORD` (לפחות 8 תווים). אחרי שיש אדמין, הסיסמה לא מתאפסת בהפעלה.

---

## 📦 Deployment לשרת

### אופציה 1: Docker (מומלץ)

```bash
# העתק את קובץ הסביבה
cp .env.example .env
# ערוך את .env עם הערכים הנכונים

# הרץ עם Docker
docker-compose up -d --build
```

### אופציה 2: הרצה ידנית

```bash
# Build frontend
cd frontend && npm run build

# Start production server
cd ../backend && npm start
```

האתר יהיה זמין בפורט 3001.

---

## 🔧 הגדרות

ערוך את קובץ `.env` בתיקיית backend:

```env
PORT=3001
JWT_SECRET=replace-with-a-long-random-string

# eBay API — set these in the host environment, never commit real keys
EBAY_APP_ID=
EBAY_DEV_ID=
EBAY_CERT_ID=
# EBAY_CLIENT_SECRET is accepted as an alias of EBAY_CERT_ID
EBAY_CAMPAIGN_ID=
EBAY_TOKEN=

# Amazon Associates US public store ID. Unset defaults to dealsluxy-20. Set empty to disable Amazon links.
AMAZON_ASSOCIATE_TAG=dealsluxy-20

# AliExpress Affiliates API (optional). Leave unset and eBay keeps working.
ALIEXPRESS_APP_KEY=
ALIEXPRESS_APP_SECRET=
ALIEXPRESS_TRACKING_ID=default

# First admin only (used when the database has no admin user)
ADMIN_EMAIL=
ADMIN_PASSWORD=
```

### Render

Set these on the web service (see `render.yaml`). Values marked required must be present or admin login / eBay import will not work:

| Variable | Required | Purpose |
| --- | --- | --- |
| `JWT_SECRET` | yes | Signs admin session tokens |
| `ADMIN_EMAIL` | yes, until an admin exists | Email of the first admin |
| `ADMIN_PASSWORD` | yes, until an admin exists | Password of the first admin (min 8 characters). Ignored once any admin exists |
| `EBAY_APP_ID` | yes, for imports | eBay application Client ID |
| `EBAY_CERT_ID` or `EBAY_CLIENT_SECRET` | yes, for imports | eBay application Client Secret |
| `EBAY_CAMPAIGN_ID` | yes, for affiliate links | eBay Partner Network campaign id |
| `AMAZON_ASSOCIATE_TAG` | no | Amazon Associates US store ID. Defaults to `dealsluxy-20`. Set empty to hide Amazon outbound links |
| `EBAY_DEV_ID` | no | eBay Dev ID, if you use it |
| `DATA_DIR` | recommended | Persistent disk path so `deals.db` survives redeploys |
| `TELEGRAM_BOT_TOKEN` | no | Telegram auto-post |
| `TELEGRAM_CHANNEL_ID` | no | Default Telegram channel |
| `ALIEXPRESS_APP_KEY` | no | AliExpress Open Platform app key. Imports are skipped when this or the secret is missing |
| `ALIEXPRESS_APP_SECRET` | no | AliExpress app secret. Never commit it |
| `ALIEXPRESS_TRACKING_ID` | no | Affiliate tracking id. Defaults to `default` |
| `CJ_API_TOKEN` | no | CJ Affiliate personal access token. Imports are skipped when missing. Never commit it |
| `CJ_COMPANY_ID` | no | CJ company id. Defaults to `7818884` |
| `CJ_PROPERTY_ID` | no | CJ property / PID used for `linkCode`. Defaults to `101961042` |
| `CJ_ASHFORD_ADVERTISER_ID` | no | Ashford advertiser id. Defaults to `2173013` |
| `CJ_PARTNER_IDS` | no | Optional comma-separated CJ advertiser ids. Defaults to the Ashford advertiser id |

Rotate any credential that was previously committed to this repository, then update the Render values. This app does not reset an existing admin password on startup.

---

## 📋 תכונות

### אתר ציבורי
- ✅ עיצוב יוקרתי כהה עם זהב
- ✅ תצוגת דילים עם הנחה 30%+
- ✅ סינון לפי קטגוריה
- ✅ מיון לפי הנחה/מחיר/חדש
- ✅ קישורים עם affiliate לאיביי

### פאנל ניהול
- ✅ ניהול משתמשים והרשאות
- ✅ ניהול דילים
- ✅ ניהול קטגוריות
- ✅ כללי שאילתות אוטומטיות
- ✅ הפעלה ידנית של שאילתות
- ✅ לוגים של שאילתות

### אינטגרציה עם eBay
- ✅ חיפוש אוטומטי לפי מילות מפתח
- ✅ סינון לפי טווח מחירים ($500-$1000)
- ✅ סינון לפי אחוז הנחה
- ✅ תזמון שאילתות (כל 24 שעות)
- ✅ Campaign ID לעמלות שותפים

---

## 🌐 Git & Hosting

### העלאה ל-Git

```bash
cd ebay-deals
git init
git add .
git commit -m "Initial commit - Premium Deals Platform"
git remote add origin https://github.com/YOUR_USERNAME/ebay-deals.git
git push -u origin main
```

### אפשרויות Hosting מומלצות

1. **Railway.app** - פשוט ומהיר
2. **Render.com** - חינמי לפרויקטים קטנים
3. **DigitalOcean App Platform**
4. **VPS עם Docker**

---

Built with ❤️ for luxury deal hunters


