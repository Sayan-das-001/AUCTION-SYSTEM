# TECHNO PREMIER LEAGUE — Auction App

Full-stack real-time football player auction app. Configurable teams (6/7/8),
configurable squad size (6/7/8), equal purse per team, live server-authoritative
bidding with a countdown timer, admin control panel, mobile-first captain
bidding screen, and a big-screen public display.

## Stack
- Backend: Node.js, Express, Socket.io, MongoDB (Mongoose), JWT auth
- Frontend: React (Vite), Tailwind CSS, Socket.io-client, React Router

## 1. Prerequisites
- Node.js 18+
- MongoDB running locally (or a free MongoDB Atlas cluster)

## 2. Backend setup

```bash
cd backend
cp .env.example .env
# edit .env: set MONGO_URI, JWT_SECRET, ADMIN_USERNAME, ADMIN_PASSWORD
npm install
npm run seed:admin     # creates the admin login from .env
npm run dev            # starts on http://localhost:5000
```

## 3. Frontend setup

```bash
cd frontend
npm install
npm run dev             # starts on http://localhost:5173
```

If you want captains to bid from their own phones over the college wifi,
find your laptop's local IP (e.g. `192.168.1.x`) and:
- create `frontend/.env` with `VITE_API_BASE=http://192.168.1.x:5000`
- open `http://192.168.1.x:5173/login` on their phones (same wifi network)
- also update backend `.env` `CORS_ORIGIN` to match, or set it to `*` for the event

## 4. Event day flow

1. Admin logs in at `/login` → Admin tab.
2. **Config tab**: set number of teams, max squad size, purse per team, timer length. Save.
3. **Teams tab**: add each team with captain name + a simple username/password you assign them. Share these credentials with each captain beforehand.
4. **Players tab**: add every registered player (name, year, position, base price you set manually, and photo). You can add players from the Google Form responses one by one, or extend the `/api/players/bulk` endpoint with a CSV parser if the pool is large.
5. **Live Auction tab**: pick a player from the dropdown → "Start Bidding". This locks the config and goes live. Captains on their phones now see the player and can tap +1/+5/+10 or type a custom bid. Every valid bid resets the countdown. When time runs out, the server automatically finalizes the sale, deducts the purse, and adds the player to that team's squad.
6. Use Pause/Resume/Force Sell/Skip as needed for disputes or a stuck round.
7. After each sale, click "Next Player" to clear the stage and pick the next one.
8. Project `/display` on a projector/TV for the room to watch live (open it on a laptop logged into any account first).
9. When done, export results via `GET /api/results/csv` (add a button/link in the admin UI, or just hit the URL directly with your browser while logged in — you'll need to pass the JWT, so easiest is to add a quick "Download CSV" link later, or view `/api/results` JSON directly).

## Notes on the architecture
- All purse deductions and squad updates happen **only** inside `finalizeSale()` on the server, triggered by the server's own timer — never by a client message. This prevents anyone from spoofing a win or manipulating the countdown from their phone's browser.
- `AuctionConfig` is locked (`isLocked: true`) automatically the moment the first player is put up for auction, so team count / squad size / purse can't be changed mid-event and corrupt the numbers.
- Photos are stored on local disk under `backend/uploads/players` and served statically — fine for a single-event local deployment; swap for S3/Cloudinary if you need it to survive server restarts in production.
