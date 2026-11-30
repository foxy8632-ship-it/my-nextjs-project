import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { jsonError } from "@/lib/http";

export async function POST(request, context) {
  const { user, error } = await requirePermission(request, "payment:create-own");
  if (error) return error;
  const { id } = await context.params;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(`SELECT b.*, (b.expires_at > NOW()) AS hold_valid,
      (s.start_at > NOW() AND s.status = 'scheduled') AS showtime_valid
      FROM bookings b JOIN showtimes s ON s.id = b.showtime_id WHERE b.id = ? FOR UPDATE`, [id]);
    const booking = rows[0];
    if (!booking || String(booking.user_id) !== String(user.id)) { await connection.rollback(); return jsonError("Booking not found.", 404); }
    if (booking.status !== "pending" || !booking.expires_at || Number(booking.hold_valid) !== 1 || Number(booking.showtime_valid) !== 1) {
      if (booking.status === "pending") {
        await connection.execute("UPDATE bookings SET status = 'expired' WHERE id = ?", [id]);
        await connection.execute("UPDATE showtime_seats SET status = 'available', hold_booking_id = NULL, hold_expires_at = NULL WHERE hold_booking_id = ?", [id]);
      }
      await connection.commit();
      return jsonError("This seat hold expired. Start a new booking.", 409);
    }
    const [seats] = await connection.execute("SELECT id FROM showtime_seats WHERE hold_booking_id = ? AND status = 'held' FOR UPDATE", [id]);
    const [wanted] = await connection.execute("SELECT COUNT(*) AS n FROM booking_seats WHERE booking_id = ?", [id]);
    if (seats.length !== Number(wanted[0].n)) { await connection.rollback(); return jsonError("Seat hold is no longer valid.", 409); }
    await connection.execute("UPDATE bookings SET status = 'paid' WHERE id = ?", [id]);
    await connection.execute("UPDATE showtime_seats SET status = 'booked', hold_booking_id = NULL, hold_expires_at = NULL WHERE hold_booking_id = ?", [id]);
    await connection.execute(`INSERT INTO payments (booking_id, provider, status, amount, transaction_ref)
      VALUES (?, 'demo', 'paid', ?, ?) ON DUPLICATE KEY UPDATE status = 'paid', amount = VALUES(amount)`, [id, booking.total_amount, `DEMO-${booking.reference}`]);
    await writeAudit(connection, user.id, "payment.demo_paid", "booking", id, { amount: booking.total_amount });
    await connection.commit();
    return NextResponse.json({ booking: { id: booking.id, reference: booking.reference, status: "paid" } });
  } catch { await connection.rollback(); return jsonError("Could not complete the demo payment.", 500); }
  finally { connection.release(); }
}
