import { ImageResponse } from 'next/og';

export const alt = 'VM TaskX | Work Management Platform';
export const size = {
  width: 1200,
  height: 600,
};
export const contentType = 'image/png';

export default function TwitterImage() {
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
            'radial-gradient(circle at 16% 20%, rgba(99,102,241,0.42), transparent 40%), radial-gradient(circle at 82% 14%, rgba(45,212,191,0.36), transparent 36%)',
          color: '#F8FAFC',
          padding: '54px',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div style={{ fontSize: 32, color: '#67E8F9', letterSpacing: 1 }}>VM TaskX</div>
        <div style={{ fontSize: 62, lineHeight: 1.1, fontWeight: 700, maxWidth: 980 }}>
          Intelligent Work Management for High-Velocity Teams
        </div>
        <div style={{ fontSize: 28, color: '#CBD5E1' }}>Tasks. Projects. Collaboration. Automation.</div>
      </div>
    ),
    {
      ...size,
    },
  );
}
