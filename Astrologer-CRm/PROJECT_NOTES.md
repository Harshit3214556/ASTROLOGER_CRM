

## `PROJECT_NOTES.md`

# Project Notes — AstroLeads CRM

## Tech Stack

| Layer | Technology | Reason |
|-------|-----------|--------|
| Runtime | Node.js | Fast, lightweight JS runtime |
| Framework | Express.js | Minimal, flexible REST API framework |
| Auth | JWT + bcryptjs | Stateless auth; passwords hashed |
| Storage | JSON files | Zero-dependency persistence for prototype |
| Frontend | Vanilla JS + HTML/CSS | No build step; fast iteration |

> Note: The architecture follows the **MERN spirit** (server-side Node/Express,
> JSON-based persistence instead of MongoDB for simplicity, same REST API
> contracts that would be identical with a real MongoDB setup).

---

## Architecture
Browser (SPA)
│
│ HTTP/REST (fetch API + JWT Bearer token)
▼
Express Server (index.js)
│
├── /api/auth/* → bcrypt password check → JWT issue
├── /api/leads/* → JWT verify middleware → CRUD
└── /api/dashboard → Aggregate stats from leads.json
│
├── users.json (write-through JSON store)
└── leads.json (write-through JSON store)


**Auth flow:**
1. POST /register → hash password → save user → return JWT
2. POST /login → find user → verify password → return JWT
3. Every protected route reads `Authorization: Bearer <token>` header

---

## Assumptions

1. Single deployment, single server — no clustering needed
2. JSON file storage is acceptable for demo/assignment scope
3. Each astrologer manages only their own leads (no team/sharing)
4. No email verification needed for registration
5. Frontend served as static files — no SSR required
6. Birth chart details are informational; no computation/chart rendering done
7. Phone number format not strictly validated (international use)

---

## Future Improvements

### Short Term
- [ ] Switch to MongoDB Atlas for real persistence
- [ ] Add pagination for leads table (large datasets)
- [ ] Export leads to CSV/Excel
- [ ] Reminder/follow-up scheduling with date pickers

### Medium Term
- [ ] Kundli/birth chart auto-generation integration (astrology API)
- [ ] WhatsApp/SMS follow-up integration
- [ ] Role-based access (admin + junior astrologer)
- [ ] Analytics charts (Recharts / Chart.js)

### Long Term
- [ ] Mobile app (React Native) using same REST API
- [ ] AI-powered lead scoring based on interaction history
- [ ] Payment tracking for consultation fees
- [ ] Client self-service portal for booking

---

## Known Limitations

- JSON file storage will not scale beyond ~10,000 records
- No rate limiting on auth endpoints
- No refresh token — JWT expires after 7 days
- No file/image upload for client documents