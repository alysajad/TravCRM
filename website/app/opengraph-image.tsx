import { ImageResponse } from 'next/og';
export const alt = 'TravCRM: CRM software for travel companies';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export default function Image() {
  return new ImageResponse(<div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#f5f5f5', color: '#1d1d1f', padding: '58px 70px', fontFamily: 'sans-serif' }}><div style={{ display: 'flex', alignItems: 'center', fontSize: 30, fontWeight: 700 }}><span style={{ background: '#1d1d1f', color: 'white', padding: '8px 14px', marginRight: 12 }}>T.</span>TravCRM</div><div style={{ fontSize: 70, lineHeight: 1.1, marginTop: 68, letterSpacing: '-3px', display: 'flex', flexDirection: 'column' }}><span>CRM software built</span><span style={{ color: '#5140ff' }}>for travel companies.</span></div><div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'auto', fontSize: 20 }}><span>Built for the business of travel.</span><span>travcrm.com</span></div></div>, size);
}
