import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { pool } from "@/lib/db";

export async function GET(request) {
  const { user, error } = await requirePermission(request, "report:read-shift");
  if (error) return error;
  if (!user.assigned_cinema_id) return NextResponse.json({ message: "Ask an Admin to assign your cinema." }, { status: 403 });
  const [[sales]] = await pool.execute(`SELECT COUNT(DISTINCT b.id) AS bookings, COALESCE(SUM(p.amount), 0) AS amount
    FROM bookings b JOIN showtimes s ON s.id = b.showtime_id LEFT JOIN payments p ON p.booking_id = b.id AND p.status = 'paid'
    WHERE b.created_by_user_id = ? AND s.cinema_id = ? AND DATE(b.created_at) = CURDATE()`, [user.id, user.assigned_cinema_id]);
  return NextResponse.json({ summary: sales });
}
