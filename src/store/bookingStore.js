// Global booking-in-progress state (Zustand), shared by Search → Seats → Checkout → E-ticket.
// Saved in sessionStorage so it survives the Login detour (flowchart A step 4).
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { todayManila } from '../lib/format'

const emptySearch = () => ({ origin: '', destination: '', date: todayManila(), passengers: 1 })

export const useBookingStore = create(
  persist(
    (set) => ({
      search: emptySearch(),
      trip: null, // trip chosen from the results
      seats: [], // seat numbers on hold
      heldUntil: null,
      bookingId: null, // booking waiting for online payment

      setSearch: (search) => set((s) => ({ search: { ...s.search, ...search } })),
      chooseTrip: (trip) => set({ trip, seats: [], heldUntil: null, bookingId: null }),
      setHold: (seats, heldUntil) => set({ seats, heldUntil }),
      setBooking: (bookingId) => set({ bookingId }),
      clearHold: () => set({ seats: [], heldUntil: null, bookingId: null }),
      finish: () => set({ trip: null, seats: [], heldUntil: null, bookingId: null }),
    }),
    { name: 'bus-booking', storage: createJSONStorage(() => sessionStorage) },
  ),
)
