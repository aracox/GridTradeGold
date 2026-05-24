import React, { useState } from 'react'

type ActionStatus = {
  status: 'idle' | 'loading' | 'success' | 'error'
  message?: string
}

export function DataManagementPanel() {
  const [folderStatus, setFolderStatus] = useState<ActionStatus>({ status: 'idle' })
  const [jsonStatus, setJsonStatus] = useState<ActionStatus>({ status: 'idle' })
  const [csvStatus, setCsvStatus] = useState<ActionStatus>({ status: 'idle' })

  const handleOpenFolder = async () => {
    setFolderStatus({ status: 'loading' })
    try {
      await window.gridTradeAPI.openDataFolder()
      setFolderStatus({ status: 'success', message: 'Opened data folder' })
    } catch (err) {
      setFolderStatus({ status: 'error', message: String(err) })
    }
  }

  const handleExportJson = async () => {
    setJsonStatus({ status: 'loading' })
    try {
      const result = await window.gridTradeAPI.exportJsonBackup()
      if (result.success) {
        setJsonStatus({ status: 'success', message: `Saved: ${result.filePath}` })
      } else if (result.error) {
        setJsonStatus({ status: 'error', message: result.error })
      } else {
        setJsonStatus({ status: 'idle' })
      }
    } catch (err) {
      setJsonStatus({ status: 'error', message: String(err) })
    }
  }

  const handleExportCsv = async () => {
    setCsvStatus({ status: 'loading' })
    try {
      const result = await window.gridTradeAPI.exportCsv()
      if (result.success) {
        setCsvStatus({ status: 'success', message: `Exported to: ${result.dir}` })
      } else if (result.error) {
        setCsvStatus({ status: 'error', message: result.error })
      } else {
        setCsvStatus({ status: 'idle' })
      }
    } catch (err) {
      setCsvStatus({ status: 'error', message: String(err) })
    }
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Data Management</h2>
      </div>

      <div className="data-mgmt-grid">
        <div className="data-card">
          <div className="data-card-icon">📁</div>
          <div className="data-card-body">
            <h3>Open Data Folder</h3>
            <p>Open the local folder where all data files are stored.</p>
            <button
              className="btn btn-secondary"
              onClick={handleOpenFolder}
              disabled={folderStatus.status === 'loading'}
            >
              {folderStatus.status === 'loading' ? 'Opening…' : 'Open Folder'}
            </button>
            <ActionFeedback status={folderStatus} />
          </div>
        </div>

        <div className="data-card">
          <div className="data-card-icon">💾</div>
          <div className="data-card-body">
            <h3>Export JSON Backup</h3>
            <p>Save a full backup of the database as a JSON file. You can restore this later.</p>
            <button
              className="btn btn-secondary"
              onClick={handleExportJson}
              disabled={jsonStatus.status === 'loading'}
            >
              {jsonStatus.status === 'loading' ? 'Exporting…' : 'Export JSON Backup'}
            </button>
            <ActionFeedback status={jsonStatus} />
          </div>
        </div>

        <div className="data-card">
          <div className="data-card-icon">📊</div>
          <div className="data-card-body">
            <h3>Export CSV</h3>
            <p>
              Export all data as CSV files (transactions, trades, price snapshots, grids) to a
              folder of your choice.
            </p>
            <button
              className="btn btn-secondary"
              onClick={handleExportCsv}
              disabled={csvStatus.status === 'loading'}
            >
              {csvStatus.status === 'loading' ? 'Exporting…' : 'Export CSV Files'}
            </button>
            <ActionFeedback status={csvStatus} />
          </div>
        </div>
      </div>

      <div className="data-info">
        <h3>Storage Info</h3>
        <p className="text-muted">
          Data is stored locally using lowdb (JSON). The database file is located in your
          system's user data directory under{' '}
          <code>gold-grid-watcher-data/gold-grid-watcher-db.json</code>.
        </p>
        <p className="text-muted">
          <strong>macOS:</strong> ~/Library/Application Support/gridtrade-gold/
          <br />
          <strong>Windows:</strong> %APPDATA%\gridtrade-gold\
          <br />
          <strong>Linux:</strong> ~/.config/gridtrade-gold/
        </p>
      </div>
    </div>
  )
}

function ActionFeedback({ status }: { status: ActionStatus }) {
  if (status.status === 'idle') return null
  if (status.status === 'loading') return null
  return (
    <div className={`action-feedback ${status.status === 'success' ? 'feedback-success' : 'feedback-error'}`}>
      {status.message}
    </div>
  )
}
