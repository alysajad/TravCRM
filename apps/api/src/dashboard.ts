type TourBooking = {
  id: string; booking_number: string; client_name: string; destination: string;
  arrival_date: string; departure_date: string; status: string;
  snapshot?: { itinerary?: { name?: string; description?: string; location?: string }[] } | null;
}

// Date-only arithmetic keeps itinerary days stable across time zones and DST.
export function currentTour(booking: TourBooking, today: string) {
  if (!['confirmed', 'in_progress'].includes(booking.status) || booking.arrival_date > today || booking.departure_date < today) return null
  const day = Math.round((Date.parse(today) - Date.parse(booking.arrival_date)) / 86400000) + 1
  const totalDays = Math.round((Date.parse(booking.departure_date) - Date.parse(booking.arrival_date)) / 86400000) + 1
  if (!Number.isFinite(day) || !Number.isFinite(totalDays) || day < 1 || day > totalDays) return null
  const plan = booking.snapshot?.itinerary?.[day - 1]
  return {
    id: booking.id, booking_number: booking.booking_number, client_name: booking.client_name,
    destination: booking.destination, arrival_date: booking.arrival_date, departure_date: booking.departure_date,
    day, totalDays, itinerary: plan ? { name: plan.name || '', description: plan.description || '', location: plan.location || '' } : null
  }
}
