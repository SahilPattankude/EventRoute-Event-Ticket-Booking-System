# Application Screenshots (Pending Capture)

Live browser screenshots are currently **pending** because Supabase credentials (`backend/.env`) and a running PostgreSQL instance are required to start the backend API and seed realistic demo events (`npm run seed:demo`).

Once `backend/.env` is configured and both servers (`backend` on `:5000`, `frontend` on `:5173`) are running, capture actual screenshots for each of the following views and save them in this directory:

1. `01-login.png` — Login page
2. `02-register.png` — Registration page
3. `03-events-dashboard.png` — Upcoming events dashboard (populated via `npm run seed:demo`)
4. `04-search-and-filters.png` — Filtered search results
5. `05-booking-dialog.png` — Booking confirmation dialog with live INR total
6. `06-my-bookings.png` — My Bookings page showing confirmed and cancelled status badges
7. `07-admin-dashboard.png` — Admin dashboard listing upcoming and past events
8. `08-admin-create-edit-event.png` — Event creation / editing form
9. `09-mobile-layout.png` — Responsive mobile viewport (`375px` width)
