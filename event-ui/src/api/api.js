// The API seam. The only file that knows URLs, headers and the token.
// Build 9: every request carries "Authorization: Bearer <token>" when someone is logged in.

import { clearSession, loadSession, SESSION_EXPIRED } from './session.js';

const HOLD_SECONDS = 10 * 60; // the server does not send holdUntil, so we work it out

async function request(path, { method = 'GET', body } = {}) {
  const token = loadSession()?.token;
  let response;
  try {
    response = await fetch(path, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw Object.assign(new Error('Cannot reach the server. Is it running?'), { status: 0, code: 'NETWORK' });
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // an empty or non-JSON body: handled below
  }

  if (!response.ok) {
    const { code = 'ERROR', message = 'Something went wrong' } = data?.error ?? {};
    // A token that the server no longer accepts (expired, forged, secret changed):
    // forget it and tell the app, so it can show the login page.
    if (response.status === 401 && code === 'UNAUTHENTICATED' && token) {
      clearSession();
      window.dispatchEvent(new Event(SESSION_EXPIRED));
    }
    throw Object.assign(new Error(message), { status: response.status, code });
  }
  return data;
}

function withHold(booking) {
  const created = new Date(booking.createdAt ?? Date.now()).getTime();
  return { ...booking, holdUntil: booking.holdUntil ?? new Date(created + HOLD_SECONDS * 1000).toISOString() };
}

function normalizeBooking(booking) {
  return {
    ...booking,
    amountCents: booking.amountCents ?? booking.totalPriceCents,
  };
}

// ---- accounts ----

// POST /api/auth/signup -> { token, user }
export function signup({ name, email, password, role }) {
  return request('/api/auth/signup', { method: 'POST', body: { name, email, password, role } });
}

// POST /api/auth/login -> { token, user }
export function login({ email, password }) {
  return request('/api/auth/login', { method: 'POST', body: { email, password } });
}

// GET /api/auth/me -> { user }, the user the token belongs to
export async function me() {
  const result = await request('/api/auth/me');
  return result.user;
}

// ---- events (everyone) ----

function normalizeEvent(event) {
  const tiers = event.tiers.map((tier) => ({
    ...tier,
    seatsLeft: tier.seatsLeft ?? tier.available ?? 0,
  }));
  return {
    ...event,
    startsAt: event.startsAt ?? event.date,
    seatsLeft: event.seatsLeft ?? event.availableTickets ?? tiers.reduce((sum, tier) => sum + tier.seatsLeft, 0),
    minPriceCents: event.minPriceCents ?? event.cheapestTierPriceCents,
    tiers,
  };
}

// The API returns a filtered, sorted array; paginate it for the event-list UI.
export async function listEvents({ q = '', city = '', maxPriceCents, onlyAvailable = false, sort = 'date', limit = 20, offset = 0 } = {}) {
  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q.trim());
  if (city) params.set('city', city);
  if (Number.isFinite(maxPriceCents)) params.set('maxPriceCents', String(maxPriceCents));
  if (onlyAvailable) params.set('onlyAvailable', 'true');
  params.set('sortBy', sort);
  const events = await request(`/api/events?${params}`);
  return {
    events: events.slice(offset, offset + limit).map(normalizeEvent),
    total: events.length,
    limit,
    offset,
  };
}

export async function getEvent(id) {
  return normalizeEvent(await request(`/api/events/${encodeURIComponent(id)}`));
}

// ---- attendee ----

export async function createBooking({ eventId, tierId, quantity, customerName }) {
  const booking = await request('/api/bookings', {
    method: 'POST',
    body: { eventId, tierId, quantity, customerName },
  });
  return withHold(normalizeBooking(booking));
}

export async function pay(reference, paymentToken) {
  const booking = await request(`/api/bookings/${encodeURIComponent(reference)}/pay`, {
    method: 'POST',
    body: { decline: paymentToken === 'tok_declined' },
  });
  return withHold(normalizeBooking(booking));
}

// GET /api/bookings -> [...], only the caller's own bookings, with display details.
export async function listMyBookings() {
  const bookings = await request('/api/bookings');
  if (!Array.isArray(bookings)) {
    throw new Error('The server returned an invalid bookings response.');
  }
  return { bookings };
}

// ---- organizer ----

// GET /api/my/events -> { events: [...] }, drafts included
export function listMyEvents() {
  return request('/api/my/events');
}

export function createEvent({ title, city, venue, startsAt }) {
  return request('/api/events', { method: 'POST', body: { title, city, venue, startsAt } });
}

export function addTier(eventId, { name, priceCents, capacity }) {
  return request(`/api/events/${encodeURIComponent(eventId)}/tiers`, { method: 'POST', body: { name, priceCents, capacity } });
}

export function publishEvent(eventId) {
  return request(`/api/events/${encodeURIComponent(eventId)}/publish`, { method: 'POST' });
}

export function unpublishEvent(eventId) {
  return request(`/api/events/${encodeURIComponent(eventId)}/unpublish`, { method: 'POST' });
}
