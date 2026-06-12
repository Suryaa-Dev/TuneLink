import { useState, useEffect } from 'react'
import { Music2, X } from 'lucide-react'

/**
 * PWAInstallPrompt
 * Shows a native-feeling install banner when the browser fires
 * the beforeinstallprompt event (Chrome/Android). Dismissed state
 * is persisted to localStorage so it doesn't reappear.
 */
export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (localStorage.getItem('pwa-dismissed')) return

    const handler = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
      setVisible(true)
    }

    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      setVisible(false)
    }
    setDeferredPrompt(null)
  }

  const handleDismiss = () => {
    setVisible(false)
    localStorage.setItem('pwa-dismissed', '1')
  }

  if (!visible) return null

  return (
    <div className={`pwa-install-banner${visible ? ' visible' : ''}`}>
      <div style={{
        width: 36, height: 36, flexShrink: 0,
        background: 'var(--color-accent)',
        borderRadius: 'var(--radius-md)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <Music2 size={18} color="white" />
      </div>
      <p>
        <strong>Install TuneLink</strong><br />
        Add to your home screen for the best experience.
      </p>
      <button className="install-btn" onClick={handleInstall}>Install</button>
      <button className="dismiss-btn" onClick={handleDismiss} title="Dismiss">
        <X size={16} />
      </button>
    </div>
  )
}
