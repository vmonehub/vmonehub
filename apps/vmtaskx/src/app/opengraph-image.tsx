import { ImageResponse } from 'next/og';

export const alt = 'VM TaskX | Intelligent Work Management Platform';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#020617',
          backgroundImage:
            'radial-gradient(circle at 18% 20%, rgba(99,102,241,0.45), transparent 42%), radial-gradient(circle at 80% 15%, rgba(45,212,191,0.38), transparent 38%)',
          color: '#F8FAFC',
          padding: '64px',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            fontSize: 34,
            letterSpacing: 1,
            color: '#67E8F9',
          }}
        >
          <span
            style={{
              display: 'flex',
              width: 44,
              height: 44,
              borderRadius: 12,
              border: '2px solid rgba(103,232,249,0.8)',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#C4B5FD',
              fontWeight: 700,
            }}
          >
            V
          </span>
          VM TaskX
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div
            style={{
              fontSize: 76,
              lineHeight: 1.06,
              fontWeight: 700,
              maxWidth: 980,
            }}
          >
            Work Smarter. Deliver Faster. Scale Without Chaos.
          </div>
          <div style={{ fontSize: 30, color: '#CBD5E1', maxWidth: 940 }}>
            Intelligent task management, collaboration, and workflow automation for modern teams.
          </div>
        </div>

        <div style={{ display: 'flex', fontSize: 26, color: '#A5B4FC' }}>
          vmtaskx.com
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
