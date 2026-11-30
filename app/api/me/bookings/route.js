import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { releaseExpiredHolds } from "@/lib/bookings";
import { getBookingCancellationHours } from "@/lib/booking-policy";

export async function GET(request) {
  const { user, error } = await requirePermission(request, "booking:read-own");
  if (error) return error;
  await releaseExpiredHolds(pool);
  const [bookings] = await pool.execute(`SELECT b.id, b.reference, b.status, b.total_amount, b.created_at,
      s.start_at, (s.start_at <= NOW()) AS is_past, TIMESTAMPDIFF(SECOND, NOW(), s.start_at) AS seconds_until_show,
      EXISTS(SELECT 1 FROM reviews r WHERE r.booking_id = b.id) AS reviewed,
      m.title AS movie_title, c.name AS cinema_name, a.name AS auditorium_name
    FROM bookings b JOIN showtimes s ON s.id = b.showtime_id JOIN movies m ON m.id = s.movie_id
    JOIN cinemas c ON c.id = s.cinema_id JOIN auditoriums a ON a.id = s.auditorium_id
    WHERE b.user_id = ? ORDER BY s.start_at DESC`, [user.id]);
  for (const booking of bookings) {
    const [seats] = await pool.execute(`SELECT ss.row_label, ss.seat_number, ss.category FROM booking_seats bs
      JOIN showtime_seats ss ON ss.id = bs.seat_id WHERE bs.booking_id = ? ORDER BY ss.row_label, ss.seat_number`, [booking.id]);
    booking.seats = seats;
    booking.is_past = Number(booking.is_past) === 1;
    booking.reviewed = Number(booking.reviewed) === 1;
    booking.can_cancel = ["pending", "paid"].includes(booking.status)
      && Number(booking.seconds_until_show) >= getBookingCancellationHours() * 3600;
  }
  return NextResponse.json({ bookings });
}
