import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { releaseExpiredHolds } from "@/lib/bookings";

export async function GET(request) {
  const { error } = await requirePermission(request, "*");
  if (error) return error;
  await releaseExpiredHolds(pool);
  const [[users], [cinemas], [movies], [bookings]] = await Promise.all([
    pool.execute("SELECT COUNT(*) AS n FROM users"),
    pool.execute("SELECT COUNT(*) AS n FROM cinemas WHERE status = 'active'"),
    pool.execute("SELECT COUNT(*) AS n FROM movies WHERE status = 'published'"),
    pool.execute(`SELECT COUNT(*) AS n FROM bookings b JOIN showtimes s ON s.id = b.showtime_id
      WHERE s.start_at > NOW() AND (b.status = 'paid' OR (b.status = 'pending' AND b.expires_at > NOW()))`),
  ]);
  return NextResponse.json({ summary: { users: users[0].n, cinemas: cinemas[0].n, movies: movies[0].n, bookings: bookings[0].n } });
}
