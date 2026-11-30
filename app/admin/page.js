"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { fetch("/api/admin/summary").then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.message); return d.summary; }).then(setSummary).catch((e) => setError(e.message)); }, []);
  const cards = [["Users", "users"], ["Cinemas", "cinemas"], ["Published movies", "movies"], ["Upcoming bookings", "bookings"]];
  return <div className="admin-page"><div className="admin-page-heading"><div><p className="eyebrow">OVERVIEW</p><h1>Dashboard</h1></div><span className="muted">Manage your cinema booking website</span></div>{error && <div className="notice notice-error">{error}</div>}<div className="admin-stat-grid">{cards.map(([label, key], index) => <article className={`admin-stat stat-${index}`} key={key}><span>{label}</span><strong>{summary ? summary[key] : "—"}</strong><small>Current records</small></article>)}</div><section className="admin-shortcuts"><h2>Manage your website</h2><div className="shortcut-grid"><Link href="/admin/movies"><strong>Movies</strong><span>Publish films, posters and details</span></Link><Link href="/admin/cinemas"><strong>Cinemas</strong><span>Set up locations and screens</span></Link><Link href="/admin/showtimes"><strong>Showtimes</strong><span>Schedule screenings and seat prices</span></Link><Link href="/admin/bookings"><strong>Bookings</strong><span>Review ticket and payment records</span></Link><Link href="/admin/users"><strong>Users and roles</strong><span>Assign Customer, Staff or Admin</span></Link></div></section></div>;
}
