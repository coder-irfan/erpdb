// Third-party Imports
import { configureStore } from '@reduxjs/toolkit'

export const store = configureStore({
  reducer: (state = {}) => state,
  middleware: getDefaultMiddleware => getDefaultMiddleware({ serializableCheck: false })
})
