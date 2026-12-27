import { useState, type ChangeEvent } from 'react'
import { parseImport, planAppend, planOverwrite, type ParsedFile } from '../domain/importFile'
import type { Collection } from '../state/useCollection'
import { countLabel } from './CoversScreen'
import { Modal } from './Modal'

interface Props {
  collection: Collection
  onExport(): void
  onClose(): void
}

function Titles({ albums }: { albums: { artist: string; title: string }[] }) {
  return (
    <ul className="titles">
      {albums.map((a, i) => (
        <li key={i}>{`${a.title} by ${a.artist}`}</li>
      ))}
    </ul>
  )
}

export function ImportDialog({ collection, onExport, onClose }: Props) {
  const [file, setFile] = useState<ParsedFile>()
  const [message, setMessage] = useState<string>()
  const [step, setStep] = useState<'choose' | 'confirm' | 'saving'>('choose')

  async function read(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const picked = input.files?.[0]
    if (!picked) return
    setFile(undefined)
    setMessage(undefined)
    setStep('choose')
    try {
      const result = parseImport(await picked.text())
      if (result.ok) setFile(result.file)
      else setMessage(result.message)
    } catch {
      setMessage("Couldn't read this file. If it's in iCloud, open it in Files first, then try again.")
    }
    input.value = ''
  }

  async function store(work: () => Promise<void>) {
    setMessage(undefined)
    setStep('saving')
    try {
      await work()
      onClose()
    } catch {
      setMessage("Couldn't import. Nothing was changed.")
      setStep('choose')
    }
  }

  const append = file && planAppend(collection.albums, file)
  const risk = file && planOverwrite(collection.albums, file)
  const risky = risk && risk.onlyOnPhone.length + risk.editedOnPhone.length > 0

  return (
    <Modal title="Import" onClose={() => step !== 'saving' && onClose()}>
      {step !== 'confirm' && (
        <label className="file-button secondary">
          Choose a file
          <input type="file" accept=".json,application/json" onChange={read} disabled={step === 'saving'} />
        </label>
      )}
      {message && (
        <p className="error" role="alert">
          {message}
        </p>
      )}

      {file && append && step !== 'confirm' && (
        <>
          <h3 role="status">{countLabel(file.albums.length)}</h3>
          <p>
            {append.toAdd.length} new, {append.alreadyOwned} already on this phone.
          </p>
          {file.skipped.length > 0 && (
            <details>
              <summary>{file.skipped.length} skipped: no artist or title</summary>
              <ul className="titles">
                {file.skipped.map(s => (
                  <li key={s.position}>{`Entry ${s.position}${s.label && ` (${s.label})`}`}</li>
                ))}
              </ul>
            </details>
          )}
          {file.repeats.length > 0 && (
            <details>
              <summary>{file.repeats.length} repeated in the file: first copy used</summary>
              <Titles albums={file.repeats} />
            </details>
          )}
          <div className="choice">
            <button
              className="primary"
              disabled={step === 'saving' || append.toAdd.length === 0}
              onClick={() => store(() => collection.append(append.toAdd))}
            >
              Append {append.toAdd.length} new
            </button>
            <p>Adds only albums you don't have. Everything on this phone stays as it is.</p>
          </div>
          <div className="choice">
            <button className="secondary" disabled={step === 'saving'} onClick={() => setStep('confirm')}>
              Overwrite all
            </button>
            <p>Replaces the collection on this phone with the file.</p>
          </div>
        </>
      )}

      {file && risk && step === 'confirm' && (
        <div role="group" aria-label="Confirm overwrite">
          <p>
            Replace the {countLabel(collection.albums.length)} on this phone with the {file.albums.length} in the file?
          </p>
          {risk.onlyOnPhone.length > 0 && (
            <div className="warning">
              <h3>These will be removed. They aren't in the file:</h3>
              <Titles albums={risk.onlyOnPhone} />
            </div>
          )}
          {risk.editedOnPhone.length > 0 && (
            <div className="warning">
              <h3>These will lose the edits you made on this phone:</h3>
              <Titles albums={risk.editedOnPhone} />
            </div>
          )}
          <div className="actions">
            <button className="secondary" onClick={() => setStep('choose')}>
              Cancel
            </button>
            {risky && (
              <button className="primary" onClick={onExport}>
                Export first
              </button>
            )}
            <button className="danger" onClick={() => store(() => collection.overwrite(file))}>
              Continue
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
