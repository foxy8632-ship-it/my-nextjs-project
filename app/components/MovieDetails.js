"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatMoney } from "@/lib/format";
import { posterCropStyle } from "@/lib/poster-crop";
import { getScreenPreset } from "@/lib/screen-presets";
import CinemaPhoto from "@/app/components/CinemaPhoto";

function showDate(value) {
  if (value instanceof Date) return value;
  return new Date(String(value || "").replace(" ", "T"));
}

function dateKey(value) {
  const date = showDate(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatShowTime(value) {
  const date = showDate(value);
  return Number.isNaN(date.getTime()) ? "Time TBA" : date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatShowDay(value, options) {
  const date = showDate(value);
  return Number.isNaN(date.getTime()) ? "TBA" : date.toLocaleDateString([], options);
}

export default function MovieDetails({ movieId }) {
  const [movie, setMovie] = useState(null);
  const [shows, setShows] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState("");
  const [posterFailed, setPosterFailed] = useState(false);
  const [selectedDay, setSelectedDay] = useState("");
  const [cinemaSearch, setCinemaSearch] = useState("");
  const [selectedScreenId, setSelectedScreenId] = useState("");
  const dayRail = useRef(null);

  const showDays = useMemo(() => {
    const uniqueDays = new Map();
    for (const show of shows) {
      const key = dateKey(show.start_at);
      if (key && !uniqueDays.has(key)) uniqueDays.set(key, show.start_at);
    }
    return [...uniqueDays.entries()].map(([key, startAt]) => ({ key, startAt }));
  }, [shows]);
  const activeDay = showDays.some((day) => day.key === selectedDay) ? selectedDay : showDays[0]?.key || "";
  const dayShows = shows.filter((show) => dateKey(show.start_at) === activeDay);
  const screenOptions = [...new Map(shows.map((show) => [String(show.auditorium_id), {
    id: String(show.auditorium_id), name: show.auditorium_name, cinemaName: show.cinema_name,
  }])).values()].sort((a, b) => `${a.cinemaName} ${a.name}`.localeCompare(`${b.cinemaName} ${b.name}`));
  const searchText = cinemaSearch.trim().toLocaleLowerCase();
  const filteredDayShows = dayShows.filter((show) => {
    const matchesCinema = !searchText || `${show.cinema_name} ${show.city}`.toLocaleLowerCase().includes(searchText);
    const matchesScreen = !selectedScreenId || String(show.auditorium_id) === selectedScreenId;
    return matchesCinema && matchesScreen;
  });
  const cinemaGroups = [...filteredDayShows.reduce((groups, show) => {
    const key = `${show.cinema_id}|${show.auditorium_id}`;
    if (!groups.has(key)) groups.set(key, { key, cinemaName: show.cinema_name, city: show.city, auditorium: show.auditorium_name, screenType: show.screen_type, photo: show.cinema_photo_url, shows: [] });
    groups.get(key).shows.push(show);
    return groups;
  }, new Map()).values()];

  useEffect(() => {
    setCinemaSearch("");
    setSelectedScreenId("");
    Promise.all([
      fetch(`/api/movies/${movieId}`).then((r) => r.json().then((d) => { if (!r.ok) throw new Error(d.message); return d.movie; })),
      fetch(`/api/movies/${movieId}/showtimes`).then((r) => r.json().then((d) => { if (!r.ok) throw new Error(d.message); return d.showtimes; })),
      fetch(`/api/movies/${movieId}/reviews`).then((r) => r.json()).then((d) => d.reviews || []).catch(() => []),
    ]).then(([movieData, showData, reviewData]) => { setMovie(movieData); setShows(showData); setSelectedDay(showData[0] ? dateKey(showData[0].start_at) : ""); setReviews(reviewData); setPosterFailed(false); })
      .catch((err) => setError(err.message || "Could not load this movie."));
  }, [movieId]);

  if (error) return <div className="page-wrap"><div className="notice notice-error">{error}</div><Link className="text-link" href="/movies">Back to movies</Link></div>;
  if (!movie) return <div className="page-wrap"><p className="muted">Loading movie...</p></div>;

  return (
    <div className="page-wrap movie-detail-page">
      <Link className="back-link" href="/movies">← All movies</Link>
      <div className="movie-detail-grid">
        <div className="detail-poster">{movie.poster_url && !posterFailed ? <img src={movie.poster_url} alt={`${movie.title} poster`} style={posterCropStyle(movie)} onError={() => setPosterFailed(true)} /> : <span>{movie.title.slice(0, 1)}</span>}</div>
        <div className="detail-copy">
          <p className="eyebrow">{movie.release_status === "now_showing" ? "NOW SHOWING" : "COMING SOON"}</p>
          <h1>{movie.title}</h1>
          <p className="detail-meta">{[movie.genre, movie.language, movie.runtime_minutes ? `${movie.runtime_minutes} min` : null, movie.age_rating].filter(Boolean).join(" · ")}</p>
          <section className="movie-description"><p className="eyebrow">DESCRIPTION</p><p className="synopsis">{movie.synopsis || "Movie details will be added by the cinema team."}</p></section>
          {movie.trailer_url && <a className="text-link" href={movie.trailer_url} target="_blank" rel="noreferrer">Watch trailer ↗</a>}
          <section className="showtimes-block">
            <ol className="booking-stepper" aria-label="Booking progress">
              <li className="current" aria-current="step"><span>1</span><strong>Select Showtime</strong></li>
              <li><span>2</span><strong>Select Seats</strong></li>
              <li><span>3</span><strong>Buy</strong></li>
            </ol>
            {shows.length > 0 && <div className="show-date-toolbar">
              <button className="date-nav-button" type="button" aria-label="Previous available date" disabled={showDays.findIndex((day) => day.key === activeDay) <= 0} onClick={() => {
                const index = showDays.findIndex((day) => day.key === activeDay);
                const nextDay = showDays[index - 1];
                if (nextDay) { setSelectedDay(nextDay.key); dayRail.current?.querySelector(`[data-day="${nextDay.key}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" }); }
              }}>‹</button>
              <div className="show-date-rail" ref={dayRail} aria-label="Available dates">
                {showDays.map((day) => <button className={`show-date-button ${day.key === activeDay ? "active" : ""}`} data-day={day.key} type="button" key={day.key} aria-pressed={day.key === activeDay} onClick={() => setSelectedDay(day.key)}>
                  <span>{formatShowDay(day.startAt, { weekday: "short" })}</span><strong>{formatShowDay(day.startAt, { day: "2-digit" })}</strong><small>{formatShowDay(day.startAt, { month: "short" })}</small>
                </button>)}
              </div>
              <button className="date-nav-button" type="button" aria-label="Next available date" disabled={showDays.findIndex((day) => day.key === activeDay) >= showDays.length - 1} onClick={() => {
                const index = showDays.findIndex((day) => day.key === activeDay);
                const nextDay = showDays[index + 1];
                if (nextDay) { setSelectedDay(nextDay.key); dayRail.current?.querySelector(`[data-day="${nextDay.key}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" }); }
              }}>›</button>
            </div>}
            <div className="section-heading compact showtime-heading"><div><p className="eyebrow">PLAN YOUR VISIT</p><h2>Choose a showtime</h2><p className="showtime-subtitle">Pick a date, then choose a screening time.</p></div></div>
            {shows.length ? <>
              <div className="showtime-date-label">Screenings on {formatShowDay(showDays.find((day) => day.key === activeDay)?.startAt, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</div>
              <div className="showtime-filters">
                <label className="showtime-filter-field">Search cinema<input type="search" placeholder="Type a cinema or city" value={cinemaSearch} onChange={(event) => setCinemaSearch(event.target.value)} /></label>
                <label className="showtime-filter-field">Choose screen<select value={selectedScreenId} onChange={(event) => setSelectedScreenId(event.target.value)}><option value="">All screens</option>{screenOptions.map((screen) => <option key={screen.id} value={screen.id}>{screen.cinemaName} · {screen.name}</option>)}</select></label>
                {(cinemaSearch || selectedScreenId) && <button type="button" className="showtime-filter-clear" onClick={() => { setCinemaSearch(""); setSelectedScreenId(""); }}>Clear filters</button>}
              </div>
              {cinemaGroups.length ? <div className="showtime-list">
                {cinemaGroups.map((group) => <article className="showtime-card" key={group.key}>
                  <div className="showtime-location"><CinemaPhoto url={group.photo} alt="" className="showtime-cinema-photo" /><div className="showtime-location-copy"><strong>{group.cinemaName}</strong><span>{group.city} · {group.auditorium}</span><small className="screen-type-tag">{getScreenPreset(group.screenType, group.auditorium).label}</small></div></div>
                  <div className="showtime-choices"><span className="showtime-choices-label">Available times</span><div className="showtime-time-grid">{group.shows.map((show) => <Link className="showtime-time-button" href={`/book/${show.id}`} key={show.id} aria-label={`${formatShowTime(show.start_at)} at ${group.cinemaName}, from ${formatMoney(show.min_price)}`}><strong>{formatShowTime(show.start_at)}</strong><small>From {formatMoney(show.min_price)}</small></Link>)}</div></div>
                </article>)}
              </div> : <div className="empty-state compact-empty"><strong>No screenings match those filters.</strong><span>Try a different cinema or screen.</span></div>}
            </> : <div className="empty-state compact-empty"><strong>No showtimes are available.</strong><span>Check back after the cinema publishes a schedule.</span></div>}
          </section>
        </div>
      </div>
      <section className="public-reviews"><div className="section-heading"><div><p className="eyebrow">GUEST RATINGS</p><h2>Reviews</h2></div></div>{reviews.length ? <div className="review-grid">{reviews.map((review, index) => <article className="review-card" key={`${review.fullname}-${index}`}><div><strong>{review.fullname}</strong><span>{"★".repeat(review.stars)}{"☆".repeat(5 - review.stars)}</span></div><p>{review.comment || "Rated this movie."}</p></article>)}</div> : <p className="muted">No reviews yet. Book a show and share your thoughts after watching.</p>}</section>
    </div>
  );
}
