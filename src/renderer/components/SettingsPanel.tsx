import React, { useState, useEffect } from 'react'
import type { AppSettings } from '../types/domain'

interface SettingsPanelProps {
  settings: AppSettings
  onDataChanged: () => void
}

export function SettingsPanel({ settings, onDataChanged }: SettingsPanelProps) {
  const [form, setForm] = useState<AppSettings>({ ...settings })
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [intervalPreset, setIntervalPreset] = useState<string>('custom')

  useEffect(() => {
    setForm({ ...settings })
    const sec = settings.pollIntervalSeconds
    if (sec === 120) setIntervalPreset('120')
    else if (sec === 60) setIntervalPreset('60')
    else if (sec === 30) setIntervalPreset('30')
    else setIntervalPreset('custom')
  }, [settings])

  const handleChange = (field: keyof AppSettings, value: string | boolean | number) => {
    setForm((f) => ({ ...f, [field]: value }))
  }

  const handleIntervalPreset = (preset: string) => {
    setIntervalPreset(preset)
    if (preset !== 'custom') {
      handleChange('pollIntervalSeconds', parseInt(preset))
    }
  }

  const handleSave = async () => {
    const minInterval = settings.minimumPollIntervalSeconds ?? 15
    if (form.pollIntervalSeconds < minInterval) {
      setSaveError(`Poll interval must be at least ${minInterval} seconds`)
      return
    }
    setSaveStatus('saving')
    setSaveError(null)
    try {
      await window.gridTradeAPI.updateSettings(form)
      setSaveStatus('saved')
      onDataChanged()
      setTimeout(() => setSaveStatus('idle'), 2000)
    } catch (err) {
      setSaveStatus('error')
      setSaveError(String(err))
    }
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Settings</h2>
      </div>

      <div className="settings-form">
        <section className="settings-section">
          <h3>API & Polling</h3>
          <div className="form-group">
            <label>HSH API URL</label>
            <input
              type="text"
              className="input input-wide"
              value={form.apiUrl}
              onChange={(e) => handleChange('apiUrl', e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Poll Interval</label>
            <div className="interval-presets">
              {[
                { label: '120s (Safe)', value: '120' },
                { label: '60s (Normal)', value: '60' },
                { label: '30s (Active)', value: '30' },
                { label: 'Custom', value: 'custom' }
              ].map((p) => (
                <button
                  key={p.value}
                  className={`btn btn-sm ${intervalPreset === p.value ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => handleIntervalPreset(p.value)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {intervalPreset === 'custom' && (
              <input
                type="number"
                className="input"
                value={form.pollIntervalSeconds}
                onChange={(e) => handleChange('pollIntervalSeconds', parseInt(e.target.value) || 120)}
                min={settings.minimumPollIntervalSeconds}
                step="5"
                style={{ marginTop: '8px' }}
              />
            )}
            <div className="form-hint">
              Minimum: {settings.minimumPollIntervalSeconds}s
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Alert Cooldown (min)</label>
              <input
                type="number"
                className="input"
                value={form.alertCooldownMinutes}
                onChange={(e) => handleChange('alertCooldownMinutes', parseInt(e.target.value) || 10)}
                min="1"
              />
            </div>
            <div className="form-group">
              <label>Stale Price Threshold (min)</label>
              <input
                type="number"
                className="input"
                value={form.stalePriceThresholdMinutes}
                onChange={(e) => handleChange('stalePriceThresholdMinutes', parseInt(e.target.value) || 10)}
                min="1"
              />
            </div>
          </div>
        </section>

        <section className="settings-section">
          <h3>Grid Defaults</h3>
          <div className="form-row">
            <div className="form-group">
              <label>Default Step %</label>
              <input
                type="number"
                className="input"
                value={form.defaultStepPercent}
                onChange={(e) => handleChange('defaultStepPercent', parseFloat(e.target.value) || 3)}
                min="0.1"
                max="20"
                step="0.1"
              />
            </div>
            <div className="form-group">
              <label>Default Grid Count</label>
              <input
                type="number"
                className="input"
                value={form.defaultGridCount}
                onChange={(e) => handleChange('defaultGridCount', parseInt(e.target.value) || 6)}
                min="1"
                max="20"
              />
            </div>
            <div className="form-group">
              <label>Default Amount per Grid (฿)</label>
              <input
                type="number"
                className="input"
                value={form.defaultAmountPerGrid}
                onChange={(e) => handleChange('defaultAmountPerGrid', parseFloat(e.target.value) || 30000)}
                min="1000"
                step="1000"
              />
            </div>
            <div className="form-group">
              <label>Price Rounding</label>
              <input
                type="number"
                className="input"
                value={form.priceRounding}
                onChange={(e) => handleChange('priceRounding', parseInt(e.target.value) || 50)}
                min="1"
                step="50"
              />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Default Buy Fee (฿)</label>
              <input
                type="number"
                className="input"
                value={form.defaultBuyFee}
                onChange={(e) => handleChange('defaultBuyFee', parseFloat(e.target.value) || 5)}
                min="0"
                step="1"
              />
            </div>
            <div className="form-group">
              <label>Default Sell Fee (฿)</label>
              <input
                type="number"
                className="input"
                value={form.defaultSellFee}
                onChange={(e) => handleChange('defaultSellFee', parseFloat(e.target.value) || 5)}
                min="0"
                step="1"
              />
            </div>
          </div>
        </section>

        <section className="settings-section">
          <h3>Notifications</h3>
          <div className="form-row">
            <div className="form-group form-group-check">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={form.soundEnabled}
                  onChange={(e) => handleChange('soundEnabled', e.target.checked)}
                />
                <span>Sound alerts</span>
              </label>
            </div>
            <div className="form-group form-group-check">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={form.desktopNotificationEnabled}
                  onChange={(e) => handleChange('desktopNotificationEnabled', e.target.checked)}
                />
                <span>Desktop notifications</span>
              </label>
            </div>
          </div>
        </section>

        <div className="settings-save-bar">
          {saveStatus === 'error' && <span className="text-error">{saveError}</span>}
          {saveStatus === 'saved' && <span className="text-success">Settings saved!</span>}
          <button
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saveStatus === 'saving'}
          >
            {saveStatus === 'saving' ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </div>
    </div>
  )
}
