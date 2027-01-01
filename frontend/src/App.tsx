import { useQuery } from '@tanstack/react-query'

async function fetchHealth(): Promise<{ status: string }> {
  const response = await fetch('/api/health')
  if (!response.ok) throw new Error(`health check failed: ${response.status}`)
  return response.json()
}

function App() {
  const health = useQuery({ queryKey: ['health'], queryFn: fetchHealth })

  let message = 'Connecting to the API…'
  if (health.isError) message = 'Can’t reach the API. Is it running?'
  if (health.isSuccess) message = 'API and database connected'

  return (
    <main className="mx-auto max-w-5xl p-8">
      <h1 className="text-2xl font-semibold">Recruitment platform</h1>
      <p role="status" className="mt-2 text-muted">
        {message}
      </p>
    </main>
  )
}

export default App
