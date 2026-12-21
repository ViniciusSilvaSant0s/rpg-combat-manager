import { useState } from 'react'
import { RouterProvider } from 'react-router'
import { createAppRouter } from './routes'
import Credits from './components/Credits'

function App() {
  const [router] = useState(createAppRouter)
  return <><RouterProvider router={router} /><Credits /></>
}

export default App
