import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = "Ajeeb.lol — India's 7-Day Chaotic Bounty Board";
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#0b0b0d',
          color: '#faf6eb',
          padding: '64px',
          border: '12px solid #c8ff00',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
            }}
          >
            <div
              style={{
                width: '68px',
                height: '68px',
                borderRadius: '18px',
                backgroundColor: '#c8ff00',
                color: '#0f0f0f',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '34px',
                fontWeight: 900,
              }}
            >
              A!
            </div>
            <div style={{ display: 'flex', fontSize: '42px', fontWeight: 900, letterSpacing: '-0.03em' }}>
              Aje<span style={{ color: '#ff4d1f' }}>eb</span>.lol
            </div>
          </div>

          <div
            style={{
              backgroundColor: '#ff4d1f',
              color: '#ffffff',
              padding: '12px 24px',
              borderRadius: '999px',
              fontSize: '22px',
              fontWeight: 800,
              letterSpacing: '0.05em',
            }}
          >
            7 DAYS OR POOF!
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div
            style={{
              fontSize: '76px',
              fontWeight: 900,
              lineHeight: 0.98,
              letterSpacing: '-0.04em',
              maxWidth: '980px',
              display: 'flex',
              flexWrap: 'wrap',
            }}
          >
            India&apos;s 7-Day Chaotic Bounty Board.
          </div>
          <div style={{ fontSize: '30px', color: '#c8ff00', fontWeight: 700, display: 'flex' }}>
            Drop wild 7-day challenges · Play Daily Dive · Hijack the Live Billboard
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '22px',
            color: '#a49f94',
          }}
        >
          <span>ajeeb.lol</span>
          <span>18+ · Paid Bounties &amp; Viral Challenges</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
