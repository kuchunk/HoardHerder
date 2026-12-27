export function StorageError() {
  return (
    <main className="notice" role="alert">
      <h1>Couldn't open your collection</h1>
      <p>Nothing has been deleted. Close other copies of this app and try again.</p>
      <button className="primary" onClick={() => location.reload()}>
        Try again
      </button>
    </main>
  )
}
