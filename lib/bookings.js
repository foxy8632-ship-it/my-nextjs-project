export async function releaseExpiredHolds(executor) {
  await executor.execute("UPDATE bookings SET status = 'expired' WHERE status = 'pending' AND expires_at <= NOW()");
  await executor.execute(`UPDATE showtime_seats SET status = 'available', hold_booking_id = NULL, hold_expires_at = NULL
    WHERE status = 'held' AND hold_expires_at <= NOW()`);
}
