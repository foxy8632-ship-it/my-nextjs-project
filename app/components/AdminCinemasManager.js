"use client";

import { useEffect, useRef, useState } from "react";
import { readApiResponse } from "@/lib/api-response";
import CinemaPhoto from "@/app/components/CinemaPhoto";
import { SCREEN_PRESETS, getScreenPreset, inferScreenType } from "@/lib/screen-presets";

const EMPTY = { name: "", city: "", address: "", photo_url: "" };
const DEFAULT_SCREENS = SCREEN_PRESETS.filter((preset) => preset.id !== "custom").map((preset, index) => ({
  localKey: `new-${index}`,
  name: preset.label,
  screenType: preset.id,
  status: "active",
}));
const FIRST_SCREEN = DEFAULT_SCREENS;

export default function AdminCinemasManager() {
  const [cinemas, setCinemas] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editId, setEditId] = useState(null);
  const [auditoriums, setAuditoriums] = useState(FIRST_SCREEN);
  const [nextScreenKey, setNextScreenKey] = useState(1);
  const [orderingId, setOrderingId] = useState(null);
  const [draggingId, setDraggingId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);
  const dragState = useRef(null);
  const [failedPhotoUrl, setFailedPhotoUrl] = useState("");
  const photoUrl = form.photo_url.trim();
  const photoPreviewError = failedPhotoUrl === photoUrl;

  async function load() {
    const response = await fetch("/api/admin/cinemas");
    const data = await readApiResponse(response, "Could not load cinemas.");
    setCinemas(data.cinemas);
  }

  useEffect(() => { load().catch((err) => setError(err.message)); }, []);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    const isEdit = Boolean(editId);
    const currentStatus = cinemas.find((cinema) => String(cinema.id) === String(editId))?.status || "active";
    const payload = {
      ...form,
      ...(isEdit ? { status: currentStatus } : {}),
      auditoriums: auditoriums.map(({ id, name, screenType, status }) => ({ id: id ?? null, name, screen_type: screenType || inferScreenType(name), status })),
    };
    try {
      const response = await fetch(isEdit ? `/api/admin/cinemas/${editId}` : "/api/admin/cinemas", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await readApiResponse(response, "Could not save cinema.");
      setMessage(isEdit ? "Cinema and screens updated." : "Cinema and screens created.");
      setEditId(null);
      setForm(EMPTY);
      setAuditoriums(FIRST_SCREEN);
      setNextScreenKey(1);
      setFailedPhotoUrl("");
      await load();
    } catch (err) { setError(err.message); }
  }

  async function toggleStatus(cinema) {
    const next = cinema.status === "active" ? "inactive" : "active";
    if (next === "inactive" && !window.confirm("Deactivate this cinema? It must have no upcoming showtimes.")) return;
    try {
      const response = await fetch(`/api/admin/cinemas/${cinema.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: cinema.name, city: cinema.city, address: cinema.address, photo_url: cinema.photo_url || "", status: next }),
      });
      await readApiResponse(response, "Could not update cinema.");
      setError("");
      setMessage(`Cinema ${next}.`);
      await load();
    } catch (err) { setError(err.message); }
  }

  function addScreen() {
    const localKey = `new-${nextScreenKey}`;
    setAuditoriums((current) => [...current, { localKey, name: `Screen ${current.length + 1}`, screenType: "custom", status: "active" }]);
    setNextScreenKey((current) => current + 1);
  }

  function addMissingPresets() {
    const existingTypes = new Set(auditoriums.map((screen) => screen.screenType || inferScreenType(screen.name)));
    const missing = SCREEN_PRESETS.filter((preset) => preset.id !== "custom" && !existingTypes.has(preset.id));
    if (!missing.length) return;
    setAuditoriums((current) => [...current, ...missing.map((preset, index) => ({
      localKey: `preset-${nextScreenKey + index}`,
      name: preset.label,
      screenType: preset.id,
      status: "active",
    }))]);
    setNextScreenKey((current) => current + missing.length);
  }

  function updateScreenType(screen, screenType) {
    const nextPreset = getScreenPreset(screenType);
    const currentPreset = getScreenPreset(screen.screenType, screen.name);
    const usePresetName = screen.name === currentPreset.label || /^Screen \d+$/.test(screen.name);
    setAuditoriums((current) => current.map((item) => item.localKey === screen.localKey
      ? { ...item, screenType, ...(usePresetName ? { name: nextPreset.label } : {}) }
      : item));
  }

  function removeScreen(screen) {
    if (screen.id) {
      setAuditoriums((current) => current.map((item) => item.localKey === screen.localKey ? { ...item, status: "inactive" } : item));
    } else {
      setAuditoriums((current) => current.filter((item) => item.localKey !== screen.localKey));
    }
  }

  function restoreScreen(screen) {
    setAuditoriums((current) => current.map((item) => item.localKey === screen.localKey ? { ...item, status: "active" } : item));
  }

  function edit(cinema) {
    setEditId(cinema.id);
    setForm({ name: cinema.name, city: cinema.city, address: cinema.address || "", photo_url: cinema.photo_url || "" });
    setAuditoriums((cinema.auditoriums || []).map((auditorium) => ({
      ...auditorium,
      screenType: auditorium.screen_type || inferScreenType(auditorium.name),
      localKey: `auditorium-${auditorium.id}`,
    })));
    setNextScreenKey(1);
    setFailedPhotoUrl("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditId(null);
    setForm(EMPTY);
    setAuditoriums(FIRST_SCREEN);
    setNextScreenKey(1);
    setFailedPhotoUrl("");
  }

  async function reorder(source, target) {
    if (String(source.id) === String(target.id)) return;
    const cinemaIds = cinemas.map((cinema) => String(cinema.id));
    const sourceIndex = cinemaIds.indexOf(String(source.id));
    const targetIndex = cinemaIds.indexOf(String(target.id));
    if (sourceIndex < 0 || targetIndex < 0) return;
    const [draggedId] = cinemaIds.splice(sourceIndex, 1);
    cinemaIds.splice(targetIndex, 0, draggedId);
    setError("");
    setMessage("");
    setOrderingId(String(source.id));
    try {
      const response = await fetch("/api/admin/cinemas/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cinemaIds }),
      });
      await readApiResponse(response, "Could not save cinema order.");
      await load();
      setMessage("Cinema order updated.");
    } catch (err) { setError(err.message); }
    finally { setOrderingId(null); }
  }

  function dragTargetAt(event) {
    const row = document.elementFromPoint(event.clientX, event.clientY)?.closest("tr[data-cinema-id]");
    return row ? cinemas.find((cinema) => String(cinema.id) === row.dataset.cinemaId) || null : null;
  }

  function startDrag(event, cinema) {
    if (orderingId !== null || event.button !== 0) return;
    event.preventDefault();
    dragState.current = { cinemaId: String(cinema.id) };
    setDraggingId(String(cinema.id));
    setDragOverId(String(cinema.id));
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function updateDragTarget(event, cinema) {
    if (!dragState.current || dragState.current.cinemaId !== String(cinema.id)) return;
    event.preventDefault();
    const target = dragTargetAt(event);
    setDragOverId(target ? String(target.id) : null);
  }

  function clearDrag() {
    dragState.current = null;
    setDraggingId(null);
    setDragOverId(null);
  }

  function finishDrag(event, cinema) {
    if (!dragState.current || dragState.current.cinemaId !== String(cinema.id)) return;
    const target = dragTargetAt(event);
    const source = cinemas.find((item) => String(item.id) === dragState.current.cinemaId);
    clearDrag();
    if (source && target) reorder(source, target);
  }

  function moveWithKeyboard(event, cinema) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const index = cinemas.findIndex((item) => String(item.id) === String(cinema.id));
    const target = cinemas[index + (event.key === "ArrowUp" ? -1 : 1)];
    if (target) reorder(cinema, target);
  }

  return <>
    <section className="admin-panel">
      <h2>{editId ? "Edit cinema" : "Add a cinema"}</h2>
      <form className="admin-form" onSubmit={submit}>
        {[["name", "Cinema name"], ["city", "City"], ["address", "Address"]].map(([key, label]) => (
          <label key={key}>{label}<input required={key !== "address"} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} /></label>
        ))}
        <div className="form-full cinema-screen-editor">
          <div className="cinema-screen-editor-heading"><strong>Cinema screens</strong><div className="cinema-screen-editor-actions">{editId && <button type="button" className="button button-small button-quiet" onClick={addMissingPresets}>Add missing presets</button>}<button type="button" className="button button-small button-quiet" onClick={addScreen}>Add screen</button></div></div>
          <p className="field-help">New cinemas start with 4DX, GLS, Screen X, LED, Dolby Atmos and VIP Cinema. Each screen type supplies its seat map and default THB prices when you schedule a show.</p>
          <div className="cinema-screen-list">{auditoriums.map((screen) => {
            const preset = getScreenPreset(screen.screenType, screen.name);
            return <div className={`cinema-screen-row ${screen.status === "inactive" ? "is-inactive" : ""}`} key={screen.localKey}>
              <label>Screen type<select disabled={screen.status !== "active"} value={screen.screenType || inferScreenType(screen.name)} onChange={(event) => updateScreenType(screen, event.target.value)}>{SCREEN_PRESETS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
              <label>Screen name<input required={screen.status === "active"} disabled={screen.status !== "active"} value={screen.name} onChange={(event) => setAuditoriums((current) => current.map((item) => item.localKey === screen.localKey ? { ...item, name: event.target.value } : item))} /></label>
              <span className="cinema-screen-status">{screen.status === "active" ? "Active" : "Inactive"}</span>
              {screen.status === "active"
                ? <button type="button" className="button button-small button-danger" onClick={() => removeScreen(screen)}>Remove</button>
                : <button type="button" className="button button-small button-quiet" onClick={() => restoreScreen(screen)}>Restore</button>}
              <small className="cinema-screen-summary">{preset.rows} rows × {preset.seatsPerRow} seats · {preset.categories.map((category) => `${category.name} ${category.price} THB`).join(" · ")}</small>
            </div>;
          })}</div>
        </div>
        <label className="form-full">Cinema photo URL
          <input type="url" inputMode="url" placeholder="https://example.com/images/cinema.jpg" value={form.photo_url} onChange={(event) => { setFailedPhotoUrl(""); setForm({ ...form, photo_url: event.target.value }); }} />
          <span className="field-help">Use a direct image URL. This photo appears on the Cinemas page and beside this cinema's showtimes.</span>
        </label>
        {photoUrl && <div className="cinema-photo-editor form-full"><strong>Photo preview</strong><div className="cinema-photo-preview"><span className="cinema-photo-fallback" aria-hidden="true">◉</span>{!photoPreviewError && <img src={photoUrl} alt="Cinema photo preview" onError={() => setFailedPhotoUrl(photoUrl)} />}</div>{photoPreviewError && <p className="poster-preview-error">Could not load this image. Check that the URL opens the image itself.</p>}</div>}
        <div><button className="button" disabled={orderingId !== null}>{editId ? "Save changes" : "Create cinema"}</button>{editId && <button type="button" className="button button-quiet admin-cancel" onClick={cancelEdit}>Cancel</button>}</div>
      </form>
      {error && <div className="notice notice-error">{error}</div>}
      {message && <div className="notice notice-success">{message}</div>}
    </section>
    <section className="admin-panel admin-list-panel">
      <h2>Locations ({cinemas.length})</h2>
      <p className="admin-note">Drag the three-bar handle to set the cinema order shown to customers.</p>
      <div className="admin-table-wrap"><table className="admin-table">
        <thead><tr><th>Photo</th><th>Cinema</th><th>Address</th><th>Auditoriums</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>{cinemas.map((cinema) => {
          const cinemaId = String(cinema.id);
          const activeScreens = cinema.auditoriums.filter((auditorium) => auditorium.status === "active");
          const inactiveCount = cinema.auditoriums.length - activeScreens.length;
          const rowClass = [draggingId === cinemaId && "cinema-dragging", dragOverId === cinemaId && draggingId !== cinemaId && "cinema-drop-target"].filter(Boolean).join(" ");
          return <tr key={cinema.id} data-cinema-id={cinemaId} className={rowClass}>
          <td><CinemaPhoto url={cinema.photo_url} alt="" className="cinema-admin-thumb" /></td>
          <td><strong>{cinema.name}</strong><br />{cinema.city}</td>
          <td>{cinema.address || "—"}</td>
          <td>{activeScreens.map((auditorium) => auditorium.name).join(", ") || "—"}{inactiveCount > 0 && <small className="cinema-inactive-count">{inactiveCount} inactive</small>}</td>
          <td>{cinema.status}</td>
          <td className="cinema-actions"><button type="button" className="button button-small button-quiet cinema-drag-handle" aria-label={`Drag ${cinema.name} to reorder`} title="Hold and drag to reorder. Use the up or down arrow key when focused." disabled={orderingId !== null} onPointerDown={(event) => startDrag(event, cinema)} onPointerMove={(event) => updateDragTarget(event, cinema)} onPointerUp={(event) => finishDrag(event, cinema)} onPointerCancel={clearDrag} onKeyDown={(event) => moveWithKeyboard(event, cinema)}><span aria-hidden="true">☰</span></button> <button className="button button-small" onClick={() => edit(cinema)}>Edit</button> <button className="button button-small button-quiet" disabled={orderingId !== null} onClick={() => toggleStatus(cinema)}>{cinema.status === "active" ? "Deactivate" : "Activate"}</button></td>
        </tr>})}</tbody>
      </table></div>
    </section>
  </>;
}
