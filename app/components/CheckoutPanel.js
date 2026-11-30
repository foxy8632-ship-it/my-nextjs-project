"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateTime, formatMoney } from "@/lib/format";

export default function CheckoutPanel({ bookingId }) {
  const router = useRouter();
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/bookings/${bookingId}`).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load booking.");
      return data.booking;
    }).then(setBooking).catch((err) => setError(err.message));
  }, [bookingId]);

  async function payDemo() {
    setBusy(true);
    setError("");
    const response = await fetch(`/api/bookings/${bookingId}/demo-payment`, { method: "POST" });
    const data = await response.json();
    if (!response.ok) { setError(data.message || "Demo payment failed."); setBusy(false); return; }
    router.push(`/account/tickets?reference=${encodeURIComponent(data.booking.reference)}`);
  }

  if (error && !booking) return <div className="page-wrap"><div className="notice notice-error">{error}</div></div>;
  if (!booking) return <div className="page-wrap"><p className="muted">Loading checkout...</p></div>;

  return (
    <div className="page-wrap checkout-page">
      <div><p className="eyebrow">CHECKOUT</p><h1>Review your booking</h1><p className="muted">Your seat hold expires at {formatDateTime(booking.expires_at)}.</p></div>
      <div className="checkout-card">
        <div className="checkout-film"><div className="small-poster">{booking.movie_title?.slice(0, 1)}</div><div><strong>{booking.movie_title}</strong><span>{booking.cinema_name} · {booking.auditorium_name}</span><span>{formatDateTime(booking.start_at)}</span></div></div>
        <div className="checkout-seats"><span>Seats</span><strong>{booking.seats.map((seat) => `${seat.row_label}${seat.seat_number}`).join(", ")}</strong></div>
        <div className="summary-total"><span>Total</span><strong>{formatMoney(booking.total_amount)}</strong></div>
        {error && <div className="notice notice-error">{error}</div>}
        {booking.status === "paid" || booking.status === "checked_in" ? <div className="notice notice-success">Payment recorded. Your ticket is ready.</div> : <><button className="button button-wide" onClick={payDemo} disabled={busy || booking.status !== "pending"}>{busy ? "Completing..." : "Pay now (demo)"}</button><p className="fine-print">Demo checkout only. No card details are requested or stored.</p></>}
        <Link className="back-link centered" href="/movies">Return to movies</Link>
      </div>
    </div>
  );
}
