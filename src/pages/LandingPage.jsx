import { Link } from 'react-router-dom'
import { Music2, Share2, Lock, Zap, PlaySquare, Users } from 'lucide-react'

/**
 * LandingPage  /
 * Public marketing homepage rendered inside PublicLayout.
 * Milestone 1: static structure + design system.
 */

const FEATURES = [
  {
    icon: PlaySquare,
    title: 'Import from YouTube',
    description:
      "Paste any YouTube playlist URL and we'll fetch every song instantly — metadata, thumbnails, and all.",
  },
  {
    icon: Share2,
    title: 'One link to share',
    description:
      'All your playlists live at a single profile URL. Share /u/yourname with anyone.',
  },
  {
    icon: Lock,
    title: 'Granular privacy',
    description:
      'Keep playlists private, share with specific friends by invite, or open them to the world.',
  },
  {
    icon: Zap,
    title: 'In-app playback',
    description:
      'Songs play right inside TuneLink using the YouTube player — no redirects, no interruptions.',
  },
  {
    icon: Users,
    title: 'Music compatibility',
    description:
      "See how well your taste matches a friend's. Discover shared artists, channels, and genres.",
  },
  {
    icon: Music2,
    title: 'Auto-sync',
    description:
      'Sync any time to pull in new songs added to your YouTube playlists since your last import.',
  },
]

export default function LandingPage() {
  return (
    <div style={{ color: 'var(--color-text-primary)' }}>
      {/* ── Hero ───────────────────────────────────────────── */}
      <section
        style={{
          minHeight: 'calc(100dvh - 60px)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '80px 24px 60px',
          backgroundImage:
            'radial-gradient(ellipse 70% 55% at 50% 0%, rgba(124, 58, 237, 0.18) 0%, transparent 65%)',
        }}
      >
        {/* Label pill */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 14px',
            borderRadius: 'var(--radius-full)',
            background: 'var(--color-accent-dim)',
            border: '1px solid rgba(124, 58, 237, 0.3)',
            fontSize: '0.78rem',
            fontWeight: 500,
            color: 'var(--color-accent-light)',
            marginBottom: '28px',
          }}
        >
          <Music2 size={12} />
          Your music. Your profile. One link.
        </div>

        {/* Headline */}
        <h1
          style={{
            fontSize: 'clamp(2.4rem, 6vw, 4.5rem)',
            fontWeight: 700,
            lineHeight: 1.1,
            letterSpacing: '-0.03em',
            maxWidth: 760,
            marginBottom: '24px',
          }}
        >
          Share your music taste
          <br />
          <span className="text-gradient">with a single link</span>
        </h1>

        {/* Sub headline */}
        <p
          style={{
            fontSize: 'clamp(1rem, 2vw, 1.2rem)',
            color: 'var(--color-text-secondary)',
            maxWidth: 520,
            lineHeight: 1.7,
            marginBottom: '40px',
          }}
        >
          Import your YouTube playlists, organise them beautifully, and share
          your entire music library at{' '}
          <span style={{ color: 'var(--color-text-primary)', fontWeight: 500 }}>
            tunelink.app/u/you
          </span>
        </p>

        {/* CTAs */}
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <Link
            to="/register"
            style={{
              padding: '13px 28px',
              background: 'var(--color-accent)',
              color: 'white',
              borderRadius: 'var(--radius-md)',
              fontWeight: 600,
              fontSize: '0.95rem',
              transition: 'background var(--transition-fast), box-shadow var(--transition-fast)',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = 'var(--color-accent-hover)'
              e.currentTarget.style.boxShadow = 'var(--shadow-accent)'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = 'var(--color-accent)'
              e.currentTarget.style.boxShadow = 'none'
            }}
          >
            Create your profile — it's free
          </Link>
          <Link
            to="/u/demo"
            style={{
              padding: '13px 28px',
              background: 'transparent',
              color: 'var(--color-text-secondary)',
              border: '1px solid var(--color-border-strong)',
              borderRadius: 'var(--radius-md)',
              fontWeight: 500,
              fontSize: '0.95rem',
              transition: 'all var(--transition-fast)',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.color = 'var(--color-text-primary)'
              e.currentTarget.style.borderColor = 'var(--color-text-muted)'
              e.currentTarget.style.background = 'var(--color-bg-hover)'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.color = 'var(--color-text-secondary)'
              e.currentTarget.style.borderColor = 'var(--color-border-strong)'
              e.currentTarget.style.background = 'transparent'
            }}
          >
            View demo profile →
          </Link>
        </div>

        {/* Social proof */}
        <p
          style={{
            marginTop: '32px',
            fontSize: '0.78rem',
            color: 'var(--color-text-muted)',
          }}
        >
          No credit card required · Powered by YouTube
        </p>
      </section>

      {/* ── Features grid ──────────────────────────────────── */}
      <section
        style={{
          maxWidth: 1080,
          margin: '0 auto',
          padding: '80px 24px',
        }}
      >
        <h2
          style={{
            fontSize: 'clamp(1.6rem, 3vw, 2.2rem)',
            fontWeight: 700,
            letterSpacing: '-0.02em',
            textAlign: 'center',
            marginBottom: '12px',
          }}
        >
          Everything you need to share your sound
        </h2>
        <p
          style={{
            textAlign: 'center',
            color: 'var(--color-text-secondary)',
            fontSize: '1rem',
            marginBottom: '56px',
          }}
        >
          Built for music lovers who live on YouTube.
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '20px',
          }}
        >
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              style={{
                background: 'var(--color-bg-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-lg)',
                padding: '24px',
                transition: 'border-color var(--transition-base), transform var(--transition-base)',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.borderColor = 'var(--color-border-strong)'
                e.currentTarget.style.transform = 'translateY(-2px)'
              }}
              onMouseLeave={e => {
                e.currentTarget.style.borderColor = 'var(--color-border)'
                e.currentTarget.style.transform = 'translateY(0)'
              }}
            >
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--color-accent-dim)',
                  border: '1px solid rgba(124, 58, 237, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '16px',
                }}
              >
                <Icon size={18} color="var(--color-accent-light)" />
              </div>
              <h3
                style={{
                  fontSize: '1rem',
                  fontWeight: 600,
                  marginBottom: '8px',
                  color: 'var(--color-text-primary)',
                }}
              >
                {title}
              </h3>
              <p
                style={{
                  fontSize: '0.875rem',
                  color: 'var(--color-text-secondary)',
                  lineHeight: 1.6,
                }}
              >
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA banner ─────────────────────────────────────── */}
      <section
        style={{
          maxWidth: 1080,
          margin: '0 auto 80px',
          padding: '0 24px',
        }}
      >
        <div
          style={{
            background: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-xl)',
            padding: 'clamp(40px, 6vw, 64px)',
            textAlign: 'center',
            backgroundImage:
              'radial-gradient(ellipse 60% 80% at 50% 100%, rgba(124, 58, 237, 0.1) 0%, transparent 70%)',
          }}
        >
          <h2
            style={{
              fontSize: 'clamp(1.6rem, 3vw, 2.2rem)',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              marginBottom: '16px',
            }}
          >
            Ready to share your sound?
          </h2>
          <p
            style={{
              color: 'var(--color-text-secondary)',
              marginBottom: '32px',
              fontSize: '1rem',
            }}
          >
            Join TuneLink and give your playlists a home.
          </p>
          <Link
            to="/register"
            style={{
              display: 'inline-block',
              padding: '13px 32px',
              background: 'var(--color-accent)',
              color: 'white',
              borderRadius: 'var(--radius-md)',
              fontWeight: 600,
              fontSize: '0.95rem',
              transition: 'background var(--transition-fast)',
            }}
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-accent-hover)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'var(--color-accent)')}
          >
            Get started for free
          </Link>
        </div>
      </section>
    </div>
  )
}
